// Namuna (demo) mahsulotlar uchun SVG rasmlar yaratadi: node scripts/gen-demo.mjs
// Rasmlar oddiy vektor illyustratsiyalar — tashqi manbalardan olinmagan.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = join(process.cwd(), "public", "demo");
mkdirSync(OUT, { recursive: true });

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255,
    g = (n >> 8) & 255,
    b = n & 255;
  const t = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  r = Math.round((t - r) * p + r);
  g = Math.round((t - g) * p + g);
  b = Math.round((t - b) * p + b);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

const G = {
  tee: (c) => `
    <path data-main="1" d="M335 245 Q450 330 565 245 L705 285 Q760 330 800 470 L690 520 L655 445 L662 965 Q450 995 238 965 L245 445 L210 520 L100 470 Q140 330 195 285 Z" fill="${c}"/>
    <path d="M335 245 Q450 330 565 245" fill="none" stroke="${shade(c, -0.22)}" stroke-width="14" stroke-linecap="round"/>
    <path d="M800 470 L690 520 M100 470 L210 520" stroke="${shade(c, -0.18)}" stroke-width="10"/>
    <path d="M238 945 Q450 975 662 945" fill="none" stroke="${shade(c, -0.15)}" stroke-width="6"/>
    <path d="M300 600 Q330 760 300 900 M590 560 Q560 720 600 880" fill="none" stroke="${shade(c, -0.12)}" stroke-width="5" opacity=".6"/>`,
  sweat: (c) => `
    <path data-main="1" d="M345 250 Q450 315 555 250 L705 290 Q790 380 830 760 L745 790 L668 460 L672 935 Q450 960 228 935 L232 460 L155 790 L70 760 Q110 380 195 290 Z" fill="${c}"/>
    <path d="M345 250 Q450 315 555 250" fill="none" stroke="${shade(c, -0.25)}" stroke-width="18" stroke-linecap="round"/>
    <rect x="228" y="900" width="444" height="55" rx="8" fill="${shade(c, -0.1)}"/>
    <path d="M745 790 L830 760 L842 815 L758 845 Z M155 790 L70 760 L58 815 L142 845 Z" fill="${shade(c, -0.1)}"/>
    <path d="M240 905 V950 M280 905 V950 M320 905 V950 M360 905 V950 M400 905 V950 M440 905 V950 M480 905 V950 M520 905 V950 M560 905 V950 M600 905 V950 M640 905 V950" stroke="${shade(c, -0.2)}" stroke-width="3" opacity=".6"/>`,
  hoodie: (c) => `
    <path d="M300 280 Q450 120 600 280 L590 330 Q450 250 310 330 Z" fill="${shade(c, -0.14)}"/>
    <path data-main="1" d="M330 270 Q450 380 570 270 L710 300 Q795 390 835 770 L750 800 L670 470 L674 940 Q450 965 226 940 L230 470 L150 800 L65 770 Q105 390 190 300 Z" fill="${c}"/>
    <path d="M330 270 Q450 380 570 270" fill="none" stroke="${shade(c, -0.25)}" stroke-width="12"/>
    <path d="M425 330 L420 470 M475 330 L480 470" stroke="${shade(c, -0.35)}" stroke-width="7" stroke-linecap="round"/>
    <circle cx="420" cy="478" r="9" fill="${shade(c, -0.35)}"/><circle cx="480" cy="478" r="9" fill="${shade(c, -0.35)}"/>
    <path d="M300 700 L600 700 L640 860 L260 860 Z" fill="${shade(c, -0.08)}" stroke="${shade(c, -0.2)}" stroke-width="5"/>
    <rect x="226" y="905" width="448" height="55" rx="8" fill="${shade(c, -0.1)}"/>
    <path d="M750 800 L835 770 L847 825 L762 855 Z M150 800 L65 770 L53 825 L138 855 Z" fill="${shade(c, -0.1)}"/>`,
  jeans: (c) => `
    <path data-main="1" d="M285 180 L615 180 L640 1060 L478 1060 L452 470 L422 1060 L260 1060 Z" fill="${c}"/>
    <rect x="280" y="170" width="340" height="62" rx="6" fill="${shade(c, -0.12)}"/>
    <path d="M452 232 L452 470" stroke="${shade(c, -0.3)}" stroke-width="6"/>
    <path d="M300 232 Q330 330 410 300 M600 232 Q570 330 490 300" fill="none" stroke="#c9a227" stroke-width="5" stroke-dasharray="10 8"/>
    <circle cx="452" cy="201" r="10" fill="#c9a227"/>
    <path d="M330 170 V232 M570 170 V232 M452 170 V232" stroke="${shade(c, -0.3)}" stroke-width="8"/>
    <path d="M300 600 Q320 800 300 1000 M600 600 Q580 800 600 1000" fill="none" stroke="${shade(c, 0.18)}" stroke-width="14" opacity=".35"/>`,
  trousers: (c) => `
    <path data-main="1" d="M295 175 L605 175 L625 1070 L475 1070 L452 460 L428 1070 L275 1070 Z" fill="${c}"/>
    <rect x="290" y="165" width="320" height="50" rx="6" fill="${shade(c, 0.08)}"/>
    <path d="M452 215 L452 460" stroke="${shade(c, 0.25)}" stroke-width="5"/>
    <path d="M370 215 L355 1065 M535 215 L550 1065" stroke="${shade(c, 0.18)}" stroke-width="4" opacity=".7"/>
    <circle cx="452" cy="190" r="8" fill="${shade(c, 0.35)}"/>`,
  dress: (c) => `
    <path data-main="1" d="M360 200 L380 200 L405 330 L495 330 L520 200 L540 200 L565 470 Q700 820 760 1060 L140 1060 Q200 820 335 470 Z" fill="${c}"/>
    <path d="M370 200 L360 130 M530 200 L540 130" stroke="${shade(c, -0.2)}" stroke-width="6" stroke-linecap="round"/>
    <path d="M335 470 Q450 500 565 470" fill="none" stroke="${shade(c, -0.25)}" stroke-width="10"/>
    <path d="M330 600 Q300 850 250 1050 M450 520 L450 1055 M570 600 Q600 850 650 1050" fill="none" stroke="${shade(c, 0.22)}" stroke-width="10" opacity=".35"/>
    <path d="M405 330 Q450 360 495 330" fill="none" stroke="${shade(c, -0.25)}" stroke-width="5"/>`,
  puffer: (c) => `
    <path data-main="1" d="M360 210 L540 210 L555 280 L715 320 Q800 420 830 800 L735 830 L675 500 L680 980 Q450 1010 220 980 L225 500 L165 830 L70 800 Q100 420 185 320 L345 280 Z" fill="${c}"/>
    <path d="M360 210 L540 210 L555 290 L345 290 Z" fill="${shade(c, -0.12)}"/>
    <path d="M450 290 L450 990" stroke="${shade(c, -0.35)}" stroke-width="8"/>
    <path d="M225 520 Q450 545 675 520 M222 640 Q450 665 678 640 M221 760 Q450 785 679 760 M220 880 Q450 905 680 880" fill="none" stroke="${shade(c, -0.25)}" stroke-width="7"/>
    <path d="M180 470 Q150 600 120 790 M720 470 Q750 600 780 790" fill="none" stroke="${shade(c, -0.22)}" stroke-width="6"/>
    <path d="M260 560 Q450 590 640 560 M260 680 Q450 710 640 680" fill="none" stroke="${shade(c, 0.25)}" stroke-width="10" opacity=".3"/>`,
  trench: (c) => `
    <path data-main="1" d="M370 200 L530 200 L560 260 L690 300 Q770 420 795 860 L710 880 L665 520 L700 1110 L200 1110 L235 520 L190 880 L105 860 Q130 420 210 300 L340 260 Z" fill="${c}"/>
    <path d="M370 200 L450 420 L340 260 Z M530 200 L450 420 L560 260 Z" fill="${shade(c, -0.12)}" stroke="${shade(c, -0.25)}" stroke-width="4"/>
    <path d="M450 420 L470 1110" stroke="${shade(c, -0.25)}" stroke-width="5"/>
    <rect x="228" y="640" width="444" height="44" rx="6" fill="${shade(c, -0.18)}"/>
    <rect x="430" y="630" width="44" height="64" rx="6" fill="none" stroke="${shade(c, -0.4)}" stroke-width="6"/>
    <circle cx="390" cy="480" r="10" fill="${shade(c, -0.4)}"/><circle cx="520" cy="480" r="10" fill="${shade(c, -0.4)}"/>
    <circle cx="390" cy="570" r="10" fill="${shade(c, -0.4)}"/><circle cx="520" cy="570" r="10" fill="${shade(c, -0.4)}"/>
    <path d="M300 760 Q280 950 260 1100 M610 760 Q640 950 650 1100" fill="none" stroke="${shade(c, -0.15)}" stroke-width="5" opacity=".6"/>`,
  cap: (c) => `
    <path data-main="1" d="M230 640 Q230 380 450 360 Q670 380 680 640 Z" fill="${c}"/>
    <path d="M220 640 Q450 600 690 640 Q760 650 800 690 Q640 760 450 700 Q330 680 220 660 Z" fill="${shade(c, -0.15)}"/>
    <path d="M450 362 Q440 500 450 640 M340 380 Q300 500 300 640 M560 380 Q600 500 600 640" fill="none" stroke="${shade(c, -0.3)}" stroke-width="5"/>
    <circle cx="450" cy="362" r="14" fill="${shade(c, -0.3)}"/>
    <rect x="395" y="500" width="110" height="40" rx="8" fill="${shade(c, 0.85)}" opacity=".9"/>`,
  bag: (c) => `
    <path d="M335 330 Q335 160 450 160 Q565 160 565 330" fill="none" stroke="${shade(c, -0.25)}" stroke-width="26" stroke-linecap="round"/>
    <path data-main="1" d="M240 330 L660 330 L690 950 Q450 985 210 950 Z" fill="${c}"/>
    <path d="M240 330 L660 330 L662 380 L238 380 Z" fill="${shade(c, -0.1)}"/>
    <path d="M335 330 V600 M565 330 V600" stroke="${shade(c, -0.25)}" stroke-width="26" stroke-linecap="round"/>
    <rect x="370" y="620" width="160" height="120" rx="10" fill="none" stroke="${shade(c, -0.22)}" stroke-width="5" stroke-dasharray="10 8"/>`,
};

