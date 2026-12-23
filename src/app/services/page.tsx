import type { Metadata } from "next";
import { Cta } from "@/components/cta";
import { FramedPhoto } from "@/components/pages/framed-photo";
import { ServiceCopy } from "@/components/pages/service-copy";
import { Wave } from "@/components/wave";
import { copy, services, type Service, type ServiceId } from "@/lib/site";

export const metadata: Metadata = {
  title: "Services",
  description: "Pressure washing, gutter clearance, soft washing, fascia and soffit cleaning, patio repointing and window cleaning to maintain and enhance your outdoor areas.",
  alternates: { canonical: "/services/" },
};

const byId = Object.fromEntries(services.map((s) => [s.id, s])) as Record<ServiceId, Service>;
const pressure = byId["pressure-washing"], gutter = byId["gutter-clearance"], soft = byId["soft-washing"],
  fascia = byId["fascia-soffit-gutter"], repointing = byId["patio-repointing"], windows = byId["windows-conservatories"];

export default function ServicesPage() {
  return (
    <>
      <section className="flow-root bg-blue text-white">
        <div className="wrap pt-[clamp(48px,7vw,96px)] pb-10">
          <h1>{copy.services.title}</h1>
          <p className="mt-5 max-w-[46ch] text-[1.2rem]">{copy.services.intro}</p>
        </div>
        <nav aria-label="Jump to a service" className="mx-auto max-w-[1240px]">
          <ul className="flex gap-2.5 overflow-x-auto lg:gap-2 px-[max(20px,4vw)] py-2 [scrollbar-width:none] lg:flex-wrap">
            {services.map((s) => (
              <li key={s.id} className="shrink-0">
                <a href={`#${s.id}`} className="font-display flex min-h-11 items-center rounded-full bg-navy px-5 text-[15px] font-semibold lg:px-3.5 lg:text-[14px] whitespace-nowrap transition-colors hover:bg-white hover:text-navy focus-visible:outline-white">{s.title}</a>
              </li>
            ))}
          </ul>
        </nav>
        <Wave className="mt-6 -mb-0.5 fill-white" />
      </section>

      <section className="wrap pt-10 md:pt-14">
        <h2 className="text-navy">{copy.services.helpTitle}</h2>

        <article id={pressure.id} className="mt-10 grid items-center gap-9 md:grid-cols-[1.25fr_1fr] md:gap-[6vw]">
          <div className="relative pb-14 md:pb-20">
            <FramedPhoto name={pressure.photo} alt={pressure.alt} lean="left" priority focus="object-[50%_60%]"
              sizes="(min-width: 1240px) 620px, (min-width: 768px) 52vw, 92vw" className="aspect-[4/5] w-[90%] md:aspect-[5/6]" />
            <FramedPhoto name="block-paving-path" alt="A clean red block paved path beside a lawn" 
              sizes="(min-width: 768px) 260px, 42vw" className="absolute right-0 bottom-0 aspect-square w-[44%] border-[6px] border-white" />
          </div>
          <ServiceCopy service={pressure} />
        </article>
      </section>

      <div className="mt-16 md:mt-24">
        <Wave className="-mb-px fill-foam" />
        <section id={gutter.id} className="bg-foam">
          <div className="wrap grid items-center gap-9 pt-8 pb-12 md:grid-cols-[1fr_1.35fr] md:gap-[6vw]">
            <ServiceCopy service={gutter} className="order-2 md:order-1" />
            <FramedPhoto name={gutter.photo} alt={gutter.alt} lean="right" focus="object-[50%_42%]"
              sizes="(min-width: 1240px) 650px, (min-width: 768px) 54vw, 92vw" className="order-1 aspect-[5/4] md:order-2" />
          </div>
        </section>
        <Wave flip className="-mt-px fill-foam" />
      </div>

      <section className="wrap grid gap-16 pt-12 pb-16 md:grid-cols-2 md:gap-[6vw] md:pt-16 md:pb-24">
        <article id={soft.id}>
          <FramedPhoto name={soft.photo} alt={soft.alt} focus="object-[50%_75%]"
            sizes="(min-width: 1240px) 550px, (min-width: 768px) 44vw, 92vw" className="aspect-[4/3] md:aspect-[4/5]" />
          <ServiceCopy service={soft} className="mt-8" />
        </article>
        <article id={fascia.id} className="md:mt-32">
          <FramedPhoto name={fascia.photo} alt={fascia.alt} focus="object-[50%_45%]"
            sizes="(min-width: 1240px) 550px, (min-width: 768px) 44vw, 92vw" className="aspect-[4/3] md:aspect-[4/5]" />
          <ServiceCopy service={fascia} className="mt-8" />
        </article>
      </section>

      <Wave className="-mb-px fill-navy" />
      <section id={repointing.id} className="bg-navy">
        <div className="wrap grid items-center gap-9 pt-8 pb-12 md:grid-cols-[1.35fr_1fr] md:gap-[6vw]">
          <div className="relative pb-12 md:pb-16">
            <FramedPhoto name={repointing.photo} alt={repointing.alt} lean="left"
              sizes="(min-width: 1240px) 650px, (min-width: 768px) 54vw, 92vw" className="aspect-square w-[92%] md:aspect-[6/5]" />
            <FramedPhoto name="sanding-paving" alt="Brushing sand into the joints of block paving" focus="object-[50%_20%]"
              sizes="(min-width: 768px) 220px, 34vw" className="absolute right-0 bottom-0 aspect-[3/4] w-[34%] border-[6px] border-navy" />
          </div>
          <ServiceCopy service={repointing} dark />
        </div>
      </section>
      <Wave flip className="-mt-px fill-navy" />

      <section className="wrap pt-12 pb-16 md:pt-16">
        <article id={windows.id} className="grid items-center gap-9 md:grid-cols-[1fr_1.1fr] md:gap-[6vw]">
          <ServiceCopy service={windows} className="order-2 md:order-1" />
          <FramedPhoto name={windows.photo} alt={windows.alt} lean="right"
            sizes="(min-width: 1240px) 580px, (min-width: 768px) 48vw, 92vw" className="order-1 aspect-[4/5] md:order-2" />
        </article>
        <FramedPhoto name="van" alt="The Triton Exterior Cleaning van, with logo, phone number and list of services"
          sizes="(min-width: 1240px) 1140px, 92vw" className="mt-20 aspect-[1600/876] md:mt-28" />
      </section>

      <Cta title={copy.services.ctaTitle} />
    </>
  );
}
