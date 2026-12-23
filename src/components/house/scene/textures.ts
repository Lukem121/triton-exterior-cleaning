import * as THREE from "three";

export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d", { willReadFrequently: false })!] as const;
}

export function texture(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const hsl = (h: number, s: number, l: number) => `hsl(${h} ${s}% ${l}%)`;

/** Tileable value noise: R = soft, G = medium, B = fine. Drives all grime. */
export function noiseTexture() {
  const N = 256;
  const layer = (seed: number, freq: number, octaves: number) => {
    const out = new Float32Array(N * N);
    let amp = 1, total = 0;
    for (let o = 0; o < octaves; o++, amp *= 0.55) {
      const f = freq << o, r = random(seed + o * 97);
      const g = Float32Array.from({ length: f * f }, r);
      total += amp;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = (x / N) * f, fy = (y / N) * f, x0 = Math.floor(fx), y0 = Math.floor(fy);
        let tx = fx - x0, ty = fy - y0;
        tx *= tx * (3 - 2 * tx);
        ty *= ty * (3 - 2 * ty);
        const x1 = (x0 + 1) % f, y1 = (y0 + 1) % f;
        const a = g[y0 * f + x0] + (g[y0 * f + x1] - g[y0 * f + x0]) * tx;
        const b = g[y1 * f + x0] + (g[y1 * f + x1] - g[y1 * f + x0]) * tx;
        out[y * N + x] += (a + (b - a) * ty) * amp;
      }
    }
    return out.map((v) => v / total);
  };
  const a = layer(1, 4, 5), b = layer(2, 8, 4), c = layer(3, 32, 3);
  const data = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    data[i * 4] = a[i] * 255;
    data[i * 4 + 1] = b[i] * 255;
    data[i * 4 + 2] = c[i] * 255;
    data[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Red facing brick in stretcher bond. Covers 2.4m x 2.4m. */
export function brickTextures() {
  const S = 1024, rows = 24, cols = 8, r = random(7);
  const [c, g] = canvas(S, S), [bc, bg] = canvas(S, S);
  g.fillStyle = "#b9a58f";
  g.fillRect(0, 0, S, S);
  bg.fillStyle = "#555";
  bg.fillRect(0, 0, S, S);
  const h = S / rows, w = S / cols, m = 5;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const o = y % 2 ? w / 2 : 0, k = r();
    const fill = k > 0.93 ? hsl(12, 28, 27) : hsl(8 + r() * 9, 34 + r() * 12, 36 + r() * 11);
    for (const dx of [0, -S]) {
      const px = x * w + o + dx;
      g.fillStyle = fill;
      g.fillRect(px + m / 2, y * h + m / 2, w - m, h - m);
      g.fillStyle = "rgb(255 220 200 / .1)";
      g.fillRect(px + m / 2, y * h + m / 2, w - m, 4);
      bg.fillStyle = `rgb(${200 + r() * 55} 0 0)`;
      bg.fillRect(px + m / 2, y * h + m / 2, w - m, h - m);
    }
  }
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = r() > 0.5 ? "rgb(40 10 0 / .12)" : "rgb(255 210 180 / .1)";
    g.fillRect(r() * S, r() * S, 1 + r() * 4, 1 + r() * 3);
  }
  return { map: texture(c), bump: texture(bc, false) };
}

/** 8 x 8 roof tiles; geometry supplies the overlapping courses. */
export function roofTexture() {
  const S = 512, n = 8, r = random(21), [c, g] = canvas(S, S), p = S / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    g.fillStyle = hsl(215 + r() * 14, 7 + r() * 6, 23 + r() * 9);
    g.fillRect(x * p, y * p, p, p);
    const l = g.createLinearGradient(x * p, 0, (x + 1) * p, 0);
    l.addColorStop(0, "rgb(0 0 0 / .65)");
    l.addColorStop(0.07, "rgb(255 255 255 / .1)");
    l.addColorStop(0.9, "rgb(0 0 0 / 0)");
    l.addColorStop(1, "rgb(0 0 0 / .5)");
    g.fillStyle = l;
    g.fillRect(x * p, y * p, p, p);
  }
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = r() > 0.5 ? "rgb(0 0 0 / .14)" : "rgb(220 225 235 / .07)";
    g.fillRect(r() * S, r() * S, 1 + r() * 3, 1 + r() * 3);
  }
  return texture(c);
}

/** Fine speckle in near white, to give flat colours a material grain. */
export function grainTexture(strength: number, seed: number) {
  const S = 256, r = random(seed), [c, g] = canvas(S, S);
  g.fillStyle = "#f4f4f4";
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 12000; i++) {
    g.fillStyle = r() > 0.5 ? `rgb(0 0 0 / ${strength * r()})` : `rgb(255 255 255 / ${strength * 2 * r()})`;
    g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2);
  }
  return texture(c);
}

