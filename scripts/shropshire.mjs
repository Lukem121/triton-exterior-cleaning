// Regenerates the coverage map's data: src/lib/shropshire.ts and src/components/map/{model-data.ts,map.svg}.
// Run: node scripts/shropshire.mjs <folder for downloads>
// Everything comes from open data, fetched here once. The website itself never requests any of it.
//   Boundary: ONS Local Authority Districts, Open Government Licence v3.0
//   Postcodes: OS Code-Point Open. Rivers: OS Open Rivers. Roads: OS Open Roads. Hills: OS Terrain 50. All OGL v3.0
//   Town positions: postcodes.io places (OS Open Names), OGL v3.0
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";

const DIR = process.argv[2];
if (!DIR) throw new Error("Say where to keep the downloads: node scripts/shropshire.mjs <folder>");
mkdirSync(DIR, { recursive: true });
const headers = { "User-Agent": "Mozilla/5.0 (build script)" };
const OURS = new Set(["E06000051", "E06000020"]); // Shropshire, Telford and Wrekin

// ---------- Downloads ----------
const kept = async (name, make) => {
  const f = `${DIR}/${name}`;
  if (!existsSync(f)) writeFileSync(f, await make());
  return readFileSync(f);
};
const get = async (url, range) => {
  const r = await fetch(url, { headers: range ? { ...headers, Range: `bytes=${range}` } : headers });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r;
};
const bytes = async (r) => Buffer.from(await r.arrayBuffer());
const os = (product, format) => `https://api.os.uk/downloads/v1/products/${product}/downloads?area=GB&format=${encodeURIComponent(format)}&redirect`;

/** Minimal zip reader over anything that can hand back a slice. */
async function zip(size, read) {
  const tail = await read(Math.max(0, size - 65557), size);
  const e = tail.lastIndexOf(Buffer.from("PK\x05\x06", "latin1"));
  const dir = await read(tail.readUInt32LE(e + 16), tail.readUInt32LE(e + 16) + tail.readUInt32LE(e + 12));
  const files = new Map();
  for (let p = 0; p + 46 <= dir.length && dir.readUInt32LE(p) === 0x02014b50;) {
    const n = dir.readUInt16LE(p + 28);
    files.set(dir.toString("utf8", p + 46, p + 46 + n), { method: dir.readUInt16LE(p + 10), packed: dir.readUInt32LE(p + 20), at: dir.readUInt32LE(p + 42) });
    p += 46 + n + dir.readUInt16LE(p + 30) + dir.readUInt16LE(p + 32);
  }
  return {
    names: [...files.keys()],
    async file(name) {
      const f = files.get(name), h = await read(f.at, f.at + 30);
      const from = f.at + 30 + h.readUInt16LE(26) + h.readUInt16LE(28), raw = await read(from, from + f.packed);
      return f.method ? inflateRawSync(raw) : raw;
    },
  };
}
const zipOf = (b) => zip(b.length, async (a, z) => b.subarray(a, z));
const whole = async (name, url) => zipOf(await kept(name, async () => bytes(await get(url))));

/** Reads a polyline shapefile, with the wanted columns of its table. */
function shapes(shp, dbf, columns, wanted) {
  const head = dbf.readUInt16LE(8), row = dbf.readUInt16LE(10), cols = {};
  for (let p = 32, at = 1; dbf[p] !== 13; p += 32) {
    const name = dbf.toString("latin1", p, p + 11).split("\0")[0];
    if (columns.includes(name)) cols[name] = [at, dbf[p + 16]];
    at += dbf[p + 16];
  }
  const out = [];
  for (let p = 100, i = 0; p < shp.length; i++) {
    const len = shp.readInt32BE(p + 4) * 2, s = p + 8;
    p = s + len;
    const attr = {};
    for (const [k, [at, n]] of Object.entries(cols)) attr[k] = dbf.toString("utf8", head + i * row + at, head + i * row + at + n).trim();
    if (!wanted(attr)) continue;
    const parts = shp.readInt32LE(s + 36), points = shp.readInt32LE(s + 40), from = s + 44 + parts * 4, line = [];
    for (let k = 0; k < points; k++) line.push([shp.readDoubleLE(from + k * 16), shp.readDoubleLE(from + k * 16 + 8)]);
    out.push({ ...attr, line });
  }
  return out;
}

