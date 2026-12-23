import { VanCanvas } from "@/components/house/van-canvas";

/** Fixed 16:10 stage for the van, so nothing shifts while the 3D model loads. Sits on a blue field. */
export function VanStage({ className = "" }: { className?: string }) {
  return (
    <figure className={className}>
      <div className="relative aspect-[16/10] w-full">
        <VanCanvas />
      </div>
      <figcaption className="mt-1 text-center text-[15px] font-medium">Drag to spin the van</figcaption>
    </figure>
  );
}
