/** Maps <Image src="van"> to the files made by scripts/images.mjs. */
export default function imageLoader({ src, width }: { src: string; width: number }) {
  if (src.startsWith("/")) return `${src}?w=${width}`;
  return `/img/${src}-${width}.webp`;
}
