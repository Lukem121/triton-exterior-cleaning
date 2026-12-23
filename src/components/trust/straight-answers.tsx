import Link from "next/link";
import { Tilt } from "@/components/home/tilt";
import { Icon } from "@/components/icons";
import { Photo } from "@/components/photo";
import { copy, reviews } from "@/lib/site";
import { Slab } from "./slab";
import css from "./slabs.module.css";

const { home, about, contact } = copy;

/** A reviewer's own words. Falls back to the whole review if the extract ever stops matching. */
function said(name: string, extract?: string) {
  const r = reviews.items.find((x) => x.name === name);
  return r && { name: r.name, text: extract && r.text.includes(extract) ? extract : r.text };
}

/* Every answer restates copy already on the site (src/lib/site.ts). Don't add claims here. */
const worries: { ask: string; answer: string; quote?: { name: string; text: string } }[] = [
  { ask: "What will it cost me?", answer: about.results[1] },
  { ask: "Are you insured?", answer: "Yes. We have specialised public liability insurance for commercial and residential cleaning." },
  { ask: "Will it damage my render or decking?", answer: "Sensitive surfaces like decking, render and cladding need low-pressure cleaning to avoid damage. That’s what our soft washing is: gentle but effective.",
    quote: said("Lynsey N.", "His attention to detail is second to none") },
  { ask: "Who will turn up, and when?", answer: "We show up when we say we will and respect your property at all times. Matt is the name you’ll see in our reviews.",
    quote: said("Amy C.", "He was brilliant from start to finish – efficient, professional, great attention to detail and clearly takes pride in his work.") },
  { ask: "Do you know what you’re doing?", answer: "Yes. Our staff are trained and qualified, including for safe use of chemicals and biocides, and properly equipped for every job.",
    quote: said("Emma C.") },
  { ask: "How soon will I hear back?", answer: contact.response },
];

/** The worries people have about letting someone clean their home, as a patio you wash to read. Then who Triton are. */
export function StraightAnswers() {
  const slabs = worries.map((w, i) => (
    <Slab key={w.ask} ask={w.ask} open={i === 0} look={i}>
      <p>{w.answer}</p>
      {w.quote && (
        <figure className="mt-3 border-t-2 border-navy/15 pt-3">
          <blockquote className="font-medium text-navy">“{w.quote.text}”</blockquote>
          <figcaption className="mt-1 text-[15px]">{w.quote.name}, Facebook review</figcaption>
        </figure>
      )}
    </Slab>
  ));
  return (
    <section className="overflow-x-clip bg-white">
      <div className="wrap pt-[clamp(56px,8vw,110px)] pb-10">
        <h2 className="max-w-[20ch] text-navy">Before you let anyone on your drive</h2>
        <p className="mt-4 text-lg">Fair questions, straight answers. Tap a slab to wash it.</p>
        <div className={`${css.patio} mt-8`}>
          <div className={css.column}>{slabs.slice(0, 3)}</div>
          <div className={css.column}>{slabs.slice(3)}</div>
        </div>
        <Link href="/contact/" className="btn mt-9 max-sm:w-full">Get a free quote <Icon name="Arrow" /></Link>

        <div className="mt-[clamp(56px,8vw,110px)] grid items-center gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
          <Tilt className="pr-[14%] pb-[16%]">
            <Photo name="block-paving-path" alt="A clean red block-paved path beside a lawn" sizes="(min-width: 1024px) 520px, 80vw" className="aspect-square h-auto w-full rounded-[20px] object-cover shadow-lift lg:aspect-[5/6]" />
            <div className="absolute right-[-16%] bottom-[-16%] w-[46%] [transform:translateZ(60px)]">
              <Photo name="sanding-paving" alt="Brushing sand into block paving" sizes="(min-width: 1024px) 260px, 40vw" className="aspect-[3/4] h-auto w-full rounded-[16px] border-[6px] border-white object-cover shadow-lift" />
            </div>
          </Tilt>
          <div>
            <p className="font-display text-lg font-semibold text-blue">{home.whoLabel}</p>
            <h2 className="mt-2 text-navy">{home.whoTitle}</h2>
            <p className="mt-5 max-w-[56ch] text-lg">{home.who}</p>
            <Link href="/about/" className="btn mt-8">More About Us <Icon name="Arrow" /></Link>
          </div>
        </div>
      </div>
    </section>
  );
}