function scene(kind, color, bg, alt) {
  const floor = shade(bg, -0.08);
  const body = G[kind](color);
  const transform = alt ? "translate(450 600) scale(1.28) rotate(-5) translate(-450 -560)" : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1200" width="900" height="1200">
  <defs>
    <radialGradient id="bg" cx="50%" cy="38%" r="75%">
      <stop offset="0%" stop-color="${shade(bg, 0.35)}"/>
      <stop offset="100%" stop-color="${bg}"/>
    </radialGradient>
    <linearGradient id="sh" x1="0" x2="1">
      <stop offset="0" stop-color="#000" stop-opacity=".16"/>
      <stop offset=".25" stop-color="#000" stop-opacity="0"/>
      <stop offset=".75" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".16"/>
    </linearGradient>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="18"/></filter>
  </defs>
  <rect width="900" height="1200" fill="url(#bg)"/>
  <ellipse cx="450" cy="1110" rx="330" ry="34" fill="${floor}" filter="url(#soft)" opacity=".8"/>
  <g transform="${transform}">
    <g filter="url(#soft)" opacity=".18" transform="translate(10 22)">${G[kind]("#000000")}</g>
    ${body}
    <g opacity=".9">${(G[kind]("url(#sh)").match(/<path data-main[^>]*\/>/) || [""])[0]}</g>
  </g>
</svg>`;
}

const ITEMS = [
  ["tee-black", "tee", "#1b1b1d", "#ECEAE6"],
  ["tee-white", "tee", "#f7f7f5", "#D9D6CF"],
  ["hoodie-beige", "hoodie", "#d8c3a5", "#EFECE7"],
  ["sweat-grey", "sweat", "#9ca3af", "#EEEDEA"],
  ["jeans-blue", "jeans", "#4a6fa5", "#EDEBE7"],
  ["trousers-black", "trousers", "#202024", "#ECEAE6"],
  ["dress-bordo", "dress", "#7b1e2b", "#F1EDE8"],
  ["puffer-navy", "puffer", "#1e3a5f", "#E9EAEC"],
  ["trench-beige", "trench", "#c8ad85", "#EDEBE6"],
  ["cap-black", "cap", "#1b1b1d", "#ECEAE6"],
  ["bag-beige", "bag", "#d8c3a5", "#E7E4DE"],
];

for (const [name, kind, color, bg] of ITEMS) {
  writeFileSync(join(OUT, `${name}.svg`), scene(kind, color, bg, false));
  writeFileSync(join(OUT, `${name}-2.svg`), scene(kind, color, shade(bg, -0.05), true));
}

function banner(name, from, to, items, accent) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 600" width="1200" height="600">
  <defs>
    <linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>
  </defs>
  <rect width="1200" height="600" fill="url(#b)"/>
  <circle cx="1020" cy="120" r="220" fill="${accent}" opacity=".18"/>
  <circle cx="1120" cy="520" r="160" fill="${accent}" opacity=".12"/>
  ${items
    .map(
      ([kind, color, x, y, s, r]) =>
        `<g transform="translate(${x} ${y}) scale(${s}) rotate(${r}) translate(-450 -600)">${G[kind](color)}</g>`,
    )
    .join("\n")}
</svg>`;
  writeFileSync(join(OUT, `${name}.svg`), svg);
}

banner("banner-winter", "#0f2742", "#3b6a96", [
  ["puffer", "#e8e1d6", 820, 330, 0.42, -6],
  ["puffer", "#d1a054", 1030, 360, 0.36, 8],
], "#ffffff");
banner("banner-new", "#e9dccb", "#c8ad85", [
  ["tee", "#1b1b1d", 840, 320, 0.4, -8],
  ["hoodie", "#f7f7f5", 1040, 340, 0.36, 7],
], "#ffffff");

console.log("Demo rasmlar yaratildi:", OUT);