// ---------- Model space: 1 unit = 10km, x east, z south ----------
const OX = 351000, OY = 304500, HOME = [349150, 312480]; // The Square, Shrewsbury
// Shrewsbury is drawn about 2.5 times larger than life, easing back to true scale within a few miles,
// so the river's loop round the town can be seen. Souvenir maps do the same.
const SWELL = 1.5, REACH = 4600;
const model = ([e, n]) => {
  const dx = e - HOME[0], dy = n - HOME[1], k = 1 + SWELL * Math.exp(-(dx * dx + dy * dy) / REACH ** 2);
  return [(HOME[0] + dx * k - OX) / 1e4, -(HOME[1] + dy * k - OY) / 1e4];
};
const ground = ([x, z]) => {
  const dx = x * 1e4 + OX - HOME[0], dy = -z * 1e4 + OY - HOME[1], d = Math.hypot(dx, dy);
  let r = d;
  for (let i = 0; i < 60; i++) r += (d - r * (1 + SWELL * Math.exp(-(r * r) / REACH ** 2))) * 0.3;
  const k = d ? r / d : 1;
  return [HOME[0] + dx * k, HOME[1] + dy * k];
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const round = (v) => Math.round(v * 1000);

function simplify(line, tolerance) {
  if (line.length < 3) return line;
  const keep = new Uint8Array(line.length);
  keep[0] = keep[line.length - 1] = 1;
  const go = (a, b) => {
    const [p, q] = [line[a], line[b]], l = dist(p, q);
    let far = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const r = line[i], t = l ? Math.max(0, Math.min(1, ((r[0] - p[0]) * (q[0] - p[0]) + (r[1] - p[1]) * (q[1] - p[1])) / l ** 2)) : 0;
      const d = dist(r, [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      if (d > far) { far = d; at = i; }
    }
    if (far > tolerance) { keep[at] = 1; go(a, at); go(at, b); }
  };
  go(0, line.length - 1);
  return line.filter((_, i) => keep[i]);
}

// ---------- Boundary: the two councils, joined ----------
const lad = JSON.parse(await kept("lad.json", async () => bytes(await get("https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/Local_Authority_Districts_May_2024_Boundaries_UK_BGC/FeatureServer/0/query?where=LAD24CD%20IN%20(%27E06000051%27%2C%27E06000020%27)&outFields=LAD24CD,LAD24NM&outSR=27700&f=geojson"))));
const edges = new Map(), id = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
for (const f of lad.features) for (const poly of f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates)
  for (const ring of poly) for (let i = 1; i < ring.length; i++) {
    const a = id(ring[i - 1]), b = id(ring[i]);
    if (a === b) continue;
    if (!edges.delete(`${b}|${a}`)) edges.set(`${a}|${b}`, [a, b]); // an edge both councils share is inside the county
  }
const next = new Map([...edges.values()]);
let outline = [];
while (next.size) {
  const ring = [];
  for (let at = next.keys().next().value; next.has(at);) {
    const to = next.get(at);
    next.delete(at);
    ring.push(at.split(",").map(Number));
    at = to;
  }
  if (ring.length > outline.length) outline = ring;
}
const inside = ([x, y], ring) => {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++)
    if (ring[i][1] > y !== ring[j][1] > y && x < ((ring[j][0] - ring[i][0]) * (y - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) hit = !hit;
  return hit;
};
const mid = outline.length >> 1, closed = [...outline, outline[0]].map(model);
const border = [...simplify(closed.slice(0, mid + 1), 0.012), ...simplify(closed.slice(mid), 0.012).slice(1, -1)];
console.log("border", outline.length, "->", border.length);

// ---------- River Severn ----------
const rivers = await whole("rivers.zip", os("OpenRivers", "ESRI® Shapefile"));
const links = shapes(await rivers.file("data/WatercourseLink.shp"), await rivers.file("data/WatercourseLink.dbf"), ["name1", "name2", "startNode", "endNode", "form"], (a) => /Severn|Hafren/.test(a.name1 + a.name2))
  .filter((l) => l.line.some(([e, n]) => e > 310000 && e < 395000 && n > 255000 && n < 355000));
const from = new Map();
for (const l of links) from.set(l.startNode, [...(from.get(l.startNode) ?? []), l]);
const ends = new Set(links.map((l) => l.endNode));
let severn = [];
for (const l of links) if (!ends.has(l.startNode)) {
  // Follow the water downstream, keeping the longest course
  let course = [], n = l.startNode;
  const seen = new Set();
  while (from.has(n) && !seen.has(n)) {
    seen.add(n);
    const best = from.get(n).sort((a, b) => (from.has(b.endNode) ? 1 : 0) - (from.has(a.endNode) ? 1 : 0))[0];
    course.push(...best.line);
    n = best.endNode;
  }
  if (course.length > severn.length) severn = course;
}
const first = severn.findIndex((p) => inside(p, outline)), last = severn.findLastIndex((p) => inside(p, outline));
const river = simplify(severn.slice(first, last + 1).map(model), 0.006);
console.log("severn links", links.length, "points", severn.length, "->", river.length, "outside", river.filter((p) => !inside(p, border)).length);

// ---------- Postcode districts ----------
const codes = await whole("codepo.zip", os("CodePointOpen", "CSV"));
const all = new Map(), units = [];
for (const name of codes.names.filter((n) => /CSV\/\w+\.csv$/.test(n))) for (const row of (await codes.file(name)).toString().split("\n")) {
  const c = row.split(",").map((v) => v.replaceAll('"', ""));
  if (c.length < 9) continue;
  const code = c[0].slice(0, -3).trim(), p = [+c[2], +c[3]], ours = OURS.has(c[8]);
  const d = all.get(code) ?? all.set(code, { n: 0, ours: [] }).get(code);
  d.n++;
  if (ours) { d.ours.push(p); units.push([code, p]); }
}
for (const pobox of ["SY99", "WV99"]) all.delete(pobox); // PO boxes, not places
const mean = (l) => [l.reduce((s, p) => s + p[0], 0) / l.length, l.reduce((s, p) => s + p[1], 0) / l.length];
const miles = (p) => Math.round(dist(p, HOME) / 1609.344);
const places = [...all].filter(([, d]) => d.ours.length).map(([code, d]) => ({ code, share: d.ours.length / d.n, p: mean(d.ours) }))
  .sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true }));

