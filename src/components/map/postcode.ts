import { districts, outwardCodes, towns, type Town } from "@/lib/shropshire";

export type Spot = { at: [number, number]; stop: number };
export type Answer =
  /** `part`: some of the district is over the county border. */
  | { kind: "yes"; name: string; code: string; miles: number; part: boolean; town?: Town; spot: Spot }
  | { kind: "edge" | "outside" | "unknown"; code: string }
  | { kind: "invalid" };

let codes: Set<string> | undefined;
/** Every outward code in use. Northern Ireland and the islands are not in the open data, so they are added as ranges. */
function known() {
  if (codes) return codes;
  codes = new Set();
  for (const area of `${outwardCodes};BT:1-17,18-82,92-94;GY:1-10;JE:1-4;IM:1-9`.split(";")) {
    const [letters, list] = area.split(":");
    for (const item of list.split(",")) {
      const range = item.match(/^(\d+)-(\d+)$/);
      if (range) for (let n = +range[1]; n <= +range[2]; n++) codes.add(letters + n);
      else codes.add(letters + item);
    }
  }
  return codes;
}

const OUTWARD = /^[A-Z]{1,2}\d[A-Z\d]?$/;
/** Letters typed for digits: "SYI" for SY1, "TF1O" for TF10. */
const digits = (code: string) => code.replace(/^([A-Z]{1,2})([\dOI]{1,2})$/, (_, a: string, d: string) => a + d.replaceAll("O", "0").replaceAll("I", "1"));

/** The outward code from a full or part postcode, in any case, with or without spaces. null if it is not a postcode. */
export function outwardCode(input: string): string | null {
  const words = input.toUpperCase().replace(/[^A-Z\d\s]/g, "").trim().split(/\s+/);
  const text = words.join("");
  const real = (code: string) => (known().has(code) ? code : known().has(digits(code)) ? digits(code) : null);
  const full = text.match(/^([A-Z]{1,2}[\dOI][A-Z\d]?)([\dO][A-Z]{2})$/);
  if (full) {
    // "SY1 O" style slips can read two ways: prefer the one that exists
    const code = real(full[1]);
    if (code) return code;
    if (OUTWARD.test(full[1])) return full[1];
  }
  // Part way through the second half: "SY3 8", "SY3 8B"
  if (words.length === 2 && /^\d[A-Z]?$/.test(words[1]) && real(words[0])) return real(words[0]);
  return real(text) ?? (OUTWARD.test(text) ? text : null);
}

const plain = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
export const findTown = (input: string) => towns.find((t) => plain(t.name) === plain(input));

export const townAnswer = (town: Town): Answer => ({ kind: "yes", name: town.name, code: town.code, miles: town.miles, part: false, town, spot: town });

/** Answers "do you cover me?" from the built-in list. Nothing is sent anywhere. */
export function checkArea(input: string): Answer {
  const town = findTown(input);
  if (town) return townAnswer(town);
  const code = outwardCode(input);
  if (!code) return { kind: "invalid" };
  if (!known().has(code)) return { kind: "unknown", code };
  const d = Object.hasOwn(districts, code) ? districts[code] : undefined;
  if (!d) return { kind: "outside", code };
  // Mostly in the county counts as a yes. Less than half is a question for Matt.
  return d.share >= 50 ? { kind: "yes", name: code, code, miles: d.miles, part: d.share < 97, spot: d } : { kind: "edge", code };
}

/** The answer in words: a headline and, where it helps, one more line. */
export function wording(a: Answer): { title: string; text: string } {
  if (a.kind === "invalid") return { title: "That doesn’t look like a postcode.", text: "Try the first part, such as SY3 or TF10." };
  if (a.kind === "unknown") return { title: `We can’t find ${a.code}.`, text: "Please check the postcode, or call or text Matt and ask." };
  if (a.kind === "yes") return {
    title: `Yes, ${a.name} is in our area.`,
    text: [
      a.miles <= 2 ? "We’re based in Shrewsbury." : `It’s about ${a.miles} miles from Shrewsbury, where we’re based.`,
      a.part ? `Part of ${a.code} is over the county border. If that’s you, please ask Matt.` : "",
    ].filter(Boolean).join(" "),
  };
  return { title: `${a.code} is ${a.kind === "edge" ? "on the edge of" : "outside"} Shropshire.`, text: "Call or text Matt and ask." };
}
