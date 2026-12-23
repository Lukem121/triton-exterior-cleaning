import { useSyncExternalStore } from "react";

/** What the visitor's own place looks like. Kept free of three.js, so the page can use it at once. */
export const WALLS = [
  { id: "brick", name: "Red brick" },
  { id: "render", name: "Cream render" },
  { id: "timber", name: "Black and white timber" },
] as const;
export const DRIVES = [
  { id: "block", name: "Block paving" },
  { id: "tarmac", name: "Tarmac" },
  { id: "concrete", name: "Concrete" },
] as const;
export const DOORS = [
  { id: "navy", name: "Navy", hex: "#143f6b" },
  { id: "red", name: "Red", hex: "#9c1c22" },
  { id: "green", name: "Dark green", hex: "#1c4a34" },
  { id: "sage", name: "Sage", hex: "#8aa68c" },
  { id: "black", name: "Black", hex: "#17191c" },
] as const;
export const TIMES = [
  { id: "day", name: "Day" },
  { id: "evening", name: "Evening" },
  { id: "night", name: "Night" },
] as const;

export type Look = {
  walls: (typeof WALLS)[number]["id"];
  drive: (typeof DRIVES)[number]["id"];
  door: (typeof DOORS)[number]["id"];
  time: (typeof TIMES)[number]["id"];
  /** Christmas decorations, only ever offered in season. */
  snow: boolean;
};
export const DEFAULT_LOOK: Look = { walls: "brick", drive: "block", door: "navy", time: "day", snow: true };
export const doorHex = (id: Look["door"]) => DOORS.find((d) => d.id === id)!.hex;

const KEY = "triton-look";
let current: Look | undefined;
const listeners = new Set<() => void>();

function read(): Look {
  if (current) return current;
  const look = { ...DEFAULT_LOOK };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, unknown>;
    // Take only values that still exist
    for (const [key, options] of [["walls", WALLS], ["drive", DRIVES], ["door", DOORS], ["time", TIMES]] as const) {
      const found = options.find((o) => o.id === saved?.[key]);
      if (found) Object.assign(look, { [key]: found.id });
    }
    if (typeof saved?.snow === "boolean") look.snow = saved.snow;
  } catch { /* private browsing, or someone else's data: start from the standard house */ }
  return (current = look);
}

export const getLook = read;
export function saveLook(change: Partial<Look>) {
  current = { ...read(), ...change };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* it still works for this visit */ }
  listeners.forEach((f) => f());
}
export function onLook(f: () => void) {
  listeners.add(f);
  return () => { listeners.delete(f); };
}
/** The saved look; the standard one while the page is being hydrated. */
export const useLook = () => useSyncExternalStore(onLook, read, () => DEFAULT_LOOK);

/** 1 December to 6 January by the visitor's own clock. ?festive=1 or 0 overrides it. */
export function inSeason(now = new Date()) {
  const asked = new URLSearchParams(location.search).get("festive");
  if (asked === "1" || asked === "0") return asked === "1";
  return now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6);
}
const never = () => () => {};
export const useSeason = () => useSyncExternalStore(never, inSeason, () => false);
