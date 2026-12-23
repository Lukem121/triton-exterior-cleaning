import Link from "next/link";
import { Icon } from "@/components/icons";
import { quoteHref, type Service } from "@/lib/site";

export function ServiceCopy({ service, dark = false, className = "" }: { service: Service; dark?: boolean; className?: string }) {
  return (
    <div className={className}>
      <h3 className={`!text-[clamp(1.6rem,1.2rem+1.6vw,2.4rem)] !leading-[1.12] ${dark ? "text-white" : "text-navy"}`}>{service.title}</h3>
      <p className={`mt-4 max-w-[54ch] ${dark ? "text-white/90" : "text-muted"}`}>{service.text}</p>
      <Link href={quoteHref([service.id])} className={`btn mt-7 ${dark ? "btn-light" : ""}`}>
        Get a Quote<span className="sr-only"> for {service.title}</span> <Icon name="Arrow" />
      </Link>
    </div>
  );
}
