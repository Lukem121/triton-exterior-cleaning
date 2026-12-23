import type { ServiceId } from "@/lib/site";

export type QuestionId = "wash" | "cars" | "patio" | "soft" | "storeys" | "house" | "windows" | "conservatory" | "when";
/** Ticked option ids. Single-choice questions hold one. */
export type Answers = Partial<Record<QuestionId, string[]>>;

export type Option = { id: string; label: string; hint?: string };
export type Question = { id: QuestionId; ask: string; about: string; many?: boolean; options: Option[] };

export const UNSURE = "unsure";
export const unsure: Option = { id: UNSURE, label: "Not sure" };

const all: Record<QuestionId, Question> = {
  wash: { id: "wash", about: "Pressure washing", ask: "Which areas?", many: true, options: [
    { id: "driveway", label: "Driveway" }, { id: "patio", label: "Patio" }, { id: "path", label: "Path" }] },
  cars: { id: "cars", about: "Driveway", ask: "Room for how many cars?", options: [
    { id: "1", label: "1" }, { id: "2", label: "2" }, { id: "3", label: "3" }, { id: "4+", label: "4+" }] },
  patio: { id: "patio", about: "Patio", ask: "What would fit on the patio?", options: [
    { id: "small", label: "A table for two" }, { id: "medium", label: "A table for six" }, { id: "large", label: "A table, sofas and more" }] },
  soft: { id: "soft", about: "Soft washing", ask: "What needs a gentle clean?", many: true, options: [
    { id: "render", label: "Render" }, { id: "cladding", label: "Cladding" }, { id: "decking", label: "Decking" }] },
  storeys: { id: "storeys", about: "Your house", ask: "How tall is it?", options: [
    { id: "bungalow", label: "Bungalow" }, { id: "two", label: "Two storeys" }, { id: "three", label: "Three storeys" }] },
  house: { id: "house", about: "Your house", ask: "Is it joined to next door?", options: [
    { id: "terraced", label: "Terraced", hint: "Both sides" }, { id: "semi", label: "Semi", hint: "One side" }, { id: "detached", label: "Detached", hint: "Stands alone" }] },
  windows: { id: "windows", about: "Windows", ask: "Roughly how many windows?", options: [
    { id: "1 to 5", label: "1 to 5" }, { id: "6 to 10", label: "6 to 10" }, { id: "11 to 15", label: "11 to 15" }, { id: "16+", label: "16 or more" }] },
  conservatory: { id: "conservatory", about: "Windows", ask: "A conservatory to clean too?", options: [
    { id: "yes", label: "Yes" }, { id: "no", label: "No" }] },
  when: { id: "when", about: "Timing", ask: "When would suit you?", options: [
    { id: "soon", label: "Soon" }, { id: "no-rush", label: "No rush" }] },
};

/** The questions worth asking for these services, in order. Shared ones (house, patio) are asked once. */
export function questionsFor(picked: ServiceId[], a: Answers): Question[] {
  const has = (id: ServiceId) => picked.includes(id);
  const ids: QuestionId[] = [];
  if (has("pressure-washing")) {
    ids.push("wash");
    if (a.wash?.includes("driveway")) ids.push("cars");
  }
  if (has("patio-repointing") || (has("pressure-washing") && a.wash?.includes("patio"))) ids.push("patio");
  if (has("soft-washing")) ids.push("soft");
  if (has("gutter-clearance") || has("fascia-soffit-gutter")) ids.push("storeys", "house");
  if (has("windows-conservatories")) ids.push("windows", "conservatory");
  if (picked.length) ids.push("when");
  return ids.map((id) => all[id]);
}

/** Taps an option on or off. "Not sure" never sits alongside a real answer. */
export function answer(q: Question, now: string[] = [], id: string): string[] {
  if (!q.many) return [id];
  if (now.includes(id)) return now.filter((x) => x !== id);
  return id === UNSURE ? [UNSURE] : [...now.filter((x) => x !== UNSURE), id];
}

/** A given answer in a few words, for the recap. Empty when it was skipped. */
export function recap(q: Question, a: Answers): string {
  const said = [...q.options, unsure].filter((o) => a[q.id]?.includes(o.id)).map((o) => o.label);
  if (!said.length) return "";
  if (said[0] !== unsure.label) {
    if (q.id === "cars") return `Room for ${said[0]} ${said[0] === "1" ? "car" : "cars"}`;
    if (q.id === "storeys" || q.id === "house") return said[0];
    if (q.many) return said.map((x, i) => (i ? x.toLowerCase() : x)).join(", ");
    if (q.id === "conservatory") return said[0] === "Yes" ? "Conservatory too" : "No conservatory";
  }
  return `${q.id === "conservatory" ? "Conservatory" : q.about}: ${said.join(", ").toLowerCase()}`;
}
