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
  // Chrome trim under the windows and along the sill, then the painted name.
  g.fillStyle = "rgba(255,255,255,0.85)";
  g.fillRect(0, 0, W, 10);
  g.fillRect(0, H - 14, W, 6);
  g.font = `italic 800 150px ${displayFont()}`;
  g.textBaseline = "middle";
  g.textAlign = "center";
  g.lineWidth = 16;
  g.strokeStyle = "rgba(0,0,0,0.85)";
  g.strokeText(style.sideText, W / 2, H * 0.54, W - 120);
  g.fillStyle = "#ffffff";
  g.fillText(style.sideText, W / 2, H * 0.54, W - 120);
  return finish(c);
}

/** Matatu rear panel: accent chevrons, the name, and a plate-style tag. */
export function rearTexture(style: LiveryStyle) {
  const W = 512;
  const H = 360;
  const { c, g } = canvas(W, H);
  const [a1, a2, a3] = style.accents;
  g.fillStyle = style.base;
  g.fillRect(0, 0, W, H);
  [a1, a2, a3].forEach((col, i) => {
    g.fillStyle = col;
    g.fillRect(0, 40 + i * 26, W, 14);
  });
  g.fillStyle = "#ffffff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `italic 800 96px ${displayFont()}`;
  g.lineWidth = 10;
  g.strokeStyle = "rgba(0,0,0,0.8)";
  g.strokeText(style.sideText, W / 2, 205, W - 140);
  g.fillText(style.sideText, W / 2, 205, W - 140);
  g.fillStyle = "#f2c230";
  g.fillRect(W / 2 - 90, 280, 180, 52);
  g.fillStyle = "#111";
  g.font = `700 40px ${displayFont()}`;
  g.fillText("UWJ 254", W / 2, 307);
  return finish(c);
}

/** Fictional roadside adverts. None of these are real brands. */
const ADS: { title: string; line: string; bg: [string, string]; fg: string }[] = [
  { title: "Chai Moto", line: "Hot chai, every stage", bg: ["#ff7a18", "#af002d"], fg: "#fff7e0" },
  { title: "Simu Poa", line: "Data ya kweli, bei poa", bg: ["#00c6a7", "#1e4d92"], fg: "#ffffff" },
  { title: "Jua Kali Motors", line: "Built in Nairobi", bg: ["#2a2a2a", "#5e5e5e"], fg: "#ffc928" },
  { title: "Uwanja", line: "Play · Create · Belong", bg: ["#3ee63a", "#0b6e35"], fg: "#04100f" },
  { title: "Mama Mboga Fresh", line: "Sukuma, nyanya, dhania", bg: ["#7bd15a", "#21623a"], fg: "#ffffff" },
  { title: "Savanna Radio 99.1", line: "Gengetone all night", bg: ["#7b2ff7", "#ff3b9e"], fg: "#ffffff" },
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
