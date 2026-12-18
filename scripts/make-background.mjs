// Draws the satirical "job market fishing" background: public/spearfishing.svg
// Run:  node scripts/make-background.mjs
// Edit the SCENE section at the bottom to move, add or remove hunters and fish.

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const INK = "#1b1b1b";
const FONT = "'Comic Sans MS', 'Comic Neue', 'Chalkboard SE', cursive";
const W = 1600;
const H = 900;
const out = [];
const add = (s) => out.push(s);

// ---------- helpers ----------
function limb(d, color, w = 10) {
  return (
    `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 7}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

function text(x, y, str, size, { fill = INK, anchor = "middle", rotate = 0, outline = null } = {}) {
  const rot = rotate ? ` transform="rotate(${rotate} ${x} ${y})"` : "";
  const stroke = outline ? ` stroke="${outline}" stroke-width="${Math.max(3, size / 6)}" paint-order="stroke" stroke-linejoin="round"` : "";
  return `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" fill="${fill}"${stroke}${rot}>${str}</text>`;
}

function bubble(x, y, w, h, tailX, tailTipX, tailTipY, lines, size = 21) {
  const r = 18;
  const b = y + h;
  const d =
    `M${x + r} ${y} L${x + w - r} ${y} Q${x + w} ${y} ${x + w} ${y + r} L${x + w} ${b - r} Q${x + w} ${b} ${x + w - r} ${b} ` +
    `L${tailX + 14} ${b} L${tailTipX} ${tailTipY} L${tailX - 6} ${b} ` +
    `L${x + r} ${b} Q${x} ${b} ${x} ${b - r} L${x} ${y + r} Q${x} ${y} ${x + r} ${y} Z`;
  let s = `<path d="${d}" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
  const gap = size * 1.45;
  const top = y + h / 2 - ((lines.length - 1) * gap) / 2 + size * 0.35;
  lines.forEach((l, i) => (s += text(x + w / 2, top + i * gap, l, size)));
  return s;
}

// ---------- fish ----------
// Facing left by default; dir = 1 makes it face right. eye: normal | x | smug
function fish({ x, y, s = 1, color = "#f4845f", dir = -1, eye = "normal", label = null, labelSize = 14 }) {
  const sw = (4 / s).toFixed(2);
  const flip = dir === 1 ? -1 : 1;
  let g = `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round">`;
  g += `<path d="M34 0 L60 -17 L54 0 L60 17 Z" fill="${color}"/>`;
  g += `<path d="M-10 -15 Q4 -32 18 -14" fill="${color}"/>`;
  g += `<ellipse cx="0" cy="0" rx="40" ry="18" fill="${color}"/>`;
  g += `<path d="M-13 -11 Q-7 0 -13 11" fill="none"/>`;
  if (eye === "x") {
    g += `<path d="M-29 -9 L-19 1 M-19 -9 L-29 1" fill="none"/>`;
    g += `<path d="M-38 7 q5 -4 10 0" fill="none"/>`;
  } else if (eye === "smug") {
    g += `<circle cx="-24" cy="-4" r="6.5" fill="#fff"/><circle cx="-26" cy="-2" r="2.8" fill="${INK}" stroke="none"/>`;
    g += `<path d="M-31 -5 Q-24 -13 -17 -5 Z" fill="${color}"/>`;
    g += `<path d="M-39 5 q7 6 14 0" fill="none"/>`;
  } else {
    g += `<circle cx="-24" cy="-4" r="5.5" fill="#fff"/><circle cx="-25.5" cy="-4" r="2.6" fill="${INK}" stroke="none"/>`;
    g += `<path d="M-39 5 q4 3 8 0" fill="none"/>`;
  }
  g += `</g>`;
  if (label) g += text(x + dir * -4 * s, y + labelSize * 0.35 + 2 * s, label, labelSize, { fill: "#fff", outline: INK });
  return g;
}

// ---------- hunters ----------
// Local coords: feet at (0,0), head centre at (0,-167).
const SKIN = ["#f1c27d", "#c68642", "#8d5524", "#e0ac69", "#ffdbac"];

function hair(style, color) {
  const st = `stroke="${INK}" stroke-width="4" stroke-linejoin="round"`;
  switch (style) {
    case "spiky":
      return `<path d="M-33 -170 L-36 -196 L-22 -190 L-18 -214 L-4 -196 L4 -218 L12 -196 L26 -210 L24 -188 L36 -186 L33 -170 Q22 -188 0 -190 Q-22 -188 -33 -170 Z" fill="${color}" ${st}/>`;
    case "cap":
      return `<path d="M-33 -178 Q0 -222 33 -178 Z" fill="${color}" ${st}/><path d="M-6 -180 L50 -180" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M-6 -180 L50 -180" stroke="${color}" stroke-width="4" stroke-linecap="round"/>`;
    case "bun":
      return `<circle cx="0" cy="-208" r="13" fill="${color}" ${st}/><path d="M-35 -160 Q-38 -206 0 -204 Q38 -206 35 -160 Q30 -186 0 -188 Q-30 -186 -35 -160 Z" fill="${color}" ${st}/>`;
    case "bald":
      return `<ellipse cx="-12" cy="-190" rx="8" ry="4" fill="#fff" opacity=".6"/><path d="M-33 -164 q-4 -14 4 -22 M33 -164 q4 -14 -4 -22" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round"/>`;
    default:
      return "";
  }
}

function face(kind, skin) {
  const st = `stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"`;
  const nose = `<ellipse cx="4" cy="-160" rx="9" ry="7" fill="${skin}" ${st} filter="brightness(.9)"/>`;
  switch (kind) {
    case "happy":
      return (
        `<path d="M-19 -171 q6 -10 12 0 M6 -171 q6 -10 12 0" fill="none" ${st}/>` +
        `<circle cx="-20" cy="-156" r="6" fill="#ff8fa3" opacity=".7"/><circle cx="22" cy="-156" r="6" fill="#ff8fa3" opacity=".7"/>` +
        nose +
        `<path d="M-15 -150 Q0 -128 15 -150 Z" fill="#8b1e1e" ${st}/>`
      );
    case "sad":
      return (
        `<path d="M-21 -178 L-6 -185 M21 -178 L6 -185" fill="none" ${st}/>` +
        `<circle cx="-12" cy="-171" r="4" fill="${INK}"/><circle cx="12" cy="-171" r="4" fill="${INK}"/>` +
        nose +
        `<path d="M-12 -143 Q0 -153 12 -143" fill="none" ${st}/>` +
        `<path d="M-15 -164 q-5 9 0 11 q5 -2 0 -11 Z" fill="#7fd3ff" stroke="${INK}" stroke-width="2.5"/>`
      );
    case "focus":
      return (
        `<path d="M-22 -188 L-5 -181 M22 -188 L5 -181" fill="none" ${st}/>` +
        `<ellipse cx="-12" cy="-172" rx="8" ry="9" fill="#fff" ${st}/><ellipse cx="12" cy="-172" rx="8" ry="9" fill="#fff" ${st}/>` +
        `<circle cx="-9" cy="-169" r="3.5" fill="${INK}"/><circle cx="15" cy="-169" r="3.5" fill="${INK}"/>` +
        nose +
        `<rect x="-11" y="-150" width="22" height="9" rx="2" fill="#fff" ${st}/><path d="M0 -150 V-141" ${st}/>`
      );
    case "meh":
      return (
        `<ellipse cx="-12" cy="-172" rx="8" ry="8" fill="#fff" ${st}/><ellipse cx="12" cy="-172" rx="8" ry="8" fill="#fff" ${st}/>` +
        `<circle cx="-12" cy="-169" r="3.5" fill="${INK}"/><circle cx="12" cy="-169" r="3.5" fill="${INK}"/>` +
        `<path d="M-20 -173 L-4 -173 M4 -173 L20 -173" ${st}/>` +
        nose +
        `<path d="M-10 -146 L10 -148" fill="none" ${st}/>`
      );
    default:
      return nose;
  }
}

function spearLine(x1, y1, x2, y2) {
  return (
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>` +
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#a0662f" stroke-width="5" stroke-linecap="round"/>`
  );
}

function tip(x, y, ux, uy, len = 20, half = 7) {
  const bx = x - ux * len;
  const by = y - uy * len;
  const px = -uy * half;
  const py = ux * half;
  return `<path d="M${x} ${y} L${bx + px} ${by + py} L${bx - px} ${by - py} Z" fill="#cfd6dc" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
}

// pose: up (holding catch overhead) | strike | droop
function hunter({ x, y, s = 1, pose = "up", mood = "happy", shirt = "#fff", pants = "#4a5568", skin = SKIN[0], hairStyle = "spiky", hairColor = "#3b2a1a", catchFish = null, cloud = false, sweat = false }) {
  let g = `<g transform="translate(${x} ${y}) scale(${s})">`;

  // spear (behind the body)
  if (pose === "up") {
    g += spearLine(40, -100, 40, -340);
    if (catchFish) g += fish({ x: 40, y: -298, eye: "x", ...catchFish });
    g += tip(40, -362, 0, -1);
  } else if (pose === "strike") {
    g += spearLine(52, -150, 150, 60);
    g += tip(158, 78, 0.423, 0.906);
  } else if (pose === "droop") {
    g += spearLine(46, -150, 22, 0);
    g += tip(19, 18, -0.158, 0.987);
  }

  // legs & feet
  g += limb("M-11 -66 L-15 -6", skin) + limb("M11 -66 L16 -6", skin);
  g += `<ellipse cx="-20" cy="-3" rx="14" ry="6" fill="${skin}" stroke="${INK}" stroke-width="3"/>`;
  g += `<ellipse cx="21" cy="-3" rx="14" ry="6" fill="${skin}" stroke="${INK}" stroke-width="3"/>`;
  // shorts & shirt
  g += `<path d="M-25 -82 L25 -82 L29 -44 L5 -44 L0 -58 L-5 -44 L-29 -44 Z" fill="${pants}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
  g += `<path d="M-27 -132 Q0 -140 27 -132 L25 -78 L-25 -78 Z" fill="${shirt}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;

  // arms
  let right, left, hands;
  if (pose === "up") {
    right = "M24 -126 L44 -168 L40 -212";
    left = mood === "happy" ? "M-24 -126 L-50 -160 L-46 -206" : "M-24 -126 L-32 -92 L-31 -66";
    hands = [[40, -212], mood === "happy" ? [-46, -208] : [-31, -64]];
  } else if (pose === "strike") {
    right = "M24 -126 L58 -116 L77 -96";
    left = "M-22 -122 L20 -86 L94 -60";
    hands = [[77, -96], [94, -60]];
  } else {
    right = "M24 -126 L31 -92 L32 -64";
    left = "M-24 -126 L-30 -92 L-31 -64";
    hands = [[32, -64], [-31, -64]];
  }
  for (const d of [right, left]) {
    g += limb(d, skin, 10);
    const [a, b] = d.slice(1).split(" L");
    g += limb(`M${a} L${b}`, shirt, 13);
  }
  for (const [hx, hy] of hands) g += `<circle cx="${hx}" cy="${hy}" r="8.5" fill="${skin}" stroke="${INK}" stroke-width="3.5"/>`;

  // head
  g += `<circle cx="0" cy="-167" r="33" fill="${skin}" stroke="${INK}" stroke-width="4"/>`;
  g += face(mood, skin);
  g += hair(hairStyle, hairColor);

  if (sweat) {
    g += `<g fill="#7fd3ff" stroke="${INK}" stroke-width="2.5">`;
    g += `<path d="M-44 -178 q-7 12 0 15 q7 -3 0 -15 Z"/><path d="M42 -198 q-7 12 0 15 q7 -3 0 -15 Z"/><path d="M-38 -206 q-5 9 0 11 q5 -2 0 -11 Z"/>`;
    g += `</g>`;
  }
  if (cloud) {
    g += `<g stroke="#4f7da0" stroke-width="3" stroke-linecap="round"><path d="M-22 -232 l-6 16 M-4 -232 l-6 16 M14 -232 l-6 16 M30 -232 l-6 16"/></g>`;
    g += `<path d="M-40 -238 Q-46 -262 -22 -262 Q-16 -284 8 -276 Q28 -290 38 -266 Q58 -260 44 -238 Z" fill="#9aa7b0" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
  }
  return g + `</g>`;
}

