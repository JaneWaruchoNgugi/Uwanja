"use client";

import * as THREE from "three";
import { createRng } from "@uwanja/game-sdk";
import type { LiveryStyle } from "@uwanja/economy";

/**
 * Every texture in Nganya Rush is drawn on a canvas at load time: no
 * downloaded image assets, nothing copyrighted, and liveries come straight
 * from the economy catalogue's style data.
 */

export function displayFont(): string {
  if (typeof document === "undefined") return "sans-serif";
  const v = getComputedStyle(document.body).getPropertyValue("--font-barlow-condensed").trim();
  return v || "'Arial Narrow', sans-serif";
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, g: c.getContext("2d")! };
}

function finish(c: HTMLCanvasElement, opts: { repeat?: [number, number]; srgb?: boolean } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Road segment: deck width 26 m across U, 24 m of road along V. */
export const ROAD_SEGMENT_M = 24;
export const DECK_HALF_WIDTH = 13;

export function roadTexture(length: number) {
  const W = 1040; // 40 px per metre
  const H = 960;
  const { c, g } = canvas(W, H);
  const px = (m: number) => (m + DECK_HALF_WIDTH) * 40;
  // Asphalt with grain.
  g.fillStyle = "#1b1d22";
  g.fillRect(0, 0, W, H);
  const rng = createRng(7);
  for (let i = 0; i < 26000; i++) {
    const v = 20 + Math.floor(rng() * 26);
    g.fillStyle = `rgb(${v},${v + 1},${v + 4})`;
    g.fillRect(rng() * W, rng() * H, 2, 2);
  }
  // Tyre wear down the middle of each lane.
  for (const lane of [-6, -2, 2, 6]) {
    for (const off of [-0.9, 0.9]) {
      const grd = g.createLinearGradient(px(lane + off - 0.5), 0, px(lane + off + 0.5), 0);
      grd.addColorStop(0, "rgba(0,0,0,0)");
      grd.addColorStop(0.5, "rgba(0,0,0,0.28)");
      grd.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grd;
      g.fillRect(px(lane + off - 0.5), 0, 40, H);
    }
  }
  // Pavements beyond the barriers.
  g.fillStyle = "#3a3d40";
  g.fillRect(0, 0, px(-10.4), H);
  g.fillRect(px(10.4), 0, W - px(10.4), H);
  g.fillStyle = "#2b2e31";
  for (let y = 0; y < H; y += 40) {
    g.fillRect(0, y, px(-10.4), 2);
    g.fillRect(px(10.4), y, W, 2);
  }
  // Yellow edge lines, white dashed lane lines (6 m dash, 6 m gap).
  g.fillStyle = "#f2c230";
  g.fillRect(px(-8.1), 0, 8, H);
  g.fillRect(px(8.1) - 8, 0, 8, H);
  g.fillStyle = "#e9ecef";
  for (const x of [-4, 0, 4]) {
    for (let d = 0; d < ROAD_SEGMENT_M; d += 12) g.fillRect(px(x) - 4, d * 40, 8, 6 * 40);
  }
  return finish(c, { repeat: [1, length / ROAD_SEGMENT_M] });
}

/** Soft radial glow, used for street-light pools, underglow and halos. */
export function glowTexture() {
  const { c, g } = canvas(128, 128);
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.35, "rgba(255,255,255,0.45)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return finish(c, { srgb: false });
}

/** Matatu side livery for the lower body (below the window band), 5.4 m x 1.55 m. */
export function liveryTexture(style: LiveryStyle, seed = 11) {
  const W = 1024;
  const H = 400;
  const { c, g } = canvas(W, H);
  const rng = createRng(seed);
  const [a1, a2, a3] = style.accents;
  g.fillStyle = style.base;
  g.fillRect(0, 0, W, H);
  // Patterns are authored for a band y = 150..400; stretch that band over the whole side.
  g.setTransform(1, 0, 0, 1.6, 0, -240);

  switch (style.pattern) {
    case "stripes":
      for (let i = 0; i < 14; i++) {
        g.fillStyle = [a1, a2, a3][i % 3]!;
        g.beginPath();
        const x = -200 + i * 70 + (i >= 7 ? 140 : 0);
        g.moveTo(x, H);
        g.lineTo(x + 260, 170);
        g.lineTo(x + 300, 170);
        g.lineTo(x + 40, H);
        g.fill();
      }
      g.fillStyle = a1;
      g.fillRect(0, 175, W, 10);
      break;
    case "graffiti":
      for (let i = 0; i < 70; i++) {
        g.fillStyle = [a1, a2, a3][i % 3]!;
        g.globalAlpha = 0.55 + rng() * 0.45;
        g.beginPath();
        g.ellipse(rng() * W, 150 + rng() * 260, 20 + rng() * 80, 10 + rng() * 40, rng() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      g.lineWidth = 7;
      for (let i = 0; i < 9; i++) {
        g.strokeStyle = [a2, a3, a1][i % 3]!;
        g.beginPath();
        let x = rng() * W;
        let y = 180 + rng() * 200;
        g.moveTo(x, y);
        for (let k = 0; k < 6; k++) {
          x += 30 + rng() * 50;
          y += (k % 2 ? -1 : 1) * (20 + rng() * 30);
          g.lineTo(x, y);
        }
        g.stroke();
      }
      break;
    case "shuka":
      for (let x = 0; x < W; x += 64) {
        g.fillStyle = a1;
        g.fillRect(x, 0, 22, H);
        g.fillStyle = a3;
        g.fillRect(x + 30, 0, 6, H);
      }
      for (let y = 160; y < H; y += 64) {
        g.globalAlpha = 0.7;
        g.fillStyle = a2;
        g.fillRect(0, y, W, 22);
        g.globalAlpha = 1;
        g.fillStyle = a3;
        g.fillRect(0, y + 30, W, 6);
      }
      break;
    case "waves":
      for (let b = 0; b < 5; b++) {
        g.strokeStyle = [a1, a2, a3][b % 3]!;
        g.lineWidth = 18;
        g.beginPath();
        for (let x = 0; x <= W; x += 8) g.lineTo(x, 210 + b * 38 + Math.sin(x / 70 + b) * 16);
        g.stroke();
      }
      break;
    case "kitenge":
      for (let y = 170; y < H + 40; y += 70) {
        for (let x = (y / 70) % 2 ? 35 : 0; x < W + 40; x += 70) {
          g.fillStyle = a1;
          g.beginPath();
          g.moveTo(x, y - 30);
          g.lineTo(x + 30, y);
          g.lineTo(x, y + 30);
          g.lineTo(x - 30, y);
          g.fill();
          g.fillStyle = a2;
          g.beginPath();
          g.arc(x, y, 13, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = a3;
          g.beginPath();
          g.arc(x, y, 5, 0, Math.PI * 2);
          g.fill();
        }
      }
      break;
    case "gold": {
      const grd = g.createLinearGradient(0, 160, 0, H);
      grd.addColorStop(0, a1);
      grd.addColorStop(0.5, a2);
      grd.addColorStop(1, a1);
      g.fillStyle = grd;
      g.fillRect(0, 170, W, H - 170);
      g.fillStyle = a3;
      for (let x = 0; x < W; x += 48) g.fillRect(x, 170, 3, H);
      break;
    }
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  // Every nganya is a rolling mural: spray-paint art over the base pattern.
  sprayArt(g, W, H, [a1, a2, a3, style.glow], rng, 1);
  // Chrome trim under the windows and along the sill, then the painted name.
  g.fillStyle = "rgba(255,255,255,0.85)";
  g.fillRect(0, 0, W, 10);
  g.fillRect(0, H - 14, W, 6);
  graffitiText(g, style.sideText, W / 2, H * 0.55, W - 140, 170, [a2, a1], -0.04);
  return finish(c);
}

/**
 * Spray-paint layer: soft aerosol clouds, splatter, drips, star bursts and a
 * few scribbled tags. `amount` scales how busy it is.
 */
export function sprayArt(g: CanvasRenderingContext2D, W: number, H: number, colors: string[], rng: () => number, amount: number) {
  const pick = () => colors[Math.floor(rng() * colors.length)]!;
  // Aerosol clouds.
  for (let i = 0; i < 26 * amount; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 30 + rng() * 110;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const col = pick();
    grd.addColorStop(0, col);
    grd.addColorStop(0.55, col + "aa");
    grd.addColorStop(1, col + "00");
    g.fillStyle = grd;
    g.globalAlpha = 0.45 + rng() * 0.35;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  // Splatter dots.
  for (let i = 0; i < 260 * amount; i++) {
    g.fillStyle = pick();
    g.beginPath();
    g.arc(rng() * W, rng() * H, 1 + rng() * 4, 0, Math.PI * 2);
    g.fill();
  }
  // Drips from the top edge of some clouds.
  for (let i = 0; i < 18 * amount; i++) {
    const x = rng() * W;
    const y = rng() * H * 0.6;
    const len = 20 + rng() * 70;
    g.fillStyle = pick();
    g.fillRect(x, y, 3 + rng() * 3, len);
    g.beginPath();
    g.arc(x + 3, y + len, 4, 0, Math.PI * 2);
    g.fill();
  }
  // Star bursts.
  for (let i = 0; i < 6 * amount; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const r = 14 + rng() * 26;
    g.fillStyle = pick();
    g.beginPath();
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const rr = k % 2 ? r * 0.4 : r;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
  }
  // Scribbled tags.
  g.lineCap = "round";
  g.lineJoin = "round";
  for (let i = 0; i < 7 * amount; i++) {
    g.strokeStyle = pick();
    g.lineWidth = 3 + rng() * 5;
    g.beginPath();
    let x = rng() * W;
    let y = rng() * H;
    g.moveTo(x, y);
    for (let k = 0; k < 8; k++) {
      const nx = x + 14 + rng() * 30;
      const ny = y + (rng() - 0.5) * 50;
      g.quadraticCurveTo(x + (rng() - 0.3) * 40, y - 30 + rng() * 60, nx, ny);
      x = nx;
      y = ny;
    }
    g.stroke();
  }
}

/** Bubble-letter graffiti lettering: fat black outline, white keyline, gradient fill, highlight. */
export function graffitiText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, fill: [string, string], tilt = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.font = `italic 900 ${size}px ${displayFont()}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  // 3D drop.
  g.fillStyle = "rgba(0,0,0,0.75)";
  g.fillText(text, size * 0.05, size * 0.07, maxW);
  g.strokeStyle = "#0a0a0a";
  g.lineWidth = size * 0.2;
  g.strokeText(text, 0, 0, maxW);
  g.strokeStyle = "#ffffff";
  g.lineWidth = size * 0.09;
  g.strokeText(text, 0, 0, maxW);
  const grd = g.createLinearGradient(0, -size / 2, 0, size / 2);
  grd.addColorStop(0, fill[0]);
  grd.addColorStop(1, fill[1]);
  g.fillStyle = grd;
  g.fillText(text, 0, 0, maxW);
  // Shine across the top of the letters.
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "rgba(255,255,255,0.28)";
  g.fillRect(-maxW / 2, -size / 2, maxW, size * 0.28);
  g.restore();
}

/** Matatu rear panel: a full mural with a crown, flag stripe, bubble-letter name and plate. */
export function rearTexture(style: LiveryStyle, seed = 5) {
  const W = 512;
  const H = 360;
  const { c, g } = canvas(W, H);
  const [a1, a2, a3] = style.accents;
  const rng = createRng(seed);
  g.fillStyle = style.base;
  g.fillRect(0, 0, W, H);
  sprayArt(g, W, H, [a1, a2, a3, style.glow], rng, 0.9);
  // Flag-colour stripe under the rear window.
  ["#111111", "#ffffff", "#b5121b", "#ffffff", "#0b7a3b"].forEach((col, i) => {
    g.fillStyle = col;
    g.fillRect(0, 8 + i * 7, W, i % 2 ? 3 : 7);
  });
  crown(g, W / 2, 92, 46, "#ffc928");
  graffitiText(g, style.sideText, W / 2, 198, W - 70, 104, ["#ffe46b", a1], -0.05);
  g.fillStyle = "#f2c230";
  g.beginPath();
  g.roundRect(W / 2 - 92, 286, 184, 52, 6);
  g.fill();
  g.strokeStyle = "#111";
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = "#111";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `700 40px ${displayFont()}`;
  g.fillText("UWJ 254", W / 2, 313);
  return finish(c);
}

/** Tinted rear window with a sticker strip across the top, as nganyas wear them. */
export function rearWindowTexture(style: LiveryStyle) {
  const W = 512;
  const H = 160;
  const { c, g } = canvas(W, H);
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, "#1a1428");
  grd.addColorStop(1, "#06070c");
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  // Seat-back silhouettes and a sheen.
  g.fillStyle = "rgba(0,0,0,0.5)";
  for (let x = 40; x < W; x += 110) g.fillRect(x, 80, 70, 80);
  g.fillStyle = "rgba(255,255,255,0.07)";
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(180, 0);
  g.lineTo(60, H);
  g.lineTo(0, H);
  g.fill();
  // Sticker strip.
  g.fillStyle = style.accents[0];
  g.fillRect(0, 0, W, 34);
  g.fillStyle = "#0a0a0a";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `italic 800 28px ${displayFont()}`;
  g.fillText("UWANJA · PLAY · CREATE · BELONG", W / 2, 18, W - 20);
  // Chrome frame.
  g.strokeStyle = "#c8ccd2";
  g.lineWidth = 6;
  g.strokeRect(3, 3, W - 6, H - 6);
  return finish(c);
}

function crown(g: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) {
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.moveTo(-s, s * 0.45);
  g.lineTo(-s, -s * 0.35);
  g.lineTo(-s * 0.5, s * 0.05);
  g.lineTo(0, -s * 0.6);
  g.lineTo(s * 0.5, s * 0.05);
  g.lineTo(s, -s * 0.35);
  g.lineTo(s, s * 0.45);
  g.closePath();
  g.lineJoin = "round";
  g.lineWidth = 10;
  g.strokeStyle = "#0a0a0a";
  g.stroke();
  const grd = g.createLinearGradient(0, -s * 0.6, 0, s * 0.45);
  grd.addColorStop(0, "#fff3a6");
  grd.addColorStop(1, color);
  g.fillStyle = grd;
  g.fill();
  g.fillStyle = "#b5121b";
  for (const px of [-0.5, 0, 0.5]) {
    g.beginPath();
    g.arc(px * s, s * 0.22, s * 0.1, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** Fictional roadside adverts. None of these are real brands. */
const ADS: { title: string; line: string; bg: [string, string]; fg: string }[] = [
  { title: "Chai Moto", line: "Hot chai, every stage", bg: ["#ff7a18", "#af002d"], fg: "#fff7e0" },
  { title: "Simu Poa", line: "Data ya kweli, bei poa", bg: ["#00c6a7", "#1e4d92"], fg: "#ffffff" },
  { title: "Jua Kali Motors", line: "Built in Nairobi", bg: ["#2a2a2a", "#5e5e5e"], fg: "#ffc928" },
  { title: "Uwanja", line: "Play · Create · Belong", bg: ["#3ee63a", "#0b6e35"], fg: "#04100f" },
  { title: "Mama Mboga Fresh", line: "Sukuma, nyanya, dhania", bg: ["#7bd15a", "#21623a"], fg: "#ffffff" },
  { title: "Savanna Radio 99.1", line: "Gengetone all night", bg: ["#7b2ff7", "#ff3b9e"], fg: "#ffffff" },
  { title: "Kenya Gaming Universe", line: "Uwanja · Cheza sasa", bg: ["#0b3d1f", "#3ee63a"], fg: "#ffffff" },
];

export const AD_COUNT = ADS.length;

export function billboardTexture(i: number) {
  const ad = ADS[i % ADS.length]!;
  const { c, g } = canvas(768, 320);
  const grd = g.createLinearGradient(0, 0, 768, 320);
  grd.addColorStop(0, ad.bg[0]);
  grd.addColorStop(1, ad.bg[1]);
  g.fillStyle = grd;
  g.fillRect(0, 0, 768, 320);
  g.fillStyle = "rgba(255,255,255,0.08)";
  for (let k = 0; k < 8; k++) g.fillRect(k * 110 - 60, 0, 40, 320);
  g.fillStyle = ad.fg;
  g.textBaseline = "alphabetic";
  g.font = `italic 800 118px ${displayFont()}`;
  g.fillText(ad.title, 36, 160, 700);
  g.font = `600 52px ${displayFont()}`;
  g.fillText(ad.line, 40, 250, 690);
  return finish(c);
}

/** Yellow and black chevron paint for the jersey barriers. */
export function hazardTexture(length: number) {
  const { c, g } = canvas(256, 64);
  g.fillStyle = "#f2c230";
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = "#151515";
  for (let x = -64; x < 256 + 64; x += 64) {
    g.beginPath();
    g.moveTo(x, 64);
    g.lineTo(x + 32, 0);
    g.lineTo(x + 64, 0);
    g.lineTo(x + 32, 64);
    g.fill();
  }
  // Grime along the bottom.
  const grd = g.createLinearGradient(0, 40, 0, 64);
  grd.addColorStop(0, "rgba(0,0,0,0)");
  grd.addColorStop(1, "rgba(0,0,0,0.45)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 64);
  return finish(c, { repeat: [length / 4, 1] });
}

/** Green overhead direction sign, white text with up arrows. */
export function directionSignTexture(lines: string[]) {
  const W = 640;
  const H = 120 + lines.length * 96;
  const { c, g } = canvas(W, H);
  g.fillStyle = "#0b6b3a";
  g.beginPath();
  g.roundRect(0, 0, W, H, 26);
  g.fill();
  g.strokeStyle = "#ffffff";
  g.lineWidth = 8;
  g.beginPath();
  g.roundRect(12, 12, W - 24, H - 24, 18);
  g.stroke();
  g.fillStyle = "#ffffff";
  g.textBaseline = "middle";
  g.font = `600 72px ${displayFont()}`;
  lines.forEach((t, i) => {
    const y = 60 + 48 + i * 96;
    g.textAlign = "left";
    g.fillText(t, 50, y, W - 170);
    // Arrow.
    g.beginPath();
    g.moveTo(W - 80, y - 34);
    g.lineTo(W - 108, y - 4);
    g.lineTo(W - 90, y - 4);
    g.lineTo(W - 90, y + 32);
    g.lineTo(W - 70, y + 32);
    g.lineTo(W - 70, y - 4);
    g.lineTo(W - 52, y - 4);
    g.closePath();
    g.fill();
  });
  return finish(c);
}

/** Shilling coin face: gold with a raised rim and "KSh". */
export function coinTexture() {
  const { c, g } = canvas(256, 256);
  const grd = g.createRadialGradient(100, 90, 10, 128, 128, 128);
  grd.addColorStop(0, "#fff3a0");
  grd.addColorStop(0.6, "#ffc928");
  grd.addColorStop(1, "#c77a00");
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "#a86200";
  g.lineWidth = 14;
  g.beginPath();
  g.arc(128, 128, 104, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = "#a86200";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `900 96px ${displayFont()}`;
  g.fillText("KSh", 128, 134, 190);
  return finish(c);
}

/** Round "passengers waiting" marker: two people in a blue disc. */
export function passengerIconTexture() {
  const { c, g } = canvas(256, 256);
  const grd = g.createRadialGradient(128, 128, 60, 128, 128, 128);
  grd.addColorStop(0, "#1f6fff");
  grd.addColorStop(0.8, "#1557d6");
  grd.addColorStop(1, "rgba(21,87,214,0)");
  g.fillStyle = grd;
  g.beginPath();
  g.arc(128, 128, 124, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#bfe3ff";
  g.lineWidth = 10;
  g.beginPath();
  g.arc(128, 128, 100, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = "#ffffff";
  for (const [x, s] of [[100, 1], [158, 0.85]] as const) {
    g.beginPath();
    g.arc(x, 100, 24 * s, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(x, 168, 40 * s, 36 * s, 0, Math.PI, 0);
    g.fill();
  }
  return finish(c);
}

/** Generic text plate (stage names, gate labels, banners). */
export function signTexture(text: string, opts: { bg?: string; fg?: string; sub?: string; w?: number; h?: number; border?: string } = {}) {
  const w = opts.w ?? 512;
  const h = opts.h ?? 128;
  const { c, g } = canvas(w, h);
  g.fillStyle = opts.bg ?? "#0c3b1f";
  g.fillRect(0, 0, w, h);
  if (opts.border) {
    g.strokeStyle = opts.border;
    g.lineWidth = 10;
    g.strokeRect(5, 5, w - 10, h - 10);
  }
  g.fillStyle = opts.fg ?? "#ffffff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `800 ${Math.round(h * (opts.sub ? 0.44 : 0.6))}px ${displayFont()}`;
  g.fillText(text, w / 2, opts.sub ? h * 0.38 : h / 2, w - 30);
  if (opts.sub) {
    g.font = `600 ${Math.round(h * 0.24)}px ${displayFont()}`;
    g.globalAlpha = 0.85;
    g.fillText(opts.sub, w / 2, h * 0.76, w - 30);
  }
  return finish(c);
}

/** Orange chevrons painted across the road in drift zones. */
export function chevronTexture() {
  const { c, g } = canvas(256, 256);
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = "#ff8a1f";
  for (const y of [40, 168]) {
    g.beginPath();
    g.moveTo(20, y + 60);
    g.lineTo(128, y);
    g.lineTo(236, y + 60);
    g.lineTo(236, y + 92);
    g.lineTo(128, y + 32);
    g.lineTo(20, y + 92);
    g.fill();
  }
  return finish(c, { repeat: [1, 1] });
}

/** Black-and-white checker for the finish gantry. */
export function checkerTexture() {
  const { c, g } = canvas(256, 64);
  for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) {
    g.fillStyle = (x + y) % 2 ? "#111" : "#f4f4f4";
    g.fillRect(x * 16, y * 16, 16, 16);
  }
  const t = finish(c);
  t.magFilter = THREE.NearestFilter;
  return t;
}

/** Name tag for ghost players. */
export function nameTagTexture(name: string, color: string) {
  const { c, g } = canvas(256, 64);
  g.fillStyle = "rgba(4,16,15,0.75)";
  g.beginPath();
  g.roundRect(2, 6, 252, 52, 26);
  g.fill();
  g.fillStyle = color;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `700 34px ${displayFont()}`;
  g.fillText(name, 128, 33, 230);
  return finish(c);
}
