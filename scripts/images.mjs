// Regenerates public/img from assets/originals. Run: npm run images
// Re-encoding also drops EXIF, so no location data from customers' homes is published.
import sharp from "sharp";
import { mkdir, readdir, writeFile } from "node:fs/promises";
const IN = "assets/originals", OUT = "public/img";
const WIDTHS = [480, 800, 1200, 1600];
const CROPS = { "sanding-paving": { left: 0, top: 146, width: 738, height: 1306 } };
await mkdir(OUT, { recursive: true });
const manifest = {};
for (const f of await readdir(IN)) {
  const name = f.replace(/\.\w+$/, "");
  if (name === "logo") continue;
  let base = sharp(`${IN}/${f}`).rotate();
  if (CROPS[name]) base = sharp(`${IN}/${f}`).extract(CROPS[name]);
  const buf = await base.toBuffer({ resolveWithObject: true });
  manifest[name] = { width: buf.info.width, height: buf.info.height };
  await Promise.all(WIDTHS.map((w) => sharp(buf.data).resize(w, null, { withoutEnlargement: true }).webp({ quality: 76 }).toFile(`${OUT}/${name}-${w}.webp`)));
}
await writeFile("src/lib/image-sizes.json", JSON.stringify(manifest, null, 2) + "\n");

// Logo: lift it off its white background (colour-to-alpha), so it sits on any light surface.
const { data, info } = await sharp(`${IN}/logo.jpg`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const px = Buffer.alloc(info.width * info.height * 4);
for (let i = 0, o = 0; i < data.length; i += 3, o += 4) {
  const low = Math.min(data[i], data[i + 1], data[i + 2]);
  const a = low > 246 ? 0 : low < 200 ? 1 : (246 - low) / 46;
  for (let c = 0; c < 3; c++) px[o + c] = a ? Math.max(0, Math.min(255, (data[i + c] - 255 * (1 - a)) / a)) : 0;
  px[o + 3] = Math.round(a * 255);
}
const raw = { raw: { width: info.width, height: info.height, channels: 4 } };
const logo = await sharp(px, raw).png().toBuffer();
await sharp(logo).trim().resize(640).webp({ quality: 90 }).toFile("public/logo.webp");
const figure = await sharp(logo).extract({ left: 120, top: 0, width: 797, height: 455 }).png().toBuffer();
await sharp(figure).trim().resize(900).webp({ quality: 90 }).toFile("public/triton.webp");
// App icons: Triton's head on white.
const head = await sharp(`${IN}/logo.jpg`).extract({ left: 300, top: 5, width: 270, height: 270 }).png().toBuffer();
await sharp(head).resize(192).png().toFile("src/app/icon.png");
await sharp(head).resize(180).png().toFile("src/app/apple-icon.png");
// Share image
await sharp(`${IN}/van.jpg`).resize(1200, 630, { fit: "cover" }).jpeg({ quality: 82 }).toFile("src/app/opengraph-image.jpg");

