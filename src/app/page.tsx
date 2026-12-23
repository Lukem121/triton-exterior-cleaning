import { Cta } from "@/components/cta";
import { copy } from "@/lib/site";
export default function Page() { return <><h1 className="wrap band">{copy.home.title}</h1><Cta title={copy.home.ctaTitle} /></>; }