// tiny far-away hunters on the sandbar
function tiny(x, y, kind, s = 1) {
  const c = "#2f4858";
  let g = `<g transform="translate(${x} ${y}) scale(${s})" stroke="${c}" stroke-width="3" stroke-linecap="round" fill="none">`;
  const head = (hx, hy) => `<circle cx="${hx}" cy="${hy}" r="5" fill="${c}" stroke="none"/>`;
  if (kind === "win") {
    g += `<path d="M8 -66 L8 -8" stroke="#6b4423" stroke-width="2"/>`;
    g += `<ellipse cx="8" cy="-56" rx="8" ry="3.5" fill="#f4845f" stroke="none"/>`;
    g += `<path d="M0 -31 L0 -14 M0 -14 L-5 0 M0 -14 L5 0 M0 -27 L-8 -38 M0 -27 L8 -40"/>` + head(0, -37);
  } else if (kind === "bigwin") {
    g += `<path d="M8 -72 L8 -8" stroke="#6b4423" stroke-width="2"/>`;
    g += `<ellipse cx="8" cy="-60" rx="15" ry="6" fill="#ffd166" stroke="none"/>`;
    g += `<path d="M0 -31 L0 -14 M0 -14 L-6 0 M0 -14 L6 0 M0 -27 L-9 -40 M0 -27 L8 -40"/>` + head(0, -37);
  } else if (kind === "sad") {
    g += `<path d="M-14 0 L18 -2" stroke="#6b4423" stroke-width="2"/>`;
    g += `<path d="M0 -28 Q2 -20 1 -13 M1 -13 L-4 0 M1 -13 L5 0 M0 -25 L-3 -13 M1 -25 L5 -13"/>` + head(4, -30);
  } else {
    g += `<path d="M2 -40 L20 6" stroke="#6b4423" stroke-width="2"/>`;
    g += `<path d="M0 -31 L0 -14 M0 -14 L-5 0 M0 -14 L5 0 M0 -27 L10 -22"/>` + head(0, -37);
  }
  return g + `</g>`;
}

