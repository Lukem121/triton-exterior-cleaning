type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;

/** Colours behind the scene: top, middle, bottom of the screen, by screens scrolled. */
const SKY = ([
  [-1, "#dfeaf6", "#f1e6ea", "#ffe6d3"],
  [-0.1, "#cfe2f4", "#e9e6ee", "#ffdcc2"],
  [0.4, "#a9d6f3", "#cde8f8", "#f3f1ec"],
  [1, "#74bfec", "#a5d8f5", "#dcf0fb"],
  [1.7, "#69b7e8", "#9fd3f1", "#d8edf9"],
  [2.4, "#7db7e2", "#b9d6e6", "#f3e6cd"],
  [2.85, "#7f9fd0", "#e0b9ad", "#fbc58c"],
  [3.2, "#4a5a9c", "#a5698f", "#f08f62"],
  [3.45, "#22346e", "#564a86", "#a85c78"],
  [3.75, "#0d1d42", "#1f2f63", "#4a3f73"],
] as [number, string, string, string][]).map(([s, ...c]) => [s, c.map(rgb)] as const);

const css = (c: RGB) => `rgb(${c.map(Math.round).join(" ")})`;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

export function skyAt(s: number) {
  const i = Math.max(1, SKY.findIndex(([at]) => at >= s)), n = s > SKY[SKY.length - 1][0] ? SKY.length - 1 : i, [a, from] = SKY[n - 1], [b, to] = SKY[n], t = clamp((s - a) / (b - a));
  const [top, mid, low] = from.map((c, k) => css(c.map((v, j) => v + (to[k][j] - v) * t) as RGB));
  // The sun comes up on the left, goes over the roof and sets on the right
  const x = clamp((s + 0.55) / 3.95), up = Math.sin(Math.PI * x), warm = 1 - clamp(up * 1.15 - 0.1);
  return {
    top, mid, low,
    sunX: 4 + x * 92, sunY: 62 - up * 48,
    sun: css([255, 246 - 70 * warm, 214 - 120 * warm]),
    sunOn: clamp((s + 0.75) * 4) * clamp((3.4 - s) * 6),
    stars: clamp((s - 3.3) * 3),
  };
}
