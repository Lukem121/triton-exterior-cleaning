import type { ReactNode } from "react";
import type { Answers, QuestionId } from "./questions";
import css from "./quote.module.css";

/* Small flat drawings for the quick questions. All share a 120 x 84 view and the van's blues. */
const C = { navy: "#103860", blue: "#0e6cab", triton: "#3890c0", sky: "#d9edf8", brick: "#c9795a", brickDark: "#a85f45", stone: "#ded8ca", joint: "#c4bba8", grass: "#8fbf7f", leaf: "#5f9a5b", wood: "#b98a5e", white: "#fff", glass: "#9fd3ef", faded: "#c3d6e3", fadedRoof: "#a9c1d2" };

const Frame = ({ children, bg = C.sky }: { children: ReactNode; bg?: string }) => (
  <svg viewBox="0 0 120 84" aria-hidden="true" className="block h-auto w-full"><rect width="120" height="84" fill={bg} />{children}</svg>
);

function Slabs({ x, y, w, h, s = 12 }: { x: number; y: number; w: number; h: number; s?: number }) {
  let d = "";
  for (let r = 1; r * s < h; r++) d += `M${x} ${y + r * s}h${w}`;
  for (let r = 0; r * s < h; r++) for (let c = r % 2 ? 0.5 : 1; c * s * 1.5 < w; c++) d += `M${x + c * s * 1.5} ${y + r * s}v${Math.min(s, h - r * s)}`;
  return <><rect x={x} y={y} width={w} height={h} rx="2" fill={C.stone} /><path d={d} stroke={C.joint} strokeWidth="1.2" fill="none" /></>;
}

const carColours = [C.blue, "#c8553d", C.navy, "#f2f5f7"];
function Car({ x, y, i }: { x: number; y: number; i: number }) {
  const body = carColours[i % 4];
  return (
    <g transform={`translate(${x} ${y})`}><g className={css.car} style={{ animationDelay: `${i * 70}ms` }}>
      <path d="M1.5 9v7M20.5 9v7M1.5 30v7M20.5 30v7" stroke="#1b2836" strokeWidth="3" strokeLinecap="round" />
      <rect x="1" y="1" width="20" height="43" rx="6" fill={body} stroke="rgb(10 39 71 / .3)" />
      <path d="M4 15q7-4 14 0l-1.5 5h-11ZM5.5 36h11l1.5 4q-7 2.5-14 0Z" fill="#26445f" />
      <rect x="5" y="21" width="12" height="14" rx="2" fill="rgb(255 255 255 / .22)" />
      <path d="M4 3.500h3.500M14.5 3.500h3.5" stroke="#ffe9a8" strokeWidth="2" strokeLinecap="round" />
    </g></g>
  );
}

function Drive({ cars }: { cars: number }) {
  const w = cars * 25 + 5, x = 60 - w / 2;
  let pavers = "";
  for (let r = 0; r < 9; r++) pavers += `M${x} ${17 + r * 7}h${w}`;
  for (let r = 0; r < 9; r++) for (let c = r % 2 ? 6 : 12; c < w; c += 12) pavers += `M${x + c} ${17 + r * 7}v7`;
  return (
    <Frame bg={C.grass}>
      <rect width="120" height="14" fill={C.brick} /><path d="M0 14h120" stroke={C.brickDark} strokeWidth="2.5" />
      <rect x={x} y="15" width={w} height="60" fill="#d9a48c" /><path d={pavers} stroke="#b9806a" strokeWidth=".8" fill="none" />
      <rect y="75" width="120" height="9" fill="#a9b3bb" />
      {Array.from({ length: cars }, (_, i) => <Car key={i} i={i} x={x + 4 + i * 25} y={24} />)}
    </Frame>
  );
}

const Chair = ({ x, y }: { x: number; y: number }) => <rect x={x} y={y} width="8" height="8" rx="2.5" fill={C.navy} />;
const Pot = ({ x, y }: { x: number; y: number }) => <><circle cx={x} cy={y} r="5.5" fill={C.brickDark} /><circle cx={x} cy={y} r="4" fill={C.leaf} /></>;
function TableSix({ x, y }: { x: number; y: number }) {
  return <g transform={`translate(${x} ${y})`}>{[4, 15, 26].map((c) => <g key={c}><Chair x={c} y={-7} /><Chair x={c} y={17} /></g>)}<rect width="38" height="18" rx="3" fill={C.wood} /><path d="M2 6h34M2 12h34" stroke="#a1734a" /></g>;
}
function Patio({ size }: { size: string }) {
  const [w, h] = size === "small" ? [48, 40] : size === "medium" ? [74, 52] : [112, 70];
  const x = 60 - w / 2;
  return (
    <Frame bg={C.grass}>
      <rect width="120" height="10" fill={C.brick} /><path d="M0 10h120" stroke={C.brickDark} strokeWidth="2.5" />
      <Slabs x={x} y={11} w={w} h={h} />
      {size === "small" && <><Chair x={40} y={27} /><Chair x={72} y={27} /><circle cx="60" cy="31" r="10" fill={C.wood} /></>}
      {size === "medium" && <TableSix x={41} y={28} />}
      {size === "large" && <><TableSix x={12} y={26} /><path d="M66 22h38v38h-12v-26h-26Z" fill={C.blue} stroke={C.navy} strokeLinejoin="round" strokeWidth="2" /><rect x="70" y="42" width="15" height="13" rx="2" fill={C.wood} /><Pot x={13} y={71} /><Pot x={106} y={71} /></>}
    </Frame>
  );
}
const Path = () => (
  <Frame bg={C.grass}><path d="M46 88C40 62 84 54 74 32 70 22 60 18 60-4" fill="none" stroke={C.joint} strokeWidth="27" /><path d="M46 88C40 62 84 54 74 32 70 22 60 18 60-4" fill="none" stroke={C.stone} strokeWidth="24" strokeDasharray="11 1.5" /><Pot x={24} y={26} /><Pot x={98} y={62} /><Pot x={102} y={16} /></Frame>
);

