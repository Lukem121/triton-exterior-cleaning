"use client";
import { useRef, useState } from "react";
import { MAX_PHOTOS, shrink, toShot, type Shot } from "./photos";
import css from "./quote.module.css";

const Camera = ({ className }: { className: string }) => (
  <svg viewBox="0 0 48 40" aria-hidden="true" className={className}>
    <path d="M16 6h16l4 6h6a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V16a4 4 0 0 1 4-4h6Z" fill="#103860" />
    <circle cx="24" cy="24" r="10" fill="#fff" /><circle cx="24" cy="24" r="7" fill="#3890c0" /><path d="M20 22a5 5 0 0 1 4-3" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" />
  </svg>
);

/** Up to four photos, resized here on the visitor's own device. */
export function PhotoPicker({ shots, onAdd, onRemove }: { shots: Shot[]; onAdd: (s: Shot[]) => void; onRemove: (id: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const room = MAX_PHOTOS - shots.length;

  const add = async (files: File[]) => {
    if (!files.length || busy) return;
    setBusy(true);
    setNote("");
    const done: Shot[] = [];
    let bad = 0;
    // One at a time: several full-size photos at once can be too much for a phone.
    for (const f of files.slice(0, room)) {
      try { done.push(toShot(await shrink(f))); } catch { bad++; }
    }
    if (done.length) onAdd(done);
    setBusy(false);
    setNote([
      bad ? `${bad === 1 ? "One photo" : `${bad} photos`} couldn’t be opened here. You can still add ${bad === 1 ? "it" : "them"} in your text or email.` : "",
      files.length > room ? `You can add up to ${MAX_PHOTOS} here, so we kept the first ${done.length}.` : "",
    ].filter(Boolean).join(" "));
  };

  const remove = (id: string) => {
    onRemove(id);
    setNote("");
    // After the render, in case the picker was full and so switched off.
    requestAnimationFrame(() => input.current?.focus());
  };

  return (
    <div role="group" aria-labelledby="quote-photos" onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); void add([...e.dataTransfer.files].filter((f) => f.type.startsWith("image/"))); }}>
      <h3 id="quote-photos" className="text-xl text-navy">Got a photo? <span className="font-sans text-[17px] font-normal text-muted">(optional)</span></h3>
      <p id="quote-photos-help" className="mt-1">Add up to {MAX_PHOTOS}. They stay on your device until you press a send or copy button, and we remove any location details.</p>
      <ul className="mt-4 grid grid-cols-4 gap-2.5 empty:hidden sm:gap-4">
        {shots.map((s, i) => (
          <li key={s.id} className={`${css.shot} relative`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a local preview, nothing to optimise */}
            <img src={s.url} alt={`Your photo ${i + 1}`} className="aspect-square w-full rounded-2xl object-cover shadow-lift" />
            <button type="button" onClick={() => remove(s.id)} aria-label={`Remove photo ${i + 1}`}
              className="absolute -top-2.5 -right-2.5 grid size-11 place-items-center rounded-full">
              <span className="grid size-8 place-items-center rounded-full bg-navy text-white shadow-[0_0_0_3px_#fff]">
                <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 stroke-current stroke-[3] [stroke-linecap:round]"><path d="m7 7 10 10M17 7 7 17" /></svg>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <label className={`mt-4 flex min-h-[72px] items-center justify-center gap-4 rounded-card border-2 border-dashed border-navy/35 px-5 py-4 transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-triton ${room ? "cursor-pointer hover:border-blue hover:bg-foam" : "opacity-60"}`}>
        <input ref={input} type="file" accept="image/*" multiple disabled={!room} aria-describedby="quote-photos-help" className="sr-only"
          onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; void add(files); }} />
        <Camera className="h-9 w-auto shrink-0" />
        <span className="font-display font-semibold text-navy">{busy ? "Getting your photos ready…" : !room ? `That’s all ${MAX_PHOTOS} photos` : shots.length ? "Add another photo" : "Add photos"}</span>
      </label>
      <p role="status" className="mt-3 font-medium text-navy empty:hidden">{note}</p>
    </div>
  );
}
