"use client";
import type { ServiceId } from "@/lib/site";

export type HouseCanvasProps = {
  /** Part being shown: the camera moves to it. null = whole house. */
  selected: ServiceId | null;
  /** Parts already washed. Adding an id plays its washing animation. */
  washed: ReadonlySet<ServiceId>;
  /** A part (or its marker) was tapped. */
  onSelect: (id: ServiceId) => void;
  className?: string;
};

/** The 3D house. Fills its parent, transparent background. */
export function HouseCanvas({ className }: HouseCanvasProps) {
  return <div className={className} />;
}
