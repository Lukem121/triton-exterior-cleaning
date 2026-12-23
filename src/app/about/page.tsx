import type { Metadata } from "next";
import { Cta } from "@/components/cta";
import { Icon } from "@/components/icons";
import { FramedPhoto } from "@/components/pages/framed-photo";
import { VanStage } from "@/components/pages/van-stage";
import { Wave } from "@/components/wave";
import { copy } from "@/lib/site";

const about = copy.about;

export const metadata: Metadata = {
  title: "About Us",
  description: about.intro,
  alternates: { canonical: "/about/" },
};

export default function AboutPage() {
  return (
    <>
      <section className="flow-root bg-blue text-white">
        <div className="wrap grid items-center gap-x-[4vw] gap-y-8 pt-[clamp(48px,6vw,80px)] lg:grid-cols-[1fr_1.75fr]">
          <div>
            <h1>{about.title}</h1>
            <p className="mt-5 max-w-[48ch] text-[1.2rem]">{about.intro}</p>
          </div>
          <VanStage className="-mx-3 md:mx-0" />
        </div>
        <Wave className="mt-8 -mb-0.5 fill-white" />
      </section>

      <section className="wrap band grid items-center gap-10 md:grid-cols-[1fr_1.1fr] md:gap-[6vw]">
        <div>
          <h2 className="text-navy">{about.resultsTitle}</h2>
          <p className="mt-6 text-muted">{about.results[0]}</p>
          <p className="font-display mt-6 text-[1.25rem] leading-snug font-semibold text-navy">{about.results[1]}</p>
        </div>
        <FramedPhoto name="herringbone-path" alt="Freshly washed red herringbone block paving, still wet" lean="right" focus="object-[50%_60%]"
          sizes="(min-width: 1240px) 580px, (min-width: 768px) 48vw, 92vw" className="aspect-[4/5]" />
      </section>

      <Wave className="-mb-px fill-navy" />
      <section className="bg-navy text-white">
        <div className="wrap grid gap-6 py-10 md:py-14 lg:grid-cols-[1fr_2.2fr] lg:gap-[5vw]">
          <h2>{about.missionTitle}</h2>
          <p className="text-[clamp(1.15rem,1rem+.8vw,1.5rem)] leading-[1.55]">{about.mission}</p>
        </div>
      </section>
      <Wave flip className="-mt-px fill-navy" />

      <section className="wrap band">
        <h2 className="text-navy">{about.valuesTitle}</h2>
        <dl className="mt-8">
          {about.values.map((v) => (
            <div key={v.title} className="grid gap-2 border-t-2 border-navy/15 py-8 md:grid-cols-[1fr_1.5fr] md:gap-[5vw]">
              <dt className="font-display text-[1.5rem] leading-tight font-bold text-blue">{v.title}</dt>
              <dd className="max-w-[62ch] text-muted">{v.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="wrap pb-20 md:pb-28">
        <div className="relative grid items-center md:grid-cols-12">
          <FramedPhoto name="block-paving-path" alt="A clean red block paved path beside a lawn" focus="object-[50%_70%]"
            sizes="(min-width: 1240px) 570px, (min-width: 768px) 46vw, 92vw" className="aspect-[4/3] md:col-span-6 md:col-start-1 md:row-start-1 md:aspect-[4/5]" />
          <div className="relative -mt-12 ml-5 rounded-card bg-blue p-7 text-white shadow-lift md:col-span-7 md:col-start-6 md:row-start-1 md:mt-0 md:ml-0 md:p-12">
            <h2>{about.whyTitle}</h2>
            <p className="mt-4">{about.why}</p>
            <ul className="mt-6 space-y-4">
              {about.reasons.map((r) => (
                <li key={r} className="font-display flex gap-3 text-[1.08rem] leading-snug font-semibold">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white text-blue"><Icon name="Check" className="size-5" /></span>
                  <span className="pt-0.5">{r}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <Cta title={copy.home.ctaTitle} />
    </>
  );
}
