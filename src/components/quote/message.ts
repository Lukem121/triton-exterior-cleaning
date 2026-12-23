import { services, site, type ServiceId } from "@/lib/site";

export type Quote = { picked: ServiceId[]; name: string; area: string; details: string };

/** Reads ?services=a,b and drops anything that isn't a real service. */
export function parseServices(search: string): ServiceId[] {
  const asked = (new URLSearchParams(search).get("services") ?? "").split(",");
  return services.filter((s) => asked.includes(s.id)).map((s) => s.id);
}

export function composeMessage({ picked, name, area, details }: Quote) {
  const lines = ["Hi Triton, I’d like a free quote please.", ""];
  if (picked.length) {
    lines.push("Services:", ...services.filter((s) => picked.includes(s.id)).map((s) => `- ${s.title}`), "");
  }
  lines.push(`Name: ${name.trim()}`, `Area: ${area.trim()}`);
  if (details.trim()) lines.push("", details.trim());
  return lines.join("\n");
}

/** "?&body=" is the one form both iOS and Android messaging apps accept. */
export const smsHref = (message: string) => `${site.smsHref}?&body=${encodeURIComponent(message)}`;

export const mailHref = (message: string, area: string) =>
  `mailto:${site.email}?subject=${encodeURIComponent(["Quote request", area.trim()].filter(Boolean).join(" - "))}` +
  `&body=${encodeURIComponent(message.replace(/\n/g, "\r\n"))}`;
