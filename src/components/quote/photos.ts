export type Shot = { id: string; file: File; url: string };
export const MAX_PHOTOS = 4;
const LONGEST = 1600;
const KEY = "triton-quote-photos";

/**
 * Redraws a photo at a sensible size as a new JPEG. Only the pixels are copied,
 * so the location and camera details in the original are left behind.
 */
export async function shrink(original: Blob): Promise<File> {
  const url = URL.createObjectURL(original);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, LONGEST / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.82));
    if (!blob) throw new Error("no image");
    return new File([blob], "photo.jpg", { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

let made = 0;
export const toShot = (file: File): Shot => ({ id: `shot-${++made}`, file, url: URL.createObjectURL(file) });

/** Numbered copies to hand to the share sheet. */
export const shareFiles = (shots: Shot[]) =>
  shots.map((s, i) => new File([s.file], `photo-${i + 1}.jpg`, { type: "image/jpeg" }));

const toDataUrl = (file: File) => new Promise<string>((done, fail) => {
  const r = new FileReader();
  r.onload = () => done(String(r.result));
  r.onerror = () => fail(r.error);
  r.readAsDataURL(file);
});

/** Keeps the photos in this tab for a reload. If there isn't room they simply need picking again. */
export async function savePhotos(shots: Shot[]) {
  try {
    if (!shots.length) return sessionStorage.removeItem(KEY);
    sessionStorage.setItem(KEY, JSON.stringify(await Promise.all(shots.map((s) => toDataUrl(s.file)))));
  } catch {
    try { sessionStorage.removeItem(KEY); } catch { /* storage is off */ }
  }
}

export async function loadPhotos(): Promise<Shot[]> {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "[]") as string[];
    return saved.filter((u) => u.startsWith("data:image/jpeg;base64,")).slice(0, MAX_PHOTOS).map((u) => {
      const bytes = Uint8Array.from(atob(u.slice(u.indexOf(",") + 1)), (c) => c.charCodeAt(0));
      return toShot(new File([bytes], "photo.jpg", { type: "image/jpeg" }));
    });
  } catch {
    return [];
  }
}
