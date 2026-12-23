"use client";
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from "react";
import { Icon } from "@/components/icons";
import { Photo } from "@/components/photo";
import { services, site, type ServiceId } from "@/lib/site";
import { Finish } from "./finish";
import { composeMessage, mailHref, newestLine, smsHref, startingDraft, type Draft } from "./message";
import { notify } from "./notify";
import { PhonePreview } from "./phone-preview";
import { PhotoPicker } from "./photo-picker";
import { loadPhotos, savePhotos, shareFiles, type Shot } from "./photos";
import { questionsFor } from "./questions";
import { answered, QuickQuestions, type Step } from "./quick-questions";
import css from "./quote.module.css";

const KEY = "triton-quote";
const onUrlChange = (cb: () => void) => {
  addEventListener("popstate", cb);
  return () => removeEventListener("popstate", cb);
};
const never = () => () => {};
const readSaved = () => { try { return sessionStorage.getItem(KEY) ?? ""; } catch { return ""; } };

type Field = "what" | "name" | "area";
type Status = "text" | "email" | "shared" | "copied" | "number" | "copy-failed" | "share-stopped" | "share-failed" | null;

const statusText: Record<Exclude<Status, null>, string> = {
  text: "Your messages app should now be open with this ready. Press send there to finish.",
  email: "Your email app should now be open with this ready. Press send there to finish.",
  shared: `Your message and photos are with the app you chose. Send them to ${site.phone} there to finish.`,
  copied: `Copied. Paste it into a text to ${site.phone} or an email to ${site.email}.`,
  number: `Copied ${site.phone}. Now choose Send with photos and paste it in as who to send to.`,
  "copy-failed": "Your browser blocked copying. Select the text and copy it instead.",
  "share-stopped": "Nothing has been sent. Your message is still here when you’re ready.",
  "share-failed": "That didn’t open. Use Send by text or Send by email, then add your photos there.",
};

const input =
  "mt-2 block w-full min-h-[52px] scroll-mb-28 rounded-xl border-2 border-navy/25 bg-white px-4 py-3 text-[17px] text-ink placeholder:text-muted/80 hover:border-navy/45 aria-[invalid=true]:border-[#b3261e]";
const quiet = "!bg-white !text-navy !shadow-[inset_0_0_0_2px_var(--color-navy)] hover:!bg-foam";
/* The outlined button: text on wide screens, email on phones. */
const quietOnDesktop = "md:bg-white md:text-navy md:shadow-[inset_0_0_0_2px_var(--color-navy)] md:hover:bg-foam";
const quietOnPhone = "max-md:bg-white max-md:text-navy max-md:shadow-[inset_0_0_0_2px_var(--color-navy)] max-md:hover:bg-foam";
const textButton = "font-display min-h-12 px-4 font-semibold text-navy underline decoration-triton decoration-2 underline-offset-4 hover:text-blue";

function Problem({ id, children }: { id: string; children?: string }) {
  return <p id={id} className="mt-2 font-medium text-[#b3261e] empty:hidden">{children}</p>;
}

/** Which part of the form comes next on a phone: the first one still below the screen. */
function useNextPart() {
  const [next, setNext] = useState("quote-send");
  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame = 0;
      const below = ["quote-questions", "quote-pictures", "quote-you"].find((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? 0) > innerHeight * 0.72);
      setNext(below ?? "quote-send");
    };
    const queue = () => { frame ||= requestAnimationFrame(look); };
    queue();
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", queue); removeEventListener("resize", queue); };
  }, []);
  return next;
}
const partNames: Record<string, string> = { "quote-questions": "Questions", "quote-pictures": "Photos", "quote-you": "Your name", "quote-send": "Finish" };

