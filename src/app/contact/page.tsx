import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { Photo } from "@/components/photo";
import { QuoteBuilder } from "@/components/quote/quote-builder";
import { Wave } from "@/components/wave";
import { copy, site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact and Free Quotes",
  description: "Get a free exterior cleaning quote in Shrewsbury and Shropshire. Call or text 07585 172895, or email Triton Exterior Cleaning. We aim to reply within 24 hours.",
  alternates: { canonical: "/contact/" },
};

const tile =
  "flex min-h-[76px] sm:min-h-[84px] flex-col justify-center rounded-card bg-white px-5 py-3 sm:px-6 sm:py-4 text-navy shadow-[inset_0_-4px_0_rgb(16_56_96/.14),0_22px_40px_-18px_rgb(10_39_71/.75)] transition-transform hover:-translate-y-1 active:translate-y-0.5";

export default function ContactPage() {
  const { title, intro, formTitle, response } = copy.contact;
  return (
    <>
      <section className="bg-blue text-white">
        <div className="wrap grid items-center gap-4 pt-12 pb-6 sm:pt-16 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
          <div className="min-w-0">
            <h1>{title}</h1>
            <p className="mt-5 max-w-[52ch] text-lg">{intro}</p>
            <div className="mt-7 grid gap-4">
              <a href={site.phoneHref} className={tile}>
                <span className="text-[15px] text-muted">Phone</span>
                <span className="font-display text-[clamp(1.5rem,7vw,2.1rem)] leading-tight font-bold">{site.phone}</span>
              </a>
              <a href={`mailto:${site.email}`} className={tile}>
                <span className="text-[15px] text-muted">Email</span>
                <span className="font-display text-[clamp(.8rem,3.7vw,1.3rem)] leading-snug font-bold [overflow-wrap:anywhere]">{site.email}</span>
              </a>
            </div>
            <a href="#quote" className="btn btn-light mt-6 max-sm:w-full">Get a free quote <span aria-hidden="true" className="rotate-90"><Icon name="Arrow" /></span></a>
            <ul className="mt-4 flex flex-wrap gap-x-6">
              {site.socials.map((s) => (
                <li key={s.name}>
                  <a href={s.href} className="flex min-h-12 items-center gap-2 font-medium decoration-2 underline-offset-4 hover:underline"><Icon name={s.name} /> {s.name}</a>
                </li>
              ))}
            </ul>
          </div>
          <figure className="min-w-0 [perspective:1200px] max-lg:hidden">
            <a href="https://www.google.com/maps/place/Shrewsbury" className="block rounded-card shadow-[0_50px_60px_-30px_rgb(10_39_71/.85)] transition-transform duration-500 [transform:rotateX(24deg)_rotateZ(-7deg)] hover:[transform:rotateX(10deg)_rotateZ(-3deg)]">
              <Photo name="shrewsbury-map" alt="Map of Shrewsbury and the surrounding villages. Opens Google Maps." sizes="560px" className="rounded-card border-4 border-white" />
            </a>
            <figcaption className="relative mt-10 text-center"><span className="font-display font-semibold">{site.location}</span><span className="block text-[13px]">Map data © Google</span></figcaption>
          </figure>
          <p className="flex min-h-12 items-center lg:hidden"><span><span className="font-display font-semibold">Location:</span> {site.location}</span></p>
        </div>
        <Wave className="relative top-px fill-white" />
      </section>

      <section id="quote" className="wrap pt-10 pb-[clamp(64px,9vw,120px)]">
        <h2 className="text-navy">{formTitle}</h2>
        <p className="mt-4 mb-8 max-w-[56ch] text-lg">Tap what needs doing and we’ll write the message for you. {response}</p>
        <noscript><p className="mb-10 rounded-xl bg-foam p-5">The message builder below needs JavaScript. You can still call, text or email us using the details above.</p></noscript>
        <QuoteBuilder />
      </section>
    </>
  );
}