function Pane({ x, y, w = 9, h = 10 }: { x: number; y: number; w?: number; h?: number }) {
  return <><rect x={x} y={y} width={w} height={h} rx="1" fill={C.glass} stroke={C.white} strokeWidth="1.6" /><path d={`M${x + 1.5} ${y + h * .6}l${w * .5}-${h * .45}`} stroke="#fff" strokeWidth="1" opacity=".8" /></>;
}

function Bay({ x, w, floors, ours }: { x: number; w: number; floors: number; ours: boolean }) {
  const top = 77 - floors * 16 - 3;
  return (
    <g opacity={ours ? 1 : .55}>
      <rect x={x} y={top} width={w} height={77 - top} fill={ours ? C.brick : C.faded} />
      {Array.from({ length: floors }, (_, f) => f).map((f) => (
        <g key={f}><Pane x={x + 5} y={77 - f * 16 - 14} />{f ? <Pane x={x + w - 14} y={77 - f * 16 - 14} /> : <rect x={x + w - 14} y="63" width="9" height="14" rx="1" fill={ours ? C.navy : C.fadedRoof} />}</g>
      ))}
    </g>
  );
}
const floorsIn: Record<string, number> = { bungalow: 1, two: 2, three: 3 };
function House({ storeys, type }: { storeys: string; type: string }) {
  const floors = floorsIn[storeys] ?? 2, top = 74 - floors * 16, w = floors === 1 ? 44 : 38;
  const roof = (l: number, r: number, il: number, ir: number, fill: string) => <path d={`M${l - 3} ${top + 1}L${l + il} ${top - 13}H${r - ir}L${r + 3} ${top + 1}Z`} fill={fill} />;
  const x = type === "semi" ? 60 - w : 60 - w / 2;
  return (
    <Frame>
      <circle cx="104" cy="14" r="7" fill="#ffe08a" /><rect y="77" width="120" height="7" fill={C.grass} />
      {type === "terraced" && <><Bay x={x - w} w={w} floors={floors} ours={false} /><Bay x={x + w} w={w} floors={floors} ours={false} /><rect x={x - 60} y={top - 13} width="180" height="14" fill={C.fadedRoof} /><rect x={x} y={top - 13} width={w} height="14" fill={C.navy} /></>}
      {type === "semi" && <><Bay x={x + w} w={w} floors={floors} ours={false} />{roof(x, x + w * 2, 11, 11, C.fadedRoof)}<path d={`M${x - 3} ${top + 1}L${x + 11} ${top - 13}H60V${top + 1}Z`} fill={C.navy} /></>}
      {type === "detached" && <>{roof(x, x + w, 9, 9, C.navy)}<circle cx={x - 15} cy="67" r="8" fill={C.leaf} /><circle cx={x + w + 16} cy="69" r="6.5" fill={C.leaf} /><path d={`M${x - 15} 70v8M${x + w + 16} 72v6`} stroke={C.wood} strokeWidth="2" /></>}
      <Bay x={x} w={w} floors={floors} ours />
      <path d={`M${x - (type === "terraced" ? 0 : 3)} ${top + 2}h${w + (type === "terraced" ? 0 : type === "semi" ? 3 : 6)}`} stroke={C.white} strokeWidth="3.5" /><path d={`M${x + 1.5} ${top + 3}V77`} stroke={C.white} strokeWidth="2" />
    </Frame>
  );
}