// ---------- Towns ----------
// Name, county type in the gazetteer, importance (1 is always labelled)
const TOWNS = [["Shrewsbury", 1], ["Telford", 1], ["Oswestry", 1], ["Bridgnorth", 1], ["Ludlow", 1], ["Whitchurch", 1], ["Market Drayton", 2], ["Church Stretton", 2], ["Newport", 2], ["Ellesmere", 3],
  ["Wem", 3], ["Much Wenlock", 3], ["Craven Arms", 3], ["Bishop's Castle", 2], ["Cleobury Mortimer", 3], ["Shifnal", 3], ["Ironbridge", 3]];
const towns = [];
for (const [name, rank] of TOWNS) {
  const found = JSON.parse(await kept(`place-${name.replace(/\W/g, "")}.json`, async () => bytes(await get(`https://api.postcodes.io/places?limit=100&q=${encodeURIComponent(name)}`)))).result
    .filter((r) => r.name_1.replace("’", "'") === name && inside([r.eastings, r.northings], outline) && /City|Town|Village|Suburb|Settlement/.test(r.local_type));
  if (!found.length) throw new Error(`No place called ${name}`);
  const p = name === "Shrewsbury" ? HOME : [found[0].eastings, found[0].northings];
  towns.push({ name, rank, p, code: units.reduce((a, b) => (dist(b[1], p) < dist(a[1], p) ? b : a))[0] });
}

