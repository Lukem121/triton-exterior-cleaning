// Made by scripts/shropshire.mjs from open data. Do not edit by hand.
// Contains OS data © Crown copyright and database right 2026. Contains Royal Mail data © Royal Mail copyright and database right 2026.
// Source: Office for National Statistics licensed under the Open Government Licence v3.0.

/** `at`: position on the model, in thousandths. `stop`: the road junction the van drives to. `miles`: straight line from Shrewsbury. */
export type Town = { name: string; code: string; rank: number; miles: number; at: [number, number]; stop: number };
/** `share`: percentage of the district's postcodes that are in Shropshire or Telford and Wrekin. */
export type District = { share: number; miles: number; at: [number, number]; stop: number };

export const towns: Town[] = [
  { name: "Shrewsbury", code: "SY1", rank: 1, miles: 0, at: [-185, -798], stop: 0 },
  { name: "Telford", code: "TF3", rank: 1, miles: 13, at: [1876, -423], stop: 91 },
  { name: "Oswestry", code: "SY11", rank: 1, miles: 16, at: [-2197, -2526], stop: 136 },
  { name: "Bridgnorth", code: "WV16", rank: 1, miles: 18, at: [2062, 1131], stop: 185 },
  { name: "Ludlow", code: "SY8", rank: 1, miles: 24, at: [14, 2986], stop: 153 },
  { name: "Whitchurch", code: "SY13", rank: 1, miles: 18, at: [315, -3707], stop: 189 },
  { name: "Market Drayton", code: "TF9", rank: 2, miles: 18, at: [1656, -2967], stop: 24 },
  { name: "Church Stretton", code: "SY6", rank: 2, miles: 12, at: [-571, 1085], stop: 172 },
  { name: "Newport", code: "TF10", rank: 2, miles: 16, at: [2356, -1459], stop: 190 },
  { name: "Ellesmere", code: "SY12", rank: 3, miles: 15, at: [-1101, -3030], stop: 27 },
  { name: "Wem", code: "SY4", rank: 3, miles: 10, at: [36, -2444], stop: 32 },
  { name: "Much Wenlock", code: "TF13", rank: 3, miles: 11, at: [1124, 465], stop: 132 },
  { name: "Craven Arms", code: "SY7", rank: 3, miles: 19, at: [-754, 2184], stop: 146 },
  { name: "Bishop’s Castle", code: "SY9", rank: 2, miles: 18, at: [-1865, 1569], stop: 181 },
  { name: "Cleobury Mortimer", code: "DY14", rank: 3, miles: 25, at: [1614, 2878], stop: 163 },
  { name: "Shifnal", code: "TF11", rank: 3, miles: 16, at: [2391, -364], stop: 101 },
  { name: "Ironbridge", code: "TF8", rank: 3, miles: 13, at: [1662, 105], stop: 193 },
];

export const districts: Record<string, District> = {
  CW3: { share: 13, miles: 24, at: [2213, -3780], stop: -1 },
  DY7: { share: 1, miles: 24, at: [3057, 1419], stop: 174 },
  DY12: { share: 13, miles: 25, at: [2216, 2524], stop: -1 },
  DY14: { share: 65, miles: 24, at: [1506, 2703], stop: 159 },
  LD7: { share: 12, miles: 27, at: [-2641, 2757], stop: -1 },
  LL14: { share: 3, miles: 20, at: [-2183, -3241], stop: -1 },
  ST19: { share: 1, miles: 21, at: [3186, -470], stop: -1 },
  SY1: { share: 100, miles: 1, at: [28, -1179], stop: 69 },
  SY2: { share: 100, miles: 1, at: [202, -727], stop: 116 },
  SY3: { share: 100, miles: 1, at: [-495, -583], stop: 71 },
  SY4: { share: 100, miles: 6, at: [-179, -1818], stop: 53 },
  SY5: { share: 97, miles: 5, at: [-722, -117], stop: 86 },
  SY6: { share: 100, miles: 12, at: [-456, 1083], stop: 134 },
  SY7: { share: 88, miles: 20, at: [-1107, 2216], stop: 157 },
  SY8: { share: 85, miles: 23, at: [223, 2919], stop: 150 },
  SY9: { share: 99, miles: 18, at: [-1812, 1502], stop: 192 },
  SY10: { share: 73, miles: 16, at: [-2221, -2367], stop: 139 },
  SY11: { share: 100, miles: 16, at: [-2028, -2631], stop: 28 },
  SY12: { share: 100, miles: 15, at: [-1109, -2985], stop: 29 },
  SY13: { share: 76, miles: 17, at: [363, -3438], stop: 6 },
  SY14: { share: 1, miles: 18, at: [321, -3671], stop: -1 },
  SY15: { share: 18, miles: 17, at: [-2371, 766], stop: -1 },
  SY21: { share: 2, miles: 13, at: [-2143, -127], stop: -1 },
  SY22: { share: 4, miles: 15, at: [-2412, -1692], stop: -1 },
  TF1: { share: 100, miles: 11, at: [1509, -736], stop: 55 },
  TF2: { share: 100, miles: 13, at: [1946, -715], stop: 74 },
  TF3: { share: 100, miles: 13, at: [1875, -337], stop: 91 },
  TF4: { share: 100, miles: 12, at: [1717, -284], stop: 123 },
  TF5: { share: 100, miles: 9, at: [1267, -892], stop: 198 },
  TF6: { share: 100, miles: 9, at: [1149, -1104], stop: 191 },
  TF7: { share: 100, miles: 14, at: [1863, -21], stop: 122 },
  TF8: { share: 100, miles: 13, at: [1643, 86], stop: 193 },
  TF9: { share: 77, miles: 17, at: [1590, -2803], stop: 25 },
  TF10: { share: 92, miles: 16, at: [2268, -1456], stop: 47 },
  TF11: { share: 89, miles: 17, at: [2425, -251], stop: 104 },
  TF12: { share: 100, miles: 13, at: [1648, 279], stop: 197 },
  TF13: { share: 100, miles: 11, at: [955, 653], stop: 133 },
  WR15: { share: 23, miles: 28, at: [876, 3544], stop: -1 },
  WV5: { share: 13, miles: 22, at: [2871, 1141], stop: -1 },
  WV6: { share: 2, miles: 20, at: [2742, 584], stop: -1 },
  WV7: { share: 96, miles: 20, at: [3011, 19], stop: 126 },
  WV8: { share: 2, miles: 22, at: [3258, -133], stop: -1 },
  WV15: { share: 99, miles: 21, at: [2367, 1365], stop: 143 },
  WV16: { share: 100, miles: 19, at: [1912, 1429], stop: 164 },
};