/** Stone surface cropped from Triton's own patio photo, evened out so it tints well. */
export function stoneTexture(photo: HTMLImageElement | null) {
  if (!photo) return grainTexture(0.22, 5);
  const S = 256, [c, g] = canvas(S, S), k = photo.naturalWidth / 480;
  g.fillStyle = "#e9e9e9";
  g.fillRect(0, 0, S, S);
  // Quarter crop, mirrored both ways so that it tiles
  g.filter = "grayscale(1) contrast(1.5) brightness(1.75)";
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    g.save();
    g.translate(S / 2, S / 2);
    g.scale(sx, sy);
    g.drawImage(photo, 90 * k, 205 * k, 110 * k, 110 * k, 0, 0, S / 2, S / 2);
    g.restore();
  }
  return texture(c);
}

export function lawnTexture() {
  const S = 512, r = random(31), [c, g] = canvas(S, S);
  g.fillStyle = "#5d8f3a";
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 16000; i++) {
    g.strokeStyle = hsl(84 + r() * 24, 38 + r() * 16, 27 + r() * 22);
    g.globalAlpha = 0.5;
    const x = r() * S, y = r() * S;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 8, y + (r() - 0.5) * 8);
    g.stroke();
  }
  return texture(c);
}

export function earthTexture() {
  const W = 512, H = 128, r = random(41), [c, g] = canvas(W, H);
  const l = g.createLinearGradient(0, 0, 0, H);
  l.addColorStop(0, "#6b4a32");
  l.addColorStop(0.45, "#583b28");
  l.addColorStop(1, "#3f2a1e");
  g.fillStyle = l;
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = r() > 0.75 ? `rgb(190 165 135 / ${0.25 + r() * 0.35})` : `rgb(30 16 8 / ${r() * 0.3})`;
    g.beginPath();
    g.ellipse(r() * W, r() * H, 1 + r() * 5, 1 + r() * 3, r() * 3, 0, 7);
    g.fill();
  }
  return texture(c);
}

/** Twin-wall polycarbonate: fine ribs running down the slope. */
export function ribTexture() {
  const [c, g] = canvas(64, 8);
  const l = g.createLinearGradient(0, 0, 64, 0);
  l.addColorStop(0, "#7e95a3");
  l.addColorStop(0.12, "#ffffff");
  l.addColorStop(0.5, "#d5e4ec");
  l.addColorStop(0.88, "#f5fbff");
  l.addColorStop(1, "#7e95a3");
  g.fillStyle = l;
  g.fillRect(0, 0, 64, 8);
  return texture(c);
}

/** Window pane: dark room with pale curtains either side. */
export function paneTexture() {
  const [c, g] = canvas(256, 256);
  const l = g.createLinearGradient(0, 0, 0, 256);
  l.addColorStop(0, "#50738c");
  l.addColorStop(0.5, "#2a4356");
  l.addColorStop(1, "#1b2d3b");
  g.fillStyle = l;
  g.fillRect(0, 0, 256, 256);
  for (const side of [0, 1]) for (let i = 0; i < 7; i++) {
    const x = side ? 256 - (i + 1) * 9 : i * 9;
    g.fillStyle = i % 2 ? "#c9cfd0" : "#a9b2b5";
    g.fillRect(x, 0, 9, 256);
  }
  return texture(c);
}

export function softDot(inner = "rgba(255,255,255,1)", outer = "rgba(255,255,255,0)") {
  const [c, g] = canvas(128, 128);
  const l = g.createRadialGradient(64, 64, 4, 64, 64, 63);
  l.addColorStop(0, inner);
  l.addColorStop(1, outer);
  g.fillStyle = l;
  g.fillRect(0, 0, 128, 128);
  return texture(c);
}

export function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((done) => {
    const i = new Image();
    i.onload = () => done(i);
    i.onerror = () => done(null);
    i.src = src;
  });
}

/** A lit room behind curtains, seen after dark. Same layout as paneTexture. */
export function roomTexture() {
  const [c, g] = canvas(256, 256);
  const l = g.createRadialGradient(128, 90, 10, 128, 120, 190);
  l.addColorStop(0, "#fff3d6");
  l.addColorStop(0.45, "#f7c986");
  l.addColorStop(1, "#8a5526");
  g.fillStyle = l;
  g.fillRect(0, 0, 256, 256);
  // Picture on the wall, lampshade, back of a sofa
  g.fillStyle = "rgb(120 70 30 / .45)";
  g.fillRect(150, 66, 34, 42);
  g.fillStyle = "#fffaf0";
  g.beginPath(); g.moveTo(84, 96); g.lineTo(106, 96); g.lineTo(114, 126); g.lineTo(76, 126); g.fill();
  g.fillStyle = "rgb(110 60 25 / .7)";
  g.fillRect(93, 126, 4, 46);
  g.beginPath(); g.roundRect(62, 176, 132, 90, 16); g.fill();
  for (const side of [0, 1]) for (let i = 0; i < 7; i++) {
    const x = side ? 256 - (i + 1) * 9 : i * 9;
    g.fillStyle = i % 2 ? "rgb(214 140 74 / .95)" : "rgb(168 98 46 / .95)";
    g.fillRect(x, 0, 9, 256);
  }
  return texture(c);
}