export function QuoteBuilder() {
  const search = useSyncExternalStore(onUrlChange, () => location.search, () => "");
  const saved = useSyncExternalStore(never, readSaved, () => "");
  // Until the visitor changes something, the form follows their link and anything saved before a reload.
  const [draft, setDraft] = useState<Draft | null>(null);
  const quote = draft ?? startingDraft(search, saved);
  const { picked, answers, name, area, details } = quote;
  const [step, setStep] = useState<Step | null>(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const [newest, setNewest] = useState("");
  const [tried, setTried] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const outcome = useRef<HTMLDivElement>(null);
  const nextPart = useNextPart();

  useEffect(() => {
    if (!draft) return;
    try { sessionStorage.setItem(KEY, JSON.stringify(draft)); } catch { /* storage is off or full */ }
  }, [draft]);
  useEffect(() => {
    let live = true;
    void loadPhotos().then((s) => { if (live && s.length) setShots((now) => (now.length ? now : s)); });
    return () => { live = false; };
  }, []);
  useEffect(() => { if (status) outcome.current?.scrollIntoView({ block: "nearest" }); }, [status]);

  const questions = questionsFor(picked, answers);
  const current: Step = step && (step === "done" || questions.some((q) => q.id === step)) ? step : questions.find((q) => !answered(q, answers))?.id ?? "done";
  const message = composeMessage(quote, shots.length);

  const patch = (change: Partial<Draft>) => {
    const after = { ...quote, ...change, search };
    setNewest(newestLine(message, composeMessage(after, shots.length)) || newest);
    setDraft(after);
    setStatus(null);
  };
  const toggle = (id: ServiceId) => {
    const after = picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id];
    patch({ picked: after });
    // Go back for this service's questions if the visitor is already past them.
    const list = questionsFor(after, answers);
    const fresh = list.findIndex((q) => !answered(q, answers) && !questions.some((x) => x.id === q.id));
    const at = current === "done" ? list.length : list.findIndex((q) => q.id === current);
    if (fresh >= 0 && fresh < at) setStep(list[fresh].id);
    else if (current !== "done") setStep(at < 0 ? null : current);
  };
  const changeShots = (after: Shot[]) => {
    setShots(after);
    setStatus(null);
    setNewest(newestLine(message, composeMessage(quote, after.length)) || newest);
    void savePhotos(after);
  };

  const problems: Partial<Record<Field, string>> = {};
  if (!picked.length && !details.trim()) problems.what = "Pick at least one service, or tell us what you need in the details box.";
  if (!name.trim()) problems.name = "Add your name so we know who to reply to.";
  if (!area.trim()) problems.area = "Add your postcode or area so we know where the job is.";
  const shown = tried ? problems : {};

  /** True when ready to go. Otherwise shows what's missing and moves to it. */
  const ready = (el: Element) => {
    const first = (["what", "name", "area"] as const).find((f) => problems[f]);
    if (!first) return true;
    setTried(true);
    setStatus(null);
    el.closest("form")?.querySelector<HTMLElement>(first === "what" ? "input[type=checkbox]" : `#quote-${first}`)?.focus();
    return false;
  };

  const send = (via: "text" | "email") => (e: MouseEvent) => {
    if (!ready(e.currentTarget)) return e.preventDefault();
    setStatus(via);
    void notify(message, `Send by ${via}`, files);
  };
  const copy = async (text: string, done: Status) => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus(done);
    } catch {
      setStatus("copy-failed");
    }
  };

  // Photos only ever arrive in the browser, so this is never asked during the server render.
  const files = shareFiles(shots);
  const canShare = files.length > 0 && typeof navigator.share === "function" && !!navigator.canShare?.({ files, text: message });
  const share = async (e: MouseEvent) => {
    if (!ready(e.currentTarget)) return;
    setStatus(null);
    try {
      await navigator.share({ files, text: message });
      setStatus("shared");
      void notify(message, `Send with ${photos}`, files);
    } catch (err) {
      setStatus((err as Error)?.name === "AbortError" ? "share-stopped" : "share-failed");
    }
  };

  const finished = status === "text" || status === "email" || status === "shared";
  const photos = shots.length === 1 ? "photo" : "photos";
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); ready(e.currentTarget); }}
      className="grid gap-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16">
      <div className="min-w-0">
        <fieldset aria-describedby="quote-what-problem">
          <legend className="font-display text-xl font-bold text-navy">What needs cleaning?</legend>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-5 sm:grid-cols-3 sm:gap-4">
            {services.map((s) => {
              const on = picked.includes(s.id);
              return (
                <label key={s.id}
                  className={`relative flex cursor-pointer flex-col overflow-hidden rounded-card bg-white transition duration-200 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-triton ${
                    on ? "translate-y-0.5 shadow-[0_0_0_3px_var(--color-blue)]" : "shadow-lift hover:-translate-y-1"}`}>
                  <input type="checkbox" name="services" value={s.id} checked={on} onChange={() => toggle(s.id)} className="sr-only" />
                  <Photo name={s.photo} alt="" sizes="(min-width: 1024px) 230px, (min-width: 640px) 30vw, 46vw" className="aspect-[16/9] w-full object-cover sm:aspect-[4/3]" />
                  <span aria-hidden="true"
                    className={`absolute top-3 right-3 grid size-8 place-items-center rounded-full transition-transform ${on ? "scale-110 bg-blue text-white" : "bg-white text-transparent shadow-[inset_0_0_0_2px_rgb(16_56_96/.35)]"}`}>
                    <Icon name="Check" className="size-5" />
                  </span>
                  <span className="font-display flex grow items-center px-3 py-2.5 text-[15px] leading-tight font-semibold text-navy sm:px-4 sm:py-3">{s.title}</span>
                </label>
              );
            })}
          </div>
          <Problem id="quote-what-problem">{shown.what}</Problem>
        </fieldset>

        {picked.length > 0 && (
          <div id="quote-questions" className="mt-6">
            <QuickQuestions questions={questions} answers={answers} step={current} onStep={setStep}
              onAnswer={(id, value) => { setStep(id); patch({ answers: { ...answers, [id]: value } }); }} />
          </div>
        )}

        <div id="quote-pictures" className="mt-10">
          <PhotoPicker shots={shots} onAdd={(s) => changeShots([...shots, ...s])}
            onRemove={(id) => { URL.revokeObjectURL(shots.find((s) => s.id === id)?.url ?? ""); changeShots(shots.filter((s) => s.id !== id)); }} />
        </div>

        <div id="quote-you" className="mt-10 grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="quote-name" className="font-display font-semibold text-navy">Your name</label>
            <input id="quote-name" name="name" autoComplete="name" required value={name} onChange={(e) => patch({ name: e.target.value })}
              aria-invalid={!!shown.name} aria-describedby="quote-name-problem" className={input} />
            <Problem id="quote-name-problem">{shown.name}</Problem>
          </div>
          <div>
            <label htmlFor="quote-area" className="font-display font-semibold text-navy">Postcode or area</label>
            <input id="quote-area" name="area" autoComplete="postal-code" required value={area} onChange={(e) => patch({ area: e.target.value })}
              aria-invalid={!!shown.area} aria-describedby="quote-area-problem" className={input} />
            <Problem id="quote-area-problem">{shown.area}</Problem>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="quote-details" className="font-display font-semibold text-navy">
              Anything else? <span className="font-sans font-normal text-muted">(optional)</span>
            </label>
            <textarea id="quote-details" name="details" rows={2} value={details} onChange={(e) => patch({ details: e.target.value })}
              placeholder="Access, parking, best time to ring" className={input} />
          </div>
        </div>

        {/* Phones: the message in brief, and the way on. It lets go once the send step is reached. */}
        {(picked.length > 0 || newest) && (
          <div className="pointer-events-none sticky bottom-0 z-30 -mx-[max(20px,4vw)] mt-8 lg:hidden">
            <div className={`${css.bar} pointer-events-auto flex items-center gap-3 bg-white/95 px-[max(20px,4vw)] pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-1px_0_rgb(16_56_96/.12)] backdrop-blur`}>
              <p aria-hidden="true" className="min-w-0 flex-1 overflow-hidden rounded-2xl rounded-br-md bg-blue px-3.5 py-2 text-[15px] leading-snug text-white">
                <span key={newest} className={`${css.line} line-clamp-2`}>{newest || `${picked.length} ${picked.length === 1 ? "service" : "services"} picked`}</span>
              </p>
              <button type="button" className="btn !min-h-12 shrink-0"
                onClick={() => document.getElementById(nextPart)?.scrollIntoView({ block: "start" })}>{partNames[nextPart]}<span aria-hidden="true" className="rotate-90"><Icon name="Arrow" /></span></button>
            </div>
          </div>
        )}
      </div>

      <div id="quote-send" className="min-w-0">
        <div className="flex flex-col gap-8 md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:items-start lg:sticky lg:top-24 lg:gap-6">
          <div className="relative z-10 min-w-0 lg:order-2">
            <h3 className="text-xl text-navy">Ready to send</h3>
            <p className="mt-1.5 text-[16px]">
              {!shots.length ? "These open your own text or email app with the message filled in. You press send there."
                : canShare ? `Choose Messages, WhatsApp or email, then send it to ${site.phone}.`
                : `Your ${photos} can’t be attached from here. Open the text or email below, add ${shots.length === 1 ? "it" : "them"} yourself, then press send.`}
            </p>
            {canShare && (
              <button type="button" onClick={share} className="btn mt-4 w-full">Send with {photos}</button>
            )}
            <div className={`flex flex-wrap gap-3 ${canShare ? "mt-3" : "mt-4"}`}>
              <a href={smsHref(message)} onClick={send("text")} className={`btn min-w-[8.5rem] flex-1 !px-3 whitespace-nowrap ${canShare ? quiet : quietOnDesktop}`}>Send by text</a>
              <a href={mailHref(message, area)} onClick={send("email")} className={`btn min-w-[8.5rem] flex-1 !px-3 whitespace-nowrap ${canShare ? quiet : quietOnPhone}`}>Send by email</a>
            </div>
            <div className="mt-1 flex justify-center gap-x-2">
              <button type="button" onClick={(e) => { if (!ready(e.currentTarget)) return; void copy(message, "copied"); void notify(message, "Copy message", files); }} className={textButton}>Copy message</button>
              {canShare && <button type="button" onClick={() => void copy(site.phone, "number")} className={textButton}>Copy number</button>}
            </div>
            <p className="mt-1 text-center text-[14px] text-muted">When you send or copy this, a copy{shots.length ? ` with your ${photos}` : ""} also goes to the person who looks after this website.</p>
            {/* On wide screens the finish lands over the phone, where the visitor is already looking. */}
            <div ref={outcome} role="status" className={`scroll-mb-6 ${finished ? "lg:absolute lg:inset-x-0 lg:bottom-full lg:mb-5" : ""}`}>
              {finished ? <Finish key={status} title="Nearly there">{statusText[status]}</Finish>
                : status && <p className="mt-2 rounded-xl bg-foam px-4 py-3 font-medium text-navy [overflow-wrap:anywhere]">{statusText[status]}</p>}
            </div>
          </div>
          <PhonePreview message={message} shots={shots} short={canShare} />
        </div>
      </div>
    </form>
  );
}