// ---------- Roads: main roads, plus the B roads needed to reach everywhere ----------
const roadZip = async () => {
  const url = (await get(os("OpenRoads", "ESRI® Shapefile"), "0-0")).url;
  const size = +(await get(url, "0-0")).headers.get("content-range").split("/")[1];
  return zip(size, async (a, z) => bytes(await get(url, `${a}-${z - 1}`)));
};
let remote;
const road = (name) => kept(name, async () => (await (remote ??= roadZip())).then((z) => z.file(`data/${name}`)));
const CL = 260; // metres: junctions closer than this are one place at this scale
const nodes = [], cells = new Map(), placed = new Map();
const nodeAt = (p) => placed.get(id(p)) ?? placed.set(id(p), cluster(p)).get(id(p));
const cluster = (p) => {
  const cx = Math.floor(p[0] / CL), cy = Math.floor(p[1] / CL);
  let best = -1, d = CL;
  for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (const i of cells.get(`${x},${y}`) ?? []) if (dist(nodes[i], p) < d) { d = dist(nodes[i], p); best = i; }
  if (best >= 0) return best;
  cells.set(`${cx},${cy}`, [...(cells.get(`${cx},${cy}`) ?? []), nodes.length]);
  return nodes.push(p) - 1;
};
const graph = new Map(); // "a|b" -> { a, b, line, length, main }
for (const square of ["SJ", "SO"]) {
  let shp, dbf;
  try { [shp, dbf] = [await road(`${square}_RoadLink.shp`), await road(`${square}_RoadLink.dbf`)]; } catch (e) { throw new Error(`Roads ${square}: ${e.message}`); }
  for (const l of shapes(shp, dbf, ["class", "formOfWay"], (a) => /^(Motorway|A Road|B Road)/.test(a.class) && !/Slip/.test(a.formOfWay))) {
    if (!l.line.every((p) => inside(p, outline))) continue;
    const a = nodeAt(l.line[0]), b = nodeAt(l.line.at(-1)), key = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (a === b) continue;
    const line = [nodes[a], ...l.line.slice(1, -1), nodes[b]], length = line.reduce((s, p, i) => s + (i ? dist(p, line[i - 1]) : 0), 0), main = l.class !== "B Road";
    const was = graph.get(key);
    if (!was || (main && !was.main) || (main === was.main && length < was.length)) graph.set(key, { a, b, line, length, main });
  }
}
const around = new Map();
for (const e of graph.values()) for (const n of [e.a, e.b]) around.set(n, [...(around.get(n) ?? []), e]);
function paths(start) {
  const cost = new Map([[start, 0]]), via = new Map(), open = new Set([start]);
  while (open.size) {
    let n = -1, c = Infinity;
    for (const i of open) if (cost.get(i) < c) { c = cost.get(i); n = i; }
    open.delete(n);
    for (const e of around.get(n)) {
      const to = e.a === n ? e.b : e.a, v = c + e.length * (e.main ? 1 : 1.3);
      if (v < (cost.get(to) ?? Infinity)) { cost.set(to, v); via.set(to, e); open.add(to); }
    }
  }
  return via;
}
const nearest = (p, within) => [...around.keys()].reduce((a, b) => (within && !within.has(b) && b !== start ? a : dist(nodes[b], p) < dist(nodes[a], p) ? b : a), start);
const PARK = model(HOME).map((v, i) => v + [0.2, 0.42][i]);
let start = [...around.keys()][0];
start = nearest(HOME);
const home = paths(start);
for (const t of towns) t.stop = t.name === "Shrewsbury" ? start : nearest(t.p, home);
for (const d of places) d.stop = nearest(d.p, home);
const used = new Set([...graph.values()].filter((e) => e.main && (home.has(e.a) || home.has(e.b))));
const stops = new Set([...towns, ...places.filter((d) => d.share >= 0.5)].map((d) => d.stop));
for (const s of stops) {
  const via = paths(s);
  for (const t of stops) for (let n = t; n !== s;) { const e = via.get(n); used.add(e); n = e.a === n ? e.b : e.a; }
}
// Keep one connected network: roads the van could never reach are left off
const joined = new Set([start]);
for (let grew = true; grew;) {
  grew = false;
  for (const e of used) if (joined.has(e.a) !== joined.has(e.b)) { joined.add(e.a).add(e.b); grew = true; }
}
for (const e of used) if (!joined.has(e.a)) used.delete(e);
// The van waits beside the ring road, so it does not hide the river's loop
const depot = [...joined].filter((n) => [...used].some((e) => e.main && (e.a === n || e.b === n))).reduce((a, b) => (dist(model(nodes[b]), PARK) < dist(model(nodes[a]), PARK) ? b : a));
stops.add(depot);
// Join links end to end wherever nothing branches off, then thin them out
const live = new Map();
for (const e of used) for (const n of [e.a, e.b]) live.set(n, [...(live.get(n) ?? []), e]);
const fixed = (n) => stops.has(n) || live.get(n).length !== 2 || live.get(n)[0].main !== live.get(n)[1].main;
const roads = [], done = new Set();
for (const [n, list] of live) if (fixed(n)) for (const s of list) {
  if (done.has(s)) continue;
  let at = n, e = s, line = [nodes[n]];
  for (;;) {
    done.add(e);
    line.push(...(e.a === at ? e.line : [...e.line].reverse()).slice(1));
    at = e.a === at ? e.b : e.a;
    if (fixed(at)) break;
    e = live.get(at).find((x) => x !== e);
  }
  const length = line.reduce((l, p, i) => l + (i ? dist(p, line[i - 1]) : 0), 0);
  if (!stops.has(at) && !stops.has(n) && length < 1500 && (live.get(at).length === 1 || live.get(n).length === 1)) continue; // stubs
  roads.push({ a: n, b: at, main: s.main, line: simplify(line.map(model), 0.007) });
}
const ids = new Map();
const idOf = (n) => ids.get(n) ?? ids.set(n, ids.size).get(n);
idOf(start);
console.log("roads", roads.length, "points", roads.reduce((s, r) => s + r.line.length, 0));

