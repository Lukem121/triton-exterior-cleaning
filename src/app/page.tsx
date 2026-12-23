import { Cta } from "@/components/cta";
import { Tilt } from "@/components/home/tilt";
import { HouseExperience } from "@/components/house/house-experience";
import { Icon } from "@/components/icons";
import { CoverageMap } from "@/components/map/coverage-map";
import { Photo } from "@/components/photo";
import { HouseStory } from "@/components/story/house-story";
import { StraightAnswers } from "@/components/trust/straight-answers";
import { WashGame } from "@/components/wash/wash-game";
import { Wave } from "@/components/wave";
import { Clip } from "@/components/work/clip";
import { Reviews } from "@/components/work/reviews";
import { clips, copy, videosHref } from "@/lib/site";

const { home } = copy;
// The first sentence opens the page; the rest follows the house.
const cut = home.intro.indexOf(". ") + 1;
const [line, lead] = [home.intro.slice(0, cut), home.intro.slice(cut + 1)];
const moreLink = "font-display inline-flex min-h-11 items-center gap-2 font-semibold text-blue underline decoration-2 underline-offset-4 hover:text-navy";

export default function Home() {
  return (
    <>
      <section className="relative overflow-x-clip bg-blue text-white">
        <HouseExperience title={home.title} line={line} />
        <Wave className="relative top-px fill-navy" />
      </section>

      <section className="flow-root bg-navy text-white">
        <div className="wrap pt-8 pb-20"><WashGame /></div>
        <Wave className="-mb-0.5 fill-foam" />
      </section>

      <section className="bg-foam">
        <div className="wrap pt-14 pb-24"><Reviews /></div>
      </section>

      <section className="wrap grid items-center gap-10 pt-[clamp(64px,9vw,120px)] lg:grid-cols-[1fr_1.15fr] lg:gap-16">
        <p className="text-[clamp(1.2rem,1rem+.8vw,1.6rem)] leading-normal font-medium text-navy">{lead}</p>
        <Tilt>
          <Photo name="van" alt="The Triton Exterior Cleaning van" sizes="(min-width: 1024px) 620px, 92vw" className="h-auto w-full rounded-[20px] shadow-lift" />
        </Tilt>
      </section>

      <StraightAnswers />

      <HouseStory />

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

      <CoverageMap />

      <Cta title={home.ctaTitle} />
    </>
  );
}
