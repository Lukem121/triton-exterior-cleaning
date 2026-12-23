import { site } from "@/lib/site";

const loadLogo = () => new Promise<HTMLImageElement | null>((done) => {
  const img = new Image();
  img.onload = () => done(img);
  img.onerror = () => done(null);
  img.src = "/logo.webp";
});
let logo: Promise<HTMLImageElement | null> | undefined;
/** Called early so the logo is ready when the visitor saves. */
export const preloadLogo = () => (logo ??= loadLogo());

/** Adds the caption strip and hands the picture to the share sheet on phones, or downloads it. */
export async function savePicture(shot: ImageData, fonts: { heading: string; body: string }) {
  const mark = await preloadLogo();
  const { width, height } = shot, strip = Math.round(width * 0.125);
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height + strip;
  const c = canvas.getContext("2d")!;
  c.putImageData(shot, 0, 0);
  c.fillStyle = "#fff";
  c.fillRect(0, height, width, strip);
  const pad = strip * 0.12, tall = strip - pad * 2, wide = mark ? (tall * mark.width) / mark.height : 0;
  if (mark) c.drawImage(mark, pad * 2, height + pad, wide, tall);
  const x = pad * (mark ? 4 : 2) + wide;
  c.fillStyle = "#103860";
  c.textBaseline = "alphabetic";
  c.font = `italic 800 ${strip * 0.32}px ${fonts.heading}`;
  c.fillText(site.name, x, height + strip * 0.48);
  c.fillStyle = "#4b5f74";
  c.font = `${strip * 0.2}px ${fonts.body}`;
  c.fillText("Real Triton job photos, washed on our website", x, height + strip * 0.78);

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.92));
  if (!blob) return;
  const file = new File([blob], "triton-wash.jpg", { type: "image/jpeg" });
  // Desktop share sheets are clumsy: a plain download is what people expect there
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (e) { if (e instanceof DOMException && e.name === "AbortError") return; }
  }
  const url = URL.createObjectURL(blob), link = document.createElement("a");
  link.href = url; link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