// ---------- Hills ----------
const terrain = await whole("terrain.zip", os("Terrain50", "ASCII Grid and GML (Grid)"));
const tiles = new Map();
for (let e = 30; e < 40; e++) for (let n = 25; n < 36; n++) {
  const square = (n >= 30 ? "s" + (e >= 40 ? "k" : "j") : "s" + (e >= 40 ? "p" : "o")), ref = `${square}${e % 10}${n % 10}`;
  const outer = terrain.names.find((f) => f.includes(`/${ref}_`));
  if (!outer) continue;
  const z = await zipOf(await terrain.file(outer));
  tiles.set(`${e},${n}`, (await z.file(z.names.find((f) => f.endsWith(".asc")))).toString().split("\n").slice(5).map((r) => r.trim().split(" ").map(Number)));
}
const spot = ([e, n]) => {
  const t = tiles.get(`${Math.floor(e / 1e4)},${Math.floor(n / 1e4)}`);
  return t ? t[199 - Math.floor((n % 1e4) / 50)]?.[Math.floor((e % 1e4) / 50)] ?? 60 : 60;
};
const xs = border.map((p) => p[0]), zs = border.map((p) => p[1]), STEP = 0.07;
const grid = { x: Math.floor(Math.min(...xs) / STEP - 4) * STEP, z: Math.floor(Math.min(...zs) / STEP - 4) * STEP };
grid.w = Math.ceil((Math.max(...xs) - grid.x) / STEP) + 5;
grid.h = Math.ceil((Math.max(...zs) - grid.z) / STEP) + 5;
let heights = new Float32Array(grid.w * grid.h);
for (let j = 0; j < grid.h; j++) for (let i = 0; i < grid.w; i++) {
  let sum = 0, top = 0;
  for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) {
    const h = spot(ground([grid.x + (i + (a + 0.5) / 12 - 0.5) * STEP, grid.z + (j + (b + 0.5) / 12 - 0.5) * STEP]));
    sum += h; top = Math.max(top, h);
  }
  heights[j * grid.w + i] = (sum / 144) * 0.55 + top * 0.45; // part way to the summit, so narrow ridges like the Wrekin survive
}
// Rounded, model-like slopes
const soft = (src) => src.map((v, k) => {
  const i = k % grid.w, j = (k - i) / grid.w, at = (x, y) => src[Math.max(0, Math.min(grid.h - 1, y)) * grid.w + Math.max(0, Math.min(grid.w - 1, x))];
  return v * 0.5 + (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)) * 0.125;
});
heights = soft(heights);
const packed = Buffer.from(Uint8Array.from(heights, (h) => Math.max(0, Math.min(255, h / 2.2)))).toString("base64");
const peaks = Object.fromEntries(Object.entries({ longMynd: [341500, 294400], wrekin: [362900, 308150], stiperstones: [336800, 298700], brownClee: [359300, 286600], titterstone: [359200, 277900] }).map(([k, p]) => [k, model(p).map(round)]));
console.log("grid", grid.w, grid.h, "highest", Math.max(...heights));

