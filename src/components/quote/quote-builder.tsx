"use client";
import { useState, useSyncExternalStore, type MouseEvent } from "react";
import { Icon } from "@/components/icons";
import { Photo } from "@/components/photo";
import { services, site, type ServiceId } from "@/lib/site";
import { composeMessage, mailHref, parseServices, smsHref } from "./message";

const onUrlChange = (cb: () => void) => {
  addEventListener("popstate", cb);
  return () => removeEventListener("popstate", cb);
};

type Field = "what" | "name" | "area";
type Status = "text" | "email" | "copied" | "copy-failed" | null;

const statusText: Record<Exclude<Status, null>, string> = {
  text: "Your messages app should now be open with this ready. Press send there to finish.",
  email: "Your email app should now be open with this ready. Press send there to finish.",
  copied: `Copied. Paste it into a text to ${site.phone} or an email to ${site.email}.`,
  "copy-failed": "Your browser blocked copying. Select the message above and copy it instead.",
};

const input =
  "mt-2 block w-full min-h-[52px] rounded-xl border-2 border-navy/25 bg-white px-4 py-3 text-[17px] text-ink placeholder:text-muted/80 hover:border-navy/45 aria-[invalid=true]:border-[#b3261e]";
/* The outlined button: text on wide screens, email on phones. */
const quietOnDesktop = "md:bg-white md:text-navy md:shadow-[inset_0_0_0_2px_var(--color-navy)] md:hover:bg-foam";
const quietOnPhone = "max-md:bg-white max-md:text-navy max-md:shadow-[inset_0_0_0_2px_var(--color-navy)] max-md:hover:bg-foam";

function Problem({ id, children }: { id: string; children?: string }) {
  return <p id={id} className="mt-2 font-medium text-[#b3261e] empty:hidden">{children}</p>;
}

export function QuoteBuilder() {
  const search = useSyncExternalStore(onUrlChange, () => location.search, () => "");
  // Until the visitor changes a tile, the choice comes from the link they followed.
  const [chosen, setChosen] = useState<ServiceId[] | null>(null);
  const picked = chosen ?? parseServices(search);
  const [name, setName] = useState("");
  const [area, setArea] = useState("");
  const [details, setDetails] = useState("");
  const [tried, setTried] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const problems: Partial<Record<Field, string>> = {};
  if (!picked.length && !details.trim()) problems.what = "Pick at least one service, or tell us what you need in the details box.";
  if (!name.trim()) problems.name = "Add your name so we know who to reply to.";
  if (!area.trim()) problems.area = "Add your postcode or area so we know where the job is.";
  const shown = tried ? problems : {};

  const message = composeMessage({ picked, name, area, details });

  const toggle = (id: ServiceId) =>
    setChosen(picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]);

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
    if (ready(e.currentTarget)) setStatus(via);
    else e.preventDefault();
  };

  const copy = async (e: MouseEvent) => {
    if (!ready(e.currentTarget)) return;
    try {
      await navigator.clipboard.writeText(message);
      setStatus("copied");
    } catch {
      setStatus("copy-failed");
    }
  };

  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); ready(e.currentTarget); }}
      className="grid gap-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-16">
      <div className="min-w-0">
        <fieldset aria-describedby="quote-what-problem">
          <legend className="font-display text-xl font-bold text-navy">What needs cleaning?</legend>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {services.map((s) => {
              const on = picked.includes(s.id);
              return (
                <label key={s.id}
                  className={`relative flex cursor-pointer flex-col overflow-hidden rounded-card bg-white transition duration-200 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-triton ${
                    on ? "translate-y-0.5 shadow-[0_0_0_3px_var(--color-blue)]" : "shadow-lift hover:-translate-y-1"}`}>
                  <input type="checkbox" name="services" value={s.id} checked={on} onChange={() => toggle(s.id)} className="sr-only" />
                  <Photo name={s.photo} alt="" sizes="(min-width: 1024px) 230px, (min-width: 640px) 30vw, 46vw" className="aspect-[4/3] w-full object-cover" />
                  <span aria-hidden="true"
                    className={`absolute top-3 right-3 grid size-8 place-items-center rounded-full ${on ? "bg-blue text-white" : "bg-white text-transparent shadow-[inset_0_0_0_2px_rgb(16_56_96/.35)]"}`}>
                    <Icon name="Check" className="size-5" />
                  </span>
                  <span className="font-display flex grow items-center px-3 py-3 text-[15px] leading-tight font-semibold text-navy sm:px-4">{s.title}</span>
                </label>
              );
            })}
          </div>
          <Problem id="quote-what-problem">{shown.what}</Problem>
        </fieldset>

        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="quote-name" className="font-display font-semibold text-navy">Your name</label>
            <input id="quote-name" name="name" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)}
              aria-invalid={!!shown.name} aria-describedby="quote-name-problem" className={input} />
            <Problem id="quote-name-problem">{shown.name}</Problem>
          </div>
          <div>
            <label htmlFor="quote-area" className="font-display font-semibold text-navy">Postcode or area</label>
            <input id="quote-area" name="area" autoComplete="postal-code" required value={area} onChange={(e) => setArea(e.target.value)}
              aria-invalid={!!shown.area} aria-describedby="quote-area-problem" className={input} />
            <Problem id="quote-area-problem">{shown.area}</Problem>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="quote-details" className="font-display font-semibold text-navy">
              Anything else? <span className="font-sans font-normal text-muted">(optional)</span>
            </label>
            <textarea id="quote-details" name="details" rows={4} value={details} onChange={(e) => setDetails(e.target.value)}
              placeholder="Rough size, access, when suits you" className={input} />
          </div>
        </div>
      </div>

      <div className="min-w-0">
        <div className="lg:sticky lg:top-28">
          <h3 className="text-navy">Your message</h3>
          <div className="mt-5 [perspective:1100px]">
            <div className="rounded-[28px] bg-foam p-4 shadow-lift sm:p-5 lg:[transform:rotateY(-7deg)_rotateX(3deg)]">
              <p id="quote-message" className="rounded-[20px] rounded-br-md bg-blue px-5 py-4 leading-normal [overflow-wrap:anywhere] whitespace-pre-wrap text-white">{message}</p>
            </div>
          </div>
          <p className="mt-6">
            These buttons open your own text or email app with the message filled in. Add a photo of the area there if you can, then press send.
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row lg:flex-col">
            <a href={smsHref(message)} onClick={send("text")} className={`btn ${quietOnDesktop}`}>Send by text</a>
            <a href={mailHref(message, area)} onClick={send("email")} className={`btn ${quietOnPhone}`}>Send by email</a>
            <button type="button" onClick={copy} className="font-display min-h-12 px-4 font-semibold text-navy underline decoration-triton decoration-2 underline-offset-4 hover:text-blue">Copy message</button>
          </div>
          <div role="status">
            {status && <p className="mt-4 rounded-xl bg-foam px-4 py-3 font-medium text-navy [overflow-wrap:anywhere]">{statusText[status]}</p>}
          </div>
          {(status === "text" || status === "email") && (
            <p className="mt-3 text-muted">Nothing opened? Copy the message, or call <a href={site.phoneHref} className="font-medium text-navy underline">{site.phone}</a>.</p>
          )}
        </div>
      </div>
    </form>
  );
}
