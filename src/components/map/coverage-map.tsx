"use client";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/icons";
import { site } from "@/lib/site";
import { towns, type Town } from "@/lib/shropshire";
import { MapCanvas } from "./map-canvas";
import { checkArea, townAnswer, wording, type Answer } from "./postcode";

const outline = "btn btn-light !min-h-[48px] !px-5 !py-2 whitespace-nowrap !shadow-[inset_0_0_0_2px_var(--color-navy)]";

/** "Do we cover you?": a postcode check beside a model of the county. The whole check runs in the browser. */
export function CoverageMap() {
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const card = useRef<HTMLDivElement>(null), map = useRef<HTMLDivElement>(null);

  const show = (a: Answer) => {
    setAnswer(a);
    // On a phone, put the keyboard away and show the answer with the map below it
    if (a.kind !== "yes") return;
    if (matchMedia("(pointer: coarse)").matches) input.current?.blur();
    setTimeout(() => {
      const c = card.current?.getBoundingClientRect(), m = map.current?.getBoundingClientRect();
      if (c && m && (m.bottom > innerHeight || c.top < 80)) card.current!.scrollIntoView({ block: m.top < c.top ? "nearest" : "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }, 250);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const a = checkArea(text);
    show(a);
    if (a.kind === "invalid") input.current?.focus();
  };
  const pick = (t: Town) => {
    setText("");
    show(townAnswer(t));
  };

  const words = answer && wording(answer);
  const chosen = answer?.kind === "yes" ? answer.town : undefined;
  return (
    <section aria-labelledby="cover-title" className="overflow-x-clip bg-foam">
      <div className="wrap grid gap-x-12 pt-10 pb-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.55fr)] lg:grid-rows-[auto_auto_1fr] lg:pt-14">
        <div className="lg:pt-10">
          <h2 id="cover-title" className="text-navy">Do we cover you?</h2>
          <form onSubmit={submit} noValidate className="mt-5">
            <label htmlFor="cover-postcode" className="font-display text-lg font-semibold text-navy">Type your postcode</label>
            <div className="mt-2 flex rounded-full bg-white p-1.5 shadow-lift ring-2 ring-navy/15 focus-within:ring-[3px] focus-within:ring-blue">
              <input ref={input} id="cover-postcode" name="postcode" value={text} onChange={(e) => setText(e.target.value)} type="text" autoComplete="postal-code" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
                enterKeyHint="go" maxLength={30} placeholder="SY3 7AB" aria-describedby="cover-private" aria-invalid={answer?.kind === "invalid" || undefined}
                className="font-display min-h-[56px] w-full min-w-0 flex-1 rounded-full bg-transparent pl-5 text-[1.45rem] font-semibold text-navy uppercase outline-none placeholder:font-medium placeholder:text-muted/60" />
              <button type="submit" className="btn min-h-[56px] flex-none !px-7 text-[1.1rem]">Check</button>
            </div>
            <p id="cover-private" className="mt-2.5 text-[15px] text-muted">Checked on your own device. Your postcode is not sent anywhere.</p>
          </form>
        </div>

        <div className="mt-4 lg:mt-6">
          <div ref={card} role="status" aria-live="polite" className="rounded-[20px] bg-white p-5 shadow-lift empty:hidden sm:p-6">
            {answer && words && (
              <>
                <p className="font-display flex items-start gap-2.5 text-[1.3rem] leading-tight font-bold text-navy">
                  {answer.kind === "yes" && <span className="mt-[-1px] grid size-7 flex-none place-items-center rounded-full bg-blue text-white"><Icon name="Check" className="size-4.5" /></span>}
                  {words.title}
                </p>
                <p className="mt-2 text-[16px]">{words.text}</p>
                {answer.kind !== "invalid" && (
                  <div className="mt-4 flex flex-wrap gap-3">
                    {answer.kind === "yes" && <Link href={`/contact/?area=${answer.code}#quote`} className="btn !min-h-[48px] !px-5 !py-2 whitespace-nowrap">Get a quote <Icon name="Arrow" /></Link>}
                    {answer.kind !== "yes" && <a href={site.phoneHref} className="btn !min-h-[48px] !px-5 !py-2 whitespace-nowrap"><Icon name="Phone" /> {site.phone}</a>}
                    {(answer.kind !== "yes" || answer.part) && <a href={site.smsHref} className={outline}>Text Matt</a>}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        <div className="lg:col-start-2 lg:row-span-3 lg:row-start-1">
          <div ref={map} className="relative -mx-[max(20px,4vw)] mt-2 h-[min(108vw,480px)] sm:h-[600px] lg:mr-[-3vw] lg:ml-0 lg:mt-0 lg:h-[680px]">
            <MapCanvas target={answer?.kind === "yes" ? answer : null} onTown={pick} />
          </div>
        </div>

        <div className="min-w-0 lg:mt-7">
          <h3 id="cover-towns" className="mt-3 text-[1.05rem] text-navy lg:mt-0">Or pick a town</h3>
          <ul aria-labelledby="cover-towns" className="-mx-[max(20px,4vw)] mt-1 flex gap-2 overflow-x-auto px-[max(20px,4vw)] py-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            {towns.map((t) => (
              <li key={t.name} className="flex-none">
                <button type="button" aria-pressed={chosen === t} onClick={() => pick(t)}
                  className="font-display min-h-11 rounded-full border-2 border-navy/25 bg-white px-4 text-[15px] font-semibold text-navy transition-colors hover:border-blue hover:text-blue aria-pressed:border-blue aria-pressed:bg-blue aria-pressed:text-white">
                  {t.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-4 text-[12.5px] leading-snug text-muted lg:col-span-2 lg:mt-6">
          Hills and Shrewsbury are drawn larger than life. Contains OS data © Crown copyright and database right 2026. Contains Royal Mail data © Royal Mail copyright and database right 2026.
          Contains National Statistics data © Crown copyright and database right 2026. Source: Office for National Statistics licensed under the{" "}
          <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" className="underline underline-offset-2 hover:text-navy">Open Government Licence v3.0</a>.
        </p>
      </div>
    </section>
  );
}