function rock(d, base = "#7d8b93") {
  return `<path d="${d}" fill="${base}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`;
}

function waterOverlay(x1, x2, top = 664) {
  let d = `M${x1} ${top}`;
  for (let x = x1; x < x2; x += 50) d += ` q25 -14 50 0`;
  d += ` L${x2} ${H} L${x1} ${H} Z`;
  return `<path d="${d}" fill="#2a8fbf" opacity=".6"/>`;
}

// ======================================================================
// SCENE
// ======================================================================
add(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" font-family="${FONT}" font-weight="700">`);
add(`<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fc4e8"/><stop offset="1" stop-color="#d9f0f7"/></linearGradient>
  <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#36a6d1"/><stop offset="1" stop-color="#145f8a"/></linearGradient>
</defs>`);

// sky
add(`<rect width="${W}" height="${H}" fill="url(#sky)"/>`);

// smug sun in sunglasses
add(`<g stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
  <g stroke="#f2a20c" stroke-width="7">
    ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
      const r = (a * Math.PI) / 180;
      const p = (k) => `${(1500 + Math.cos(r) * k).toFixed(1)} ${(100 + Math.sin(r) * k).toFixed(1)}`;
      const [x1, y1] = p(72).split(" ");
      const [x2, y2] = p(98).split(" ");
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
    }).join("")}
  </g>
  <circle cx="1500" cy="100" r="58" fill="#ffd23f"/>
  <path d="M1458 86 h34 v12 q-17 16 -34 0 Z" fill="${INK}"/>
  <path d="M1508 86 h34 v12 q-17 16 -34 0 Z" fill="${INK}"/>
  <line x1="1492" y1="90" x2="1508" y2="90"/>
  <path d="M1474 126 q26 16 48 -4" fill="none"/>
</g>`);

// plane towing a banner
add(`<g stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
  <path d="M168 64 L150 64" fill="none"/>
  <path d="M168 40 Q230 30 290 40 Q350 50 410 40 L410 86 Q350 96 290 86 Q230 76 168 86 Z" fill="#fff8e1"/>
  <ellipse cx="118" cy="64" rx="34" ry="11" fill="#e4572e"/>
  <path d="M120 58 L134 34 L144 36 L136 60 Z M120 70 L132 88 L140 86 L134 68 Z" fill="#c0392b"/>
  <path d="M146 56 L156 46 L158 62 Z" fill="#c0392b"/>
  <circle cx="98" cy="60" r="4" fill="#bfe9ff"/>
  <path d="M84 50 L84 78" stroke-width="4"/>
</g>`);
add(text(289, 70, "THE JOB MARKET", 20));

// laughing gull
add(`<g stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
  <path d="M1060 70 q30 -40 60 -6 q30 -34 60 6" fill="none"/>
  <ellipse cx="1120" cy="70" rx="16" ry="10" fill="#fff"/>
  <path d="M1134 66 l18 6 l-18 4 Z" fill="#f2a20c"/>
</g>`);
add(text(1160, 46, "HA HA!", 24, { anchor: "start", rotate: -8 }));

// far sea + sandbars full of hunters
add(`<rect y="545" width="${W}" height="120" fill="#6fc0de"/>`);
add(`<path d="M-10 572 Q150 552 380 560 Q560 566 700 574 Z M820 574 Q1000 556 1200 560 Q1420 562 1610 572 Z" fill="#f3dca2" stroke="${INK}" stroke-width="3"/>`);
const crowd = [
  [20, "strike"], [60, "win"], [100, "stand"], [140, "sad"], [182, "bigwin"], [224, "strike"], [262, "sad"], [300, "win"],
  [342, "stand"], [384, "sad"], [424, "strike"], [466, "win"], [508, "sad"], [548, "stand"], [590, "strike"], [632, "win"],
  [870, "sad"], [910, "strike"], [952, "win"], [994, "sad"], [1036, "stand"], [1078, "bigwin"], [1120, "sad"], [1160, "strike"],
  [1204, "win"], [1246, "sad"], [1290, "stand"], [1332, "strike"], [1374, "sad"], [1416, "win"], [1458, "strike"], [1500, "sad"],
  [1544, "stand"], [1584, "win"],
];
crowd.forEach(([cx, kind], i) => add(tiny(cx, 566 + (i % 3), kind, 0.8 + (i % 4) * 0.06)));

// near sea with a wavy surface
{
  let d = "M0 640";
  for (let x = 0; x < W; x += 50) d += " q25 -14 50 0";
  d += ` L${W} ${H} L0 ${H} Z`;
  add(`<path d="${d}" fill="url(#sea)" stroke="${INK}" stroke-width="4"/>`);
  add(`<g fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="3" stroke-linecap="round">
    <path d="M520 700 q15 -8 30 0 t30 0"/><path d="M1120 690 q15 -8 30 0 t30 0"/><path d="M860 850 q15 -8 30 0 t30 0"/><path d="M60 730 q15 -8 30 0 t30 0"/>
  </g>`);
}

// ---------- underwater: the ones that got away ----------
add(fish({ x: 1010, y: 830, s: 1.9, color: "#9b5de5", dir: 1, label: "SENIOR ROLE", labelSize: 18 }));
add(fish({ x: 560, y: 760, s: 1.1, color: "#4cc9f0", label: "REMOTE", labelSize: 14 }));
[[720, 770], [760, 790], [745, 815], [790, 765], [800, 812], [835, 790]].forEach(([fx, fy]) =>
  add(fish({ x: fx, y: fy, s: 0.32, color: "#ffd166", dir: 1 }))
);
add(text(780, 845, "GIGS", 16, { fill: "#fff", outline: INK }));

// ---------- left rock: still trying / no luck ----------
add(rock("M20 900 L40 690 Q60 612 160 604 Q300 594 370 618 Q412 645 428 900 Z"));
add(`<path d="M80 650 q40 -12 80 -4 M250 632 q40 -8 70 6" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`);
// bucket
add(`<g stroke="${INK}" stroke-width="4" stroke-linejoin="round">
  <path d="M176 562 L236 562 L230 604 L182 604 Z" fill="#e4572e"/>
  <ellipse cx="206" cy="562" rx="30" ry="6" fill="#6b2a17"/>
  <path d="M179 562 q27 -30 54 0" fill="none"/>
</g>`);
add(text(206, 590, "OFFERS: 0", 10, { fill: "#fff" }));
add(hunter({ x: 120, y: 606, s: 0.9, pose: "droop", mood: "sad", shirt: "#90be6d", pants: "#2d3e50", skin: SKIN[2], hairStyle: "bun", hairColor: "#1b1b1b", cloud: true }));
add(hunter({ x: 290, y: 600, s: 1.1, pose: "strike", mood: "focus", shirt: "#ffffff", pants: "#4a5568", skin: SKIN[0], hairStyle: "spiky", hairColor: "#3b2a1a", sweat: true }));
add(`<g fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"><path d="M430 632 l-8 -16 M448 628 l0 -18 M466 632 l8 -16"/></g>`);
add(bubble(150, 250, 270, 84, 290, 292, 368, ["Just ONE more", "application..."]));
add(waterOverlay(20, 430));
// the one that dodged
add(fish({ x: 290, y: 752, s: 1.05, color: "#ffd166" }));
add(`<g stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"><line x1="368" y1="740" x2="398" y2="740"/><line x1="372" y1="754" x2="410" y2="754"/><line x1="368" y1="768" x2="398" y2="768"/></g>`);
add(text(232, 808, "NOPE!", 22, { fill: "#fff", outline: INK }));
// sunken sign
add(`<path d="M40 832 L420 824 L424 892 L44 898 Z" fill="#d9a35b" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`);
add(text(232, 856, "ENTRY LEVEL", 19, { rotate: -1.2 }));
add(text(232, 882, "10+ YRS EXPERIENCE REQUIRED", 15, { fill: "#7a1f12", rotate: -1.2 }));

// ---------- middle: a small win and a big splash ----------
add(rock("M560 680 Q575 620 660 614 Q740 612 760 650 L770 680 Z"));
add(hunter({ x: 660, y: 616, s: 0.85, pose: "up", mood: "happy", shirt: "#f9c74f", pants: "#577590", skin: SKIN[1], hairStyle: "cap", hairColor: "#277da1", catchFish: { s: 1.0, color: "#90be6d", label: "PART-TIME", labelSize: 12 } }));
add(bubble(540, 250, 170, 56, 640, 650, 330, ["It's a start!"], 19));
// fell in: legs up, big splash
add(`<g stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
  ${limb("M930 646 L922 586", SKIN[3])}${limb("M950 646 L962 590", SKIN[3])}
  <ellipse cx="918" cy="580" rx="8" ry="14" fill="${SKIN[3]}" transform="rotate(-20 918 580)"/>
  <ellipse cx="966" cy="584" rx="8" ry="14" fill="${SKIN[3]}" transform="rotate(20 966 584)"/>
  <path d="M922 646 L960 646 L956 626 L926 626 Z" fill="#e63946"/>
</g>`);
add(`<g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"><path d="M890 640 q-20 -30 -10 -50 M900 632 q-6 -24 2 -40 M984 640 q20 -30 10 -50 M974 632 q6 -24 -2 -40"/></g>`);
add(`<circle cx="880" cy="586" r="5" fill="#fff"/><circle cx="1000" cy="580" r="6" fill="#fff"/><circle cx="940" cy="560" r="4" fill="#fff"/>`);
add(spearLine(1000, 660, 1080, 650));
add(text(940, 540, "SPLOOSH!", 22, { fill: "#fff", outline: INK, rotate: -6 }));

// ---------- right rock: big win next to a tiny one ----------
add(rock("M1170 900 L1190 692 Q1210 614 1300 606 Q1440 596 1520 620 Q1575 652 1590 900 Z"));
add(hunter({ x: 1300, y: 606, s: 1.1, pose: "up", mood: "happy", shirt: "#f94144", pants: "#1d3557", skin: SKIN[4], hairStyle: "bald", hairColor: "#6b4423", catchFish: { s: 2.2, color: "#ffb703", label: "DREAM JOB", labelSize: 22 } }));
add(text(1330, 188, "HIRED!!!", 32, { fill: "#d62828", outline: "#fff", rotate: -6 }));
add(hunter({ x: 1462, y: 608, s: 0.95, pose: "up", mood: "meh", shirt: "#adb5bd", pants: "#495057", skin: SKIN[3], hairStyle: "spiky", hairColor: "#6c584c", catchFish: { s: 0.4, color: "#a8dadc" } }));
add(text(1500, 352, "UNPAID", 12, { fill: "#fff", outline: INK }));
add(text(1500, 366, "INTERN", 12, { fill: "#fff", outline: INK }));
add(text(1418, 398, "...yay.", 18, { fill: INK }));
add(waterOverlay(1170, 1590));
// smug fish that keeps your CV on file
add(fish({ x: 1420, y: 800, s: 1.6, eye: "smug", color: "#f4845f" }));
add(`<path d="M1384 826 l10 0 l4 9 l-9 22 l-9 -22 Z" fill="#2b59c3" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`);
add(text(1300, 712, "We'll keep your CV", 20, { fill: "#fff", outline: INK }));
add(text(1300, 738, "on file!", 20, { fill: "#fff", outline: INK }));

add(`</svg>`);

const target = fileURLToPath(new URL("../public/spearfishing.svg", import.meta.url));
writeFileSync(target, out.join("\n"));
console.log("Wrote", target);
