import Image from "next/image";
import sizes from "@/lib/image-sizes.json";

export type PhotoName = keyof typeof sizes;

/** A photo from public/img. Always pass `sizes` matching the rendered width. */
export function Photo({ name, alt, sizes: s, className, priority }: {
  name: PhotoName; alt: string; sizes: string; className?: string; priority?: boolean;
}) {
  const { width, height } = sizes[name];
  return <Image src={name} alt={alt} width={width} height={height} sizes={s} className={className} preload={priority} />;
}