// ---------- Outlines at a level, for the white base and the flat map ----------
function contours(field, level) {
  const { w, h } = grid, at = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? -1e3 : field[j * w + i]), to = new Map(), pts = new Map();
  for (let j = -1; j < h; j++) for (let i = -1; i < w; i++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], v = c.map((p) => at(...p) - level), cut = [];
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      if (v[k] > 0 === v[n] > 0) continue;
      const key = [c[k], c[n]].map(String).sort().join("|"), t = Math.max(0.02, Math.min(0.98, v[k] / (v[k] - v[n])));
      pts.set(key, [grid.x + (c[k][0] + (c[n][0] - c[k][0]) * t) * STEP, grid.z + (c[k][1] + (c[n][1] - c[k][1]) * t) * STEP]);
      cut.push([key, v[k] > 0]); // leaving or entering high ground
    }
    if (cut.length === 2) to.set(cut.find((x) => x[1])[0], cut.find((x) => !x[1])[0]);
    if (cut.length === 4) for (let k = 0; k < 4; k++) if (cut[k][1]) to.set(cut[k][0], cut[(k + 3) % 4][0]);
  }
  const rings = [];
  while (to.size) {
    const ring = [];
    for (let k = to.keys().next().value; to.has(k);) { ring.push(pts.get(k)); const n = to.get(k); to.delete(k); k = n; }
    rings.push(ring);
  }
  return rings;
}
const segment = (p, a, b) => {
  const l = dist(a, b) ** 2, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l)) : 0;
  return dist(p, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
};
let near = new Float32Array(grid.w * grid.h);
for (let k = 0; k < near.length; k++) {
  const p = [grid.x + (k % grid.w) * STEP, grid.z + Math.floor(k / grid.w) * STEP];
  near[k] = inside(p, border) ? 0 : -Math.min(...border.map((a, i) => segment(p, a, border[(i + 1) % border.length])));
}
const OFFSET = 0.13;
const base = contours(near, -OFFSET).sort((a, b) => b.length - a.length)[0];
const thin = (ring, t) => { const m = ring.length >> 1; return [...simplify(ring.slice(0, m + 1), t), ...simplify([...ring.slice(m), ring[0]], t).slice(1, -1)]; };

