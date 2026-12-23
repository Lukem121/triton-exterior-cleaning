import { services, site, type ServiceId } from "@/lib/site";
import { questionsFor, UNSURE, type Answers, type QuestionId } from "./questions";

export type Quote = { picked: ServiceId[]; answers: Answers; name: string; area: string; details: string };
export type Draft = Quote & { /** The link this was started from. */ search: string };

/** Reads ?services=a,b and drops anything that isn't a real service. */
export function parseServices(search: string): ServiceId[] {
  const asked = (new URLSearchParams(search).get("services") ?? "").split(",");
  return services.filter((s) => asked.includes(s.id)).map((s) => s.id);
}

/** Reads ?area=SY3 as one short line of text. */
export const parseArea = (search: string) =>
  (new URLSearchParams(search).get("area") ?? "").replace(/\s+/g, " ").trim().slice(0, 60);

const text = (v: unknown) => (typeof v === "string" ? v : "");

/** Where the form starts: what was saved before a reload, unless the visitor has followed a newer link. */
export function startingDraft(search: string, saved: string): Draft {
  let old: Partial<Draft> = {};
  try { old = (JSON.parse(saved || "{}") as Partial<Draft>) ?? {}; } catch { /* start fresh */ }
  const reloaded = old.search === search;
  const asked = parseServices(search), area = parseArea(search);
  const kept = services.filter((s) => Array.isArray(old.picked) && old.picked.includes(s.id)).map((s) => s.id);
  const answers: Answers = {};
  for (const [id, v] of Object.entries(old.answers ?? {})) if (Array.isArray(v)) answers[id as QuestionId] = v.filter((x) => typeof x === "string");
  return {
    search, answers, name: text(old.name), details: text(old.details),
    picked: reloaded || !asked.length ? kept : asked,
    area: reloaded || !area ? text(old.area) : area,
  };
}

const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

const patioFits: Record<string, string> = {
  small: "fits a table for two", medium: "fits a table for six", large: "fits a table, sofas and more", [UNSURE]: "not sure of the size",
};
const tall: Record<string, string> = { bungalow: "bungalow", two: "two storeys", three: "three storeys" };
const joined: Record<string, string> = { terraced: "terraced", semi: "semi-detached", detached: "detached" };
const timing: Record<string, string> = { soon: "soon, please", "no-rush": "no rush", [UNSURE]: "not sure yet" };

export function composeMessage({ picked, answers, name, area, details }: Quote, photos = 0) {
  // Only answers to questions that still apply make it into the message.
  const live = new Set(questionsFor(picked, answers).map((q) => q.id));
  const all = (id: QuestionId) => (live.has(id) ? answers[id] ?? [] : []);
  const one = (id: QuestionId): string | undefined => all(id)[0];
  const patio = patioFits[one("patio") ?? ""];
  const washesPatio = all("wash").includes("patio");

  const about: Partial<Record<ServiceId, () => string | undefined>> = {
    "pressure-washing": () => {
      if (one("wash") === UNSURE) return "not sure which areas yet";
      const cars = one("cars");
      const size: Record<string, string | undefined> = {
        driveway: cars && (cars === UNSURE ? "not sure of the size" : `room for ${cars} ${cars === "1" ? "car" : "cars"}`),
        patio,
      };
      return and(["driveway", "patio", "path"].filter((x) => all("wash").includes(x)).map((x) => (size[x] ? `${x} (${size[x]})` : x)));
    },
    "patio-repointing": () => (patio && washesPatio ? "same patio" : patio),
    "soft-washing": () => (one("soft") === UNSURE ? "not sure what it needs" : and(["render", "cladding", "decking"].filter((x) => all("soft").includes(x)))),
    "windows-conservatories": () => {
      const n = one("windows"), c = one("conservatory");
      return [
        n && (n === UNSURE ? "not sure how many windows" : `${n === "16+" ? "16 or more" : n} windows`),
        c && { yes: "and a conservatory", no: "no conservatory", [UNSURE]: "maybe a conservatory" }[c],
      ].filter(Boolean).join(", ").replace(/, and/, " and").replace(/^and /, "");
    },
  };

  const lines = ["Hi Triton, I’d like a free quote please.", ""];
  for (const s of services) {
    if (!picked.includes(s.id)) continue;
    const more = about[s.id]?.();
    lines.push(`- ${s.title}${more ? `: ${more}` : ""}`);
  }
  if (picked.length) lines.push("");
  const house = [joined[one("house") ?? ""], tall[one("storeys") ?? ""]].filter(Boolean).join(one("storeys") === "bungalow" ? " " : ", ");
  if (house) lines.push(`House: ${house}`);
  const when = timing[one("when") ?? ""];
  if (when) lines.push(`When: ${when}`);
  lines.push(`Name: ${name.trim()}`, `Area: ${area.trim()}`);
  if (details.trim()) lines.push("", details.trim());
  if (photos) lines.push("", `I’m sending ${photos === 1 ? "a photo" : `${photos} photos`} with this.`);
  return lines.join("\n");
}

/** The line a change has just written, for the summary bar on phones. */
export function newestLine(before: string, after: string) {
  const old = new Set(before.split("\n"));
  return after.split("\n").find((l) => l && !old.has(l))?.replace(/^- /, "") ?? "";
}

/** "?&body=" is the one form both iOS and Android messaging apps accept. */
export const smsHref = (message: string) => `${site.smsHref}?&body=${encodeURIComponent(message)}`;

export const mailHref = (message: string, area: string) =>
  `mailto:${site.email}?subject=${encodeURIComponent(["Quote request", area.trim()].filter(Boolean).join(" - "))}` +
  `&body=${encodeURIComponent(message.replace(/\n/g, "\r\n"))}`;
