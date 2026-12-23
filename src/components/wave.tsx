/** The van's wave, as a full-width section edge. Fill it with the colour of the section it belongs to. */
export function Wave({ className = "", flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true"
      className={`pointer-events-none block h-[clamp(36px,7vw,110px)] w-full ${flip ? "-scale-y-100" : ""} ${className}`}>
      <path opacity=".35" d="M0 70C220 10 420 6 660 46s470 60 780-24v98H0Z" />
      <path opacity=".6" d="M0 92C260 30 470 34 720 66s450 40 720-14v68H0Z" />
      <path d="M0 108C280 58 520 66 760 88s430 20 680-8v40H0Z" />
    </svg>
  );
}