/** The flat map's box, in the same units as `at`: x, y, width, height. */
export const mapBox = [-3780, -4340, 7420, 8330] as const;

/** Every outward code in Great Britain, by area. */
export const outwardCodes = "AB:10-16,21-25,30-39,41-45,51-56,99;AL:1-10;B:1-21,23-38,40,42-50,60-80,90-99;BA:1-16,20-22;BB:1-12,18;BD:1-24,97-99;BH:1-25,31;BL:0-9,11,78;BN:1-3,5-18,20-27,41-45,50-52,88,91,95,99;BR:1-8;BS:1-11,13-16,20-32,34-37,39-41,48-49,98-99;CA:1-28,95;CB:1-11,21-25;CF:3,5,10-11,14-15,23-24,30-48,61-64,71-72,81-83,91,95,99;CH:1-8,25-34,41-49,60-66,70,88,90,99;CM:0-9,11-24,77,92,98-99;CO:1-16;CR:0,2-9,90;CT:1-21,50;CV:1-13,21-23,31-37,47;CW:1-12,98;DA:1-18;DD:1-11;DE:1,3-7,11-15,21-24,45,55-56,65,72-75,99;DG:1-14,16;DH:1-9,97-99;DL:1-17,98;DN:1-12,14-22,31-41;DT:1-11;DY:1-14;E:1-18,20,22,98,1W;EC:1A,1M,1N,1P,1R,1V,1Y,2A,2M,2N,2P,2R,2V,2Y,3A,3M,3N,3P,3R,3V,4A,4M,4N,4P,4R,4V,4Y;EH:1-49,51-55,91,95,99;EN:1-11,77;EX:1-24,31-39;FK:1-21;FY:1-8;G:1-5,11-15,20-23,31-34,40-46,51-53,58,60-79,81-84,90;GL:1-20,50-56;GU:1-12,14-35,46-47,51-52;HA:0-9;HD:1-9;HG:1-5;HP:1-23,27;HR:1-9;HS:1-9;HU:1-20;HX:1-7;IG:1-11;IP:1-33,98;IV:1-28,30-32,36,40-49,51-56,63,99;KA:1-30;KT:1-24;KW:1-3,5-17;KY:1-16,99;L:1-40,67-72,74-75;LA:1-23;LD:1-8;LE:1-19,21,41,65,67,87,94-95;LL:11-49,51-78;LN:1-13;LS:1-29,78,88,98-99;LU:1-7;M:1-9,11-35,38,40-41,43-46,50,60-61,90,99;ME:1-20;MK:1-20,40-46,77;ML:1-12;N:1-22,81,1C,1P;NE:1-13,15-49,61-71,85,88,92,98-99;NG:1-25,31-34,80,90;NN:1-18,29;NP:4,7-8,10-13,15-16,18-20,22-26,44;NR:1-35,99;NW:1-11,26,1W;OL:1-16;OX:1-5,7,9-18,20,25-29,33,39,44,49;PA:1-38,41-49,60-78,80;PE:1-16,19-38;PH:1-26,30-44,49-50;PL:1-35,95;PO:1-22,24,30-41;PR:0-9,11,25-26;RG:1-2,4-10,12,14,17-31,40-42,45;RH:1-20,77;RM:1-20;S:1-14,17-18,20-21,25-26,32-33,35-36,40-45,49,60-66,70-75,80-81,94-99;SA:1-20,31-48,61-73,80,99;SE:1-28,1P;SG:1-19;SK:1-17,22-23;SL:0-9,60,95;SM:1-7;SN:1-16,25-26,38,80,99;SO:14-25,30-32,40-43,45,50-53,97;SP:1-11;SR:1-8,43;SS:0-9,11-17,22,99;ST:1-21,55;SW:2-20,95,1A,1E,1H,1P,1V,1W,1X,1Y;SY:1-25;TA:1-24;TD:1-15;TF:1-13;TN:1-40;TQ:1-14;TR:1-27;TS:1-29;TW:1-20,98;UB:1-11,18;W:2-14,1A,1B,1C,1D,1F,1G,1H,1J,1K,1S,1T,1U,1W;WA:1-16,55,88;WC:1A,1B,1E,1H,1N,1R,1V,1X,2A,2B,2E,2H,2N,2R;WD:3-7,17-19,23-25,99;WF:1-17,90;WN:1-8;WR:1-15,99;WS:1-15;WV:1-16,98;YO:1,7-8,10-19,21-26,30-32,41-43,51,60-62,90;ZE:1-3";