// ---------- Write ----------
const box = [round(grid.x), round(grid.z), round((grid.w - 1) * STEP), round((grid.h - 1) * STEP)];
const flat = (l) => l.flatMap((p) => p.map(round)).join(",");
// Every outward code in Great Britain, in as few characters as will do: AB:10-16,21;...
const areas = {};
for (const code of all.keys()) { const [, a, d] = code.match(/^([A-Z]+)(.+)$/); (areas[a] ??= []).push(d); }
const known = Object.entries(areas).sort().map(([a, list]) => {
  const n = list.filter((d) => /^\d+$/.test(d)).map(Number).sort((x, y) => x - y), out = [];
  for (let i = 0; i < n.length;) { let j = i; while (n[j + 1] === n[j] + 1) j++; out.push(j > i ? `${n[i]}-${n[j]}` : `${n[i]}`); i = j + 1; }
  return `${a}:${[...out, ...list.filter((d) => !/^\d+$/.test(d)).sort()].join()}`;
}).join(";");
const spotOf = (d) => `at: [${model(d.p).map(round).join(", ")}], stop: ${ids.has(d.stop) ? idOf(d.stop) : -1}`;
for (const r of roads) { idOf(r.a); idOf(r.b); }
writeFileSync("src/lib/shropshire.ts", `// Made by scripts/shropshire.mjs from open data. Do not edit by hand.
// Contains OS data © Crown copyright and database right 2026. Contains Royal Mail data © Royal Mail copyright and database right 2026.
// Source: Office for National Statistics licensed under the Open Government Licence v3.0.

/** \`at\`: position on the model, in thousandths. \`stop\`: the road junction the van drives to. \`miles\`: straight line from Shrewsbury. */
export type Town = { name: string; code: string; rank: number; miles: number; at: [number, number]; stop: number };
/** \`share\`: percentage of the district's postcodes that are in Shropshire or Telford and Wrekin. */
export type District = { share: number; miles: number; at: [number, number]; stop: number };

export const towns: Town[] = [
${towns.map((t) => `  { name: ${JSON.stringify(t.name.replace("'", "’"))}, code: "${t.code}", rank: ${t.rank}, miles: ${miles(t.p)}, ${spotOf(t)} },`).join("\n")}
];

export const districts: Record<string, District> = {
${places.map((d) => `  ${d.code}: { share: ${Math.max(1, Math.min(d.share < 1 ? 99 : 100, Math.round(d.share * 100)))}, miles: ${miles(d.p)}, ${spotOf(d)} },`).join("\n")}
};

/** The flat map's box, in the same units as \`at\`: x, y, width, height. */
export const mapBox = [${box.join(", ")}] as const;

/** Every outward code in Great Britain, by area. */
export const outwardCodes = "${known}";
`);
writeFileSync("src/components/map/model-data.ts", `// Made by scripts/shropshire.mjs from open data. Do not edit by hand. Units: thousandths of 10km, x east, z south.
export const border = [${flat(border)}];
/** Outline of the white base the county stands on. */
export const base = [${flat(thin(base, 0.006))}];
export const river = [${flat(river)}];
/** Each road: from junction, to junction, 1 for a main road, then its points. */
export const roads = [
${roads.map((r) => `[${idOf(r.a)},${idOf(r.b)},${+r.main},${flat(r.line)}]`).join(",\n")}
];
/** Where the van waits. */
export const depot = ${idOf(depot)};
export const peaks = ${JSON.stringify(peaks)};
/** Ground height, one byte per point, 2.2m per step. */
export const grid = { x: ${grid.x.toFixed(3)}, z: ${grid.z.toFixed(3)}, step: ${STEP}, w: ${grid.w}, h: ${grid.h}, data: "${packed}" };
`);
// The flat map: shown while the model loads, without WebGL, and when less motion is asked for
const path = (l, close) => l.map((p, i) => `${i ? (i === 1 ? "L" : " ") : "M"}${p.map(round).join(" ")}`).join("") + (close ? "Z" : "");
const land = path(thin(border, 0.012), true);
const curve = (r) => path(simplify(r.line, 0.012));
writeFileSync("src/components/map/map.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(" ")}" width="${box[2] / 5}" height="${box[3] / 5}">
<!-- Contains OS data © Crown copyright and database right 2026. Office for National Statistics, Open Government Licence v3.0. -->
<clipPath id="c"><path d="${land}"/></clipPath>
<path d="${path(thin(base, 0.012), true)}" fill="#c6dcea" transform="translate(0 70)"/><path d="${path(thin(base, 0.012), true)}" fill="#fff"/>
<path d="${land}" fill="#6b4a2f" transform="translate(0 40)"/><path d="${land}" fill="#9ccb62"/>
<g clip-path="url(#c)">${[[105, "#8bbf55"], [150, "#79b04a"], [205, "#689f43"], [270, "#5d8f40"], [340, "#7d8a55"], [410, "#94809a"]].map(([l, c]) => `<path fill="${c}" d="${contours(heights, l).filter((r) => r.length > 7).map((r) => path(thin(r, 0.014), true)).join("")}"/>`).join("")}</g>
<g fill="none" stroke-linejoin="round" stroke-linecap="round"><path stroke="#fdfaf0" stroke-width="20" d="${roads.filter((r) => !r.main).map(curve).join("")}"/><path stroke="#fdfaf0" stroke-width="34" d="${roads.filter((r) => r.main).map(curve).join("")}"/>
<path stroke="#1f86c9" stroke-width="58" d="${path(simplify(river, 0.008))}"/></g>
</svg>
`);
for (const t of towns) console.log(t.name, t.code, miles(t.p), "stop gap m", Math.round(dist(nodes[t.stop], t.p)));
for (const d of places) console.log(d.code, d.share.toFixed(2), miles(d.p), "gap", Math.round(dist(nodes[d.stop], d.p)), ids.has(d.stop));
