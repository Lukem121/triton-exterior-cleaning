import { Icon } from "@/components/icons";
import { reviews } from "@/lib/site";

function By({ name, date }: { name: string; date: string }) {
  return <figcaption className="mt-4 text-[16px]"><span className="font-display font-semibold text-navy">{name}</span> <span className="text-muted">{date}</span></figcaption>;
}

/** Facebook reviews: the fullest one leads, the rest sit beside it. */
export function Reviews() {
  const [lead, ...rest] = reviews.items;
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <h2 className="text-navy">{reviews.score}</h2>
        <a href={reviews.href} className="font-display inline-flex min-h-11 items-center gap-2 font-semibold text-blue underline decoration-2 underline-offset-4 hover:text-navy">
          <Icon name="Facebook" className="size-6" /> {reviews.count}
        </a>
      </div>
      <div className="mt-10 grid gap-x-16 gap-y-10 lg:grid-cols-[1.15fr_1fr]">
        <figure className="self-start rounded-[20px] bg-white p-7 shadow-lift sm:p-10">
          <blockquote className="text-[clamp(1.2rem,1rem+.9vw,1.6rem)] leading-[1.5] font-medium text-navy">“{lead.text}”</blockquote>
          <By {...lead} />
        </figure>
        <ul className="grid content-between gap-7">
          {rest.map((r) => (
            <li key={r.name}><figure><blockquote className="text-lg">“{r.text}”</blockquote><By {...r} /></figure></li>
          ))}
        </ul>
      </div>
    </div>
  );
}
