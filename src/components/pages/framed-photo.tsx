import { Photo, type PhotoName } from "@/components/photo";

/** Cropped photo with a real edge and shadow. Leans in perspective from tablet up; settles flat under a pointer. */
export function FramedPhoto({ name, alt, sizes, className = "", lean = "none", focus = "object-center", priority }: {
  name: PhotoName; alt: string; sizes: string; className?: string;
  lean?: "left" | "right" | "none"; focus?: string; priority?: boolean;
}) {
  const leans = {
    left: "md:[transform:perspective(1400px)_rotateY(7deg)_rotateX(1.5deg)] md:hover:[transform:perspective(1400px)]",
    right: "md:[transform:perspective(1400px)_rotateY(-7deg)_rotateX(1.5deg)] md:hover:[transform:perspective(1400px)]",
    none: "md:hover:[transform:perspective(1400px)_rotateX(2deg)_translateY(-4px)]",
  };
  return (
    <div className={`overflow-hidden rounded-card bg-foam shadow-lift transition-transform duration-500 ease-out ${leans[lean]} ${className}`}>
      <Photo name={name} alt={alt} sizes={sizes} priority={priority} className={`h-full w-full object-cover ${focus}`} />
    </div>
  );
}
