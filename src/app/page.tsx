import Link from "next/link";
import { Cta } from "@/components/cta";
import { Tilt } from "@/components/home/tilt";
import { HouseExperience } from "@/components/house/house-experience";
import { Icon } from "@/components/icons";
import { Photo } from "@/components/photo";
import { Wave } from "@/components/wave";
import { BeforeAfter } from "@/components/work/before-after";
import { Clip } from "@/components/work/clip";
import { Reviews } from "@/components/work/reviews";
import { clips, copy, site, videosHref } from "@/lib/site";

const { home } = copy;
// The first sentence opens the page; the rest follows the house.
const cut = home.intro.indexOf(". ") + 1;
const [line, lead] = [home.intro.slice(0, cut), home.intro.slice(cut + 1)];
const [washing, ...others] = home.help;
const mapsHref = "https://www.google.com/maps/search/?api=1&query=Shrewsbury%2C+Shropshire";
const moreLink = "font-display inline-flex min-h-11 items-center gap-2 font-semibold text-blue underline decoration-2 underline-offset-4 hover:text-navy";

export default function Home() {
  return (
    <>
      <section className="relative overflow-x-clip bg-blue text-white">
        <HouseExperience title={home.title} line={line} />
        <Wave className="relative top-px fill-white" />
      </section>

      <section className="wrap grid items-center gap-10 pt-6 pb-[clamp(64px,9vw,120px)] lg:grid-cols-[1fr_1.15fr] lg:gap-16">
        <p className="text-[clamp(1.2rem,1rem+.8vw,1.6rem)] leading-normal font-medium text-navy">{lead}</p>
        <Tilt>
          <Photo name="van" alt="The Triton Exterior Cleaning van" sizes="(min-width: 1024px) 620px, 92vw" className="h-auto w-full rounded-[20px] shadow-lift" />
        </Tilt>
      </section>

      <section className="flow-root bg-navy text-white">
        <Wave flip className="-mt-px fill-white" />
        <div className="wrap pt-10 pb-20"><BeforeAfter /></div>
        <Wave className="-mb-0.5 fill-foam" />
      </section>

      <section className="bg-foam">
        <div className="wrap pt-14 pb-24"><Reviews /></div>
      </section>

      <section>
        <div className="wrap grid items-center gap-14 pt-[clamp(64px,9vw,120px)] pb-10 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
          <Tilt className="pr-[14%] pb-[16%]">
            <Photo name="block-paving-path" alt="A clean red block-paved path beside a lawn" sizes="(min-width: 1024px) 520px, 80vw" className="aspect-[4/5] h-auto w-full rounded-[20px] object-cover shadow-lift" />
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
      </section>

      <section className="band wrap">
        <h2 className="text-navy">{home.helpTitle}</h2>
        <div className="mt-10 grid gap-14 lg:grid-cols-[1.12fr_1fr] lg:gap-16">
          <article className="relative">
            <Photo name={washing.photo} alt={washing.alt} sizes="(min-width: 1024px) 620px, 92vw" className="aspect-[4/5] h-auto w-full rounded-[20px] object-cover shadow-lift lg:h-full lg:max-h-[860px]" />
            <div className="relative mx-3 -mt-24 rounded-[20px] bg-white p-6 shadow-lift sm:mx-8 sm:p-8 lg:absolute lg:right-[-32px] lg:bottom-8 lg:left-10 lg:m-0">
              <h3 className="text-[1.6rem] text-navy">{washing.title}</h3>
              <p className="mt-3">{washing.text}</p>
              <Link href={washing.href} className={`${moreLink} mt-3`}>About pressure washing <Icon name="Arrow" /></Link>
            </div>
          </article>
          <div className="grid content-between gap-14">
            {others.map((h, i) => (
              <article key={h.title} className={`grid items-center gap-6 sm:grid-cols-2 ${i ? "" : "lg:pl-6"}`}>
                <Photo name={h.photo} alt={h.alt} sizes="(min-width: 1024px) 270px, (min-width: 640px) 45vw, 92vw"
                  className={`aspect-[4/3] h-auto w-full rounded-[20px] object-cover shadow-lift sm:aspect-[3/4] ${i ? "sm:order-2" : ""}`} />
                <div>
                  <h3 className="text-navy">{h.title}</h3>
                  <p className="mt-3 text-[16px]">{h.text}</p>
                  <Link href={h.href} className={`${moreLink} mt-2`}>{i ? "About windows" : "About gutters"} <Icon name="Arrow" /></Link>
                </div>
              </article>
            ))}
          </div>
        </div>
        <Link href="/services/" className="btn mt-14">View All Services <Icon name="Arrow" /></Link>
      </section>

      <section className="flow-root bg-foam">
        <Wave flip className="-mt-px fill-white" />
        <div className="pt-6 pb-20">
          <div className="wrap flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
            <h2 className="text-navy">Watch us work</h2>
            <a href={videosHref} className={moreLink}>More videos on Facebook <Icon name="Arrow" /></a>
          </div>
          <ul className="mx-auto mt-8 flex max-w-[1240px] snap-x snap-mandatory scroll-px-[max(20px,4vw)] gap-4 overflow-x-auto px-[max(20px,4vw)] pb-10 [scrollbar-width:none] lg:gap-5">
            {clips.map((c) => <li key={c.id} className="w-[68vw] max-w-[270px] flex-none snap-start lg:w-auto lg:flex-1"><Clip clip={c} /></li>)}
          </ul>
        </div>
      </section>

      <section className="overflow-x-clip bg-foam">
        <div className="wrap grid items-center gap-6 pb-14 lg:grid-cols-[1fr_1.7fr]">
          <div className="pt-4">
            <h2 className="text-navy">{site.location}</h2>
            <a href={mapsHref} className={`${moreLink} mt-4`}>Open in Google Maps <Icon name="Arrow" /></a>
          </div>
          <figure className="-mt-[12%] [perspective:1300px] lg:-mt-[6%]">
            {/* The map lies back like a table top, with the pin standing on it. */}
            <div className="relative mx-auto w-[92%] origin-bottom [transform:rotateX(38deg)_rotateZ(-3deg)] [transform-style:preserve-3d]">
              <Photo name="shrewsbury-map" alt="Map of Shrewsbury and the surrounding villages" sizes="(min-width: 1024px) 720px, 92vw"
                className="h-auto w-full rounded-[18px] shadow-[0_2px_0_#c9dfec,0_5px_0_#b7d2e2,0_9px_0_#a5c5d8,0_14px_0_#93b8ce,0_50px_50px_-12px_rgb(10_39_71/.5)]" />
              <span aria-hidden="true" className="absolute top-[54.5%] left-[40%] h-[3%] w-[7%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-deep/45" />
              <svg aria-hidden="true" viewBox="0 0 48 64" className="absolute bottom-[45.5%] left-[40%] w-[clamp(40px,9%,64px)] origin-bottom [transform:translateX(-50%)_rotateZ(3deg)_rotateX(-38deg)]">
                <path d="M24 63C10 42 2 34 2 23a22 22 0 0 1 44 0c0 11-8 19-22 40Z" fill="#0e6cab" />
                <path d="M24 63c14-21 22-29 22-40A22 22 0 0 0 24 1c9 4 13 12 13 22 0 13-5 22-13 40Z" fill="#103860" />
                <circle cx="24" cy="23" r="9" fill="#fff" />
              </svg>
            </div>
            <figcaption className="mt-9 text-center text-[14px] text-muted">Map data ©Google</figcaption>
          </figure>
        </div>
      </section>

      <Cta title={home.ctaTitle} />
    </>
  );
}