function Windows({ many }: { many: string }) {
  const [cols, rows] = ({ "1 to 5": [2, 2], "6 to 10": [4, 2], "11 to 15": [6, 2], "16+": [8, 2] } as Record<string, number[]>)[many];
  const w = cols * 13 + 5, h = rows * 22 + 4, x = 60 - w / 2, y = 78 - h;
  return (
    <Frame>
      <rect y="78" width="120" height="6" fill={C.grass} />
      <rect x={x} y={y} width={w} height={h} fill={C.brick} /><path d={`M${x - 4} ${y}l7-11h${w - 6}l7 11Z`} fill={C.navy} />
      {Array.from({ length: cols * rows }, (_, i) => <Pane key={i} x={x + 4.5 + (i % cols) * 13} y={y + 6 + Math.floor(i / cols) * 22} w={9} h={12} />)}
    </Frame>
  );
}
const Conservatory = ({ yes }: { yes: boolean }) => (
  <Frame>
    <rect y="77" width="120" height="7" fill={C.grass} /><rect x={yes ? 10 : 34} y="28" width="52" height="49" fill={C.brick} /><path d={yes ? "M5 29 16 12h40l11 17Z" : "M29 29 40 12h40l11 17Z"} fill={C.navy} />
    {[0, 1].map((i) => <g key={i}><Pane x={(yes ? 17 : 41) + i * 24} y={35} w={13} /><Pane x={(yes ? 17 : 41) + i * 24} y={57} w={13} h={13} /></g>)}
    {yes && <><path d="M62 50h36l12 9v18H62Z" fill="#e9f8ff" /><path d="M62 50h36l12 9H62Z" fill={C.glass} /><path d="M62 50h36l12 9v18H62ZM62 59h48M74 50v27M86 50v27M98 50v27" fill="none" stroke={C.white} strokeWidth="2.2" strokeLinejoin="round" /></>}
  </Frame>
);

function Surface({ kind }: { kind: string }) {
  if (kind === "decking") return (
    <Frame bg={C.grass}><path d="M22 22h76l20 62H2Z" fill={C.wood} /><path d="M33 22 18 84M44 22l-9 62M55 22l-3 62M66 22l3 62M77 22l9 62M88 22l14 62" stroke="#8f6540" strokeWidth="1.6" /><path d="M22 22h76" stroke="#8f6540" strokeWidth="3" /><path d="M14 4v20M38 4v20M62 4v20M86 4v20M108 4v20M8 5h106" stroke={C.white} strokeWidth="3.5" /></Frame>
  );
  const boards = kind === "cladding";
  return (
    <Frame><rect y="77" width="120" height="7" fill={C.grass} /><rect x="16" y="22" width="88" height="55" fill={boards ? "#8fb6cc" : "#fbf3e2"} />
      {boards ? <path d="M16 29h88M16 36h88M16 43h88M16 50h88M16 57h88M16 64h88M16 71h88" stroke="#5f8ca6" strokeWidth="1.5" /> : <path d="M22 30h3M50 26h2M92 32h3M54 60h3M22 66h3M95 58h2M50 42h2M94 70h3M34 72h2" stroke="#dccfb2" strokeWidth="2" strokeLinecap="round" />}
      <path d="M9 23 24 5h72l15 18Z" fill={C.navy} /><Pane x={26} y={33} w={18} h={16} /><Pane x={76} y={33} w={18} h={16} /><rect x="53" y="50" width="14" height="27" rx="1" fill={C.blue} stroke="#fff" strokeWidth="1.6" /></Frame>
  );
}

const When = ({ soon }: { soon: boolean }) => soon ? (
  <Frame><rect x="34" y="16" width="52" height="54" rx="6" fill="#fff" /><path d="M34 32v-10q0-6 6-6h40q6 0 6 6v10Z" fill={C.blue} /><path d="M47 11v10M73 11v10" stroke={C.navy} strokeWidth="4" strokeLinecap="round" />
    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={41 + (i % 4) * 10.5} y={39 + Math.floor(i / 4) * 13} width="7" height="7" rx="2" fill={i === 1 ? C.blue : C.sky} />)}<circle cx="55" cy="42.5" r="8" fill="none" stroke="#c8553d" strokeWidth="2.5" /></Frame>
) : (
  <Frame><rect y="68" width="120" height="16" fill={C.wood} /><path d="M78 36h7a10 10 0 0 1 0 21h-7" fill="none" stroke={C.white} strokeWidth="6" /><path d="M36 28h43v31q0 11-11 11H47q-11 0-11-11Z" fill="#fff" /><path d="M36 28h43v5q-21 5-43 0Z" fill="#a8703f" /><path d="M36 50q11-6 21 0t22 0v6q-11 5-22 0t-21 0Z" fill={C.triton} /><path className={css.steam} d="M48 22q-4-5 0-9M58 22q4-5 0-11M68 22q-4-5 0-9" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" /></Frame>
);

/** The picture for one answer. The house drawings follow the height already chosen. */
export function Drawing({ q, id, answers }: { q: QuestionId; id: string; answers: Answers }) {
  switch (q) {
    case "wash": return id === "driveway" ? <Drive cars={1} /> : id === "patio" ? <Patio size="medium" /> : <Path />;
    case "cars": return <Drive cars={parseInt(id)} />;
    case "patio": return <Patio size={id} />;
    case "soft": return <Surface kind={id} />;
    case "storeys": return <House storeys={id} type="detached" />;
    case "house": return <House storeys={answers.storeys?.[0] ?? "two"} type={id} />;
    case "windows": return <Windows many={id} />;
    case "conservatory": return <Conservatory yes={id === "yes"} />;
    case "when": return <When soon={id === "soon"} />;
  }
}
