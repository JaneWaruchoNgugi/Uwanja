"use client";

import * as THREE from "three";
import { createRng } from "@uwanja/game-sdk";
import type { LiveryStyle } from "@uwanja/economy";
import { displayFont, graffitiText, sprayArt } from "../environments/textures";
import { doorRect, type BodySpec } from "./bodies";
import { drawWrap, drawWrapHeadline, type WrapCanvas } from "./showroomWraps";

/**
 * Nganya art, drawn on canvases at load time from the livery's style data:
 * paint, murals, sticker bombing, cartoon characters, bubble lettering,
 * tinted windows and chrome trim. Nothing is downloaded and nothing copies a
 * real vehicle's artwork.
 */

type G = CanvasRenderingContext2D;

/** How much detail a livery gets, from its features (standard 0 … legendary 3). */
export function detailLevel(style: LiveryStyle): 0 | 1 | 2 | 3 {
  if (style.emojiVisor || style.lightBars) return 3;
  if ((style.mural && style.mural !== "none") || style.sound || style.rims === "chrome") return 2;
  if (style.bodyKit) return 1;
  return 0;
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, g: c.getContext("2d")! };
}

function texture(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

const pick = <T,>(rng: () => number, a: readonly T[]) => a[Math.floor(rng() * a.length)]!;

// ----------------------------------------------------------------- side

/**
 * One side of the body. The texture spans the profile's bounding box
 * (length × height in metres), so UVs are profile coordinates divided by
 * those. `mirror` draws the left side, where the nose is on the left.
 */
export function sideTexture(style: LiveryStyle, body: BodySpec, mirror: boolean, seed: number) {
  const PPM = 200; // pixels per metre
  const W = Math.round(body.length * PPM);
  const H = Math.round(body.height * PPM);
  const { c, g } = canvas(W, H);
  const rng = createRng(seed * 7919 + (mirror ? 3 : 1));
  const X = (u: number) => (mirror ? body.length - u : u) * PPM;
  const Y = (v: number) => (body.height - v) * PPM;
  const rect = (u0: number, u1: number, v0: number, v1: number) => {
    const a = X(u0);
    const b = X(u1);
    return [Math.min(a, b), Y(v1), Math.abs(b - a), Y(v0) - Y(v1)] as const;
  };
  const level = detailLevel(style);
  const [a1, a2, a3] = style.accents;
  const beltV = body.windows[0]!.v0 - 0.06;

  // 1. Paint: flat for everyday matatus, candy gradient from rare up.
  if (level === 0) {
    g.fillStyle = style.base;
  } else {
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, shade(style.base, 0.25));
    grd.addColorStop(0.55, style.base);
    grd.addColorStop(1, shade(style.base, -0.35));
    g.fillStyle = grd;
  }
  g.fillRect(0, 0, W, H);

  // 2–3. Showroom skins paint the whole body; the others get a pattern and wrap art.
  const wrapCanvas: WrapCanvas = { g, W, H, beltY: Y(beltV), floorY: Y(body.floor), at: (f) => X(f * body.length), mirror, rng };
  const headline = style.wrap ? drawWrap(wrapCanvas, style.wrap, style) : null;
  if (!style.wrap) {
    g.save();
    g.beginPath();
    g.rect(0, Y(beltV), W, H);
    g.clip();
    drawPattern(g, style, W, Y(beltV), H, rng, level);
    g.restore();

    if (level >= 1) sprayArt(g, W, H, [a1, a2, a3, style.glow], rng, level === 1 ? 0.35 : 0.7);
    if (style.mural === "portraits") drawPortraits(g, style, body, X, Y, rng);
    if (style.mural === "stickers") drawStickerBomb(g, 0, Y(beltV) - 6, W, 0, rng, 0.5);
    if (style.mural === "cartoons") drawCartoons(g, style, body, X, Y, rng);
  }

  // 4. Windows: tinted glass with seat backs and a sheen; murals carry over at low alpha (perforated film).
  for (const w of body.windows) {
    const [x, y, ww, hh] = rect(w.u0, w.u1, w.v0, w.v1);
    g.save();
    g.beginPath();
    g.roundRect(x, y, ww, hh, 12);
    g.clip();
    const glass = g.createLinearGradient(0, y, 0, y + hh);
    glass.addColorStop(0, "#273040");
    glass.addColorStop(1, "#07090f");
    g.globalAlpha = level >= 2 ? 0.82 : 0.97;
    g.fillStyle = glass;
    g.fillRect(x, y, ww, hh);
    g.globalAlpha = 1;
    g.fillStyle = "rgba(0,0,0,0.45)";
    for (let k = 0; k < 2; k++) g.fillRect(x + ww * (0.18 + k * 0.42), y + hh * 0.45, ww * 0.26, hh * 0.6);
    g.fillStyle = "rgba(255,255,255,0.1)";
    g.beginPath();
    g.moveTo(x + ww * 0.1, y);
    g.lineTo(x + ww * 0.45, y);
    g.lineTo(x + ww * 0.2, y + hh);
    g.lineTo(x - ww * 0.15, y + hh);
    g.fill();
    g.restore();
    g.strokeStyle = level >= 2 ? "#d9dde3" : "#1a1a1a";
    g.lineWidth = 5;
    g.beginPath();
    g.roundRect(x, y, ww, hh, 12);
    g.stroke();
  }

  // 5. Chrome belt line and sill, door seams, handle, fuel cap.
  g.fillStyle = level >= 2 ? "#e9edf2" : "rgba(255,255,255,0.55)";
  g.fillRect(0, Y(beltV) - 4, W, 8);
  g.fillRect(0, Y(body.floor + 0.08) - 3, W, 6);
  g.strokeStyle = "rgba(0,0,0,0.35)";
  g.lineWidth = 3;
  const dr = doorRect(body);
  const door = [dr.u0, dr.u1];
  for (const u of door) {
    g.beginPath();
    g.moveTo(X(u), Y(dr.v0));
    g.lineTo(X(u), Y(dr.v1));
    g.stroke();
  }
  g.fillStyle = "#1b1b1b";
  g.fillRect(X(door[0]! + 0.1) - (mirror ? 50 : 0), Y(beltV - 0.12), 50, 12);

  // 6. Name in bubble letters, tagline, route plate.
  const nameV = (beltV + body.floor) / 2 + 0.04;
  const size = Math.min((beltV - body.floor) * PPM * 0.72, 210);
  const midU = body.length * (body.kind === "bus" ? 0.45 : 0.42);
  if (style.wrap) {
    if (headline) drawWrapHeadline(wrapCanvas, style.sideText, headline, size * 1.08);
  } else if (level === 0) {
    g.font = `italic 800 ${size}px ${displayFont()}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 12;
    g.strokeStyle = "rgba(0,0,0,0.85)";
    g.strokeText(style.sideText, X(midU), Y(nameV), W * 0.6);
    g.fillStyle = "#ffffff";
    g.fillText(style.sideText, X(midU), Y(nameV), W * 0.6);
  } else {
    graffitiText(g, style.sideText, X(midU), Y(nameV), W * 0.66, size, [level >= 2 ? "#fff36b" : "#ffffff", level >= 2 ? a1 : a2], mirror ? 0.04 : -0.04);
  }
  if (style.tagline) {
    g.font = `italic 700 ${Math.round(size * 0.24)}px ${displayFont()}`;
    g.textAlign = "center";
    g.fillStyle = "#ffffff";
    g.strokeStyle = "rgba(0,0,0,0.8)";
    g.lineWidth = 5;
    const ty = Y(body.floor + 0.16);
    g.strokeText(style.tagline, X(midU), ty, W * 0.5);
    g.fillText(style.tagline, X(midU), ty, W * 0.5);
  }
  // Sacco plate and route number by the door, as every matatu carries.
  const pu = body.kind === "van" ? 3.6 : 6.25;
  g.fillStyle = "#ffd21f";
  g.fillRect(X(pu) - (mirror ? 120 : 0), Y(beltV - 0.05), 120, 44);
  g.fillStyle = "#111";
  g.font = `800 30px ${displayFont()}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(`UWANJA SACCO`, X(pu) + (mirror ? -60 : 60), Y(beltV - 0.05) + 22, 112);

  return texture(c);
}

function drawPattern(g: G, style: LiveryStyle, W: number, top: number, H: number, rng: () => number, level: number) {
  const [a1, a2, a3] = style.accents;
  const band = H - top;
  switch (style.pattern) {
    case "stripes":
      // Everyday matatu: straight route stripes along the side.
      [a1, a2, a3].forEach((col, i) => {
        g.fillStyle = col;
        g.fillRect(0, top + band * (0.12 + i * 0.1), W, band * 0.05);
      });
      break;
    case "waves":
      for (let b = 0; b < 4; b++) {
        g.strokeStyle = [a1, a2, a3][b % 3]!;
        g.lineWidth = band * 0.06;
        g.beginPath();
        for (let x = 0; x <= W; x += 10) g.lineTo(x, top + band * (0.55 + b * 0.1) + Math.sin(x / 90 + b) * band * 0.06);
        g.stroke();
      }
      // Acacia silhouettes.
      g.fillStyle = a1;
      for (let k = 0; k < 3; k++) {
        const x = W * (0.15 + k * 0.35);
        g.fillRect(x - 4, top + band * 0.55, 8, band * 0.35);
        g.beginPath();
        g.ellipse(x, top + band * 0.52, band * 0.3, band * 0.07, 0, 0, Math.PI * 2);
        g.fill();
      }
      break;
    case "shuka":
      for (let x = 0; x < W; x += 70) {
        g.globalAlpha = 0.85;
        g.fillStyle = a1;
        g.fillRect(x, 0, 24, H);
        g.fillStyle = a2;
        g.fillRect(x + 34, 0, 6, H);
      }
      for (let y = top; y < H; y += 70) {
        g.fillStyle = a1;
        g.fillRect(0, y, W, 24);
        g.fillStyle = a3;
        g.fillRect(0, y + 34, W, 6);
      }
      g.globalAlpha = 1;
      break;
    case "kitenge":
      for (let y = top - 40; y < H + 40; y += 72) {
        for (let x = ((y / 72) | 0) % 2 ? 36 : 0; x < W + 40; x += 72) {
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
      const grd = g.createLinearGradient(0, top, 0, H);
      grd.addColorStop(0, a1);
      grd.addColorStop(0.5, a2);
      grd.addColorStop(1, a1);
      g.fillStyle = grd;
      g.fillRect(0, top + band * 0.08, W, band);
      g.fillStyle = a3;
      for (let x = 0; x < W; x += 46) g.fillRect(x, top + band * 0.08, 3, band);
      break;
    }
    case "graffiti":
    default: {
      // Diagonal chevron flashes like a racing wrap.
      for (let i = 0; i < 6; i++) {
        g.fillStyle = [a1, a2, a3][i % 3]!;
        g.globalAlpha = 0.85;
        const x = W * (0.05 + i * 0.17) + rng() * 30;
        g.beginPath();
        g.moveTo(x, H);
        g.lineTo(x + band * 0.7, top);
        g.lineTo(x + band * 0.7 + 40, top);
        g.lineTo(x + 40, H);
        g.fill();
      }
      g.globalAlpha = 1;
      if (level >= 1) {
        g.fillStyle = a2;
        g.fillRect(0, top + band * 0.04, W, band * 0.04);
      }
    }
  }
}

/** Big painted faces in a single tint, the way airbrush artists do them. */
function drawPortraits(g: G, style: LiveryStyle, body: BodySpec, X: (u: number) => number, Y: (v: number) => number, rng: () => number) {
  const faces = body.kind === "bus" ? [1.3, 3.7, 6.1] : [0.9, 3.95];
  faces.forEach((u, i) => {
    const h = (body.height - body.floor) * 200 * 0.78;
    const cx = X(u);
    const cy = Y(body.floor + (body.height - body.floor) * 0.5);
    portrait(g, cx, cy, h, i % 2 ? style.accents[0] : "#2a6dff", rng, i % 2 === 1);
  });
}

function portrait(g: G, cx: number, cy: number, h: number, tint: string, rng: () => number, flip: boolean) {
  g.save();
  g.translate(cx, cy);
  if (flip) g.scale(-1, 1);
  const w = h * 0.62;
  // Shoulders and neck.
  g.fillStyle = shade(tint, -0.55);
  g.beginPath();
  g.ellipse(0, h * 0.52, w * 0.9, h * 0.22, 0, Math.PI, 0);
  g.fill();
  g.fillRect(-w * 0.16, h * 0.1, w * 0.32, h * 0.3);
  // Head with airbrushed shading.
  const grd = g.createRadialGradient(-w * 0.15, -h * 0.12, h * 0.05, 0, 0, h * 0.42);
  grd.addColorStop(0, shade(tint, 0.55));
  grd.addColorStop(0.55, tint);
  grd.addColorStop(1, shade(tint, -0.6));
  g.fillStyle = grd;
  g.beginPath();
  g.ellipse(0, -h * 0.05, w * 0.36, h * 0.33, 0, 0, Math.PI * 2);
  g.fill();
  // Hair: an afro of overlapping curls, or braids swept back.
  g.fillStyle = shade(tint, -0.75);
  if (rng() < 0.5) {
    for (let k = 0; k < 26; k++) {
      const a = Math.PI * (0.95 + rng() * 1.1);
      const r = h * (0.32 + rng() * 0.08);
      g.beginPath();
      g.arc(Math.cos(a) * r * 0.9, -h * 0.12 + Math.sin(a) * r, h * (0.07 + rng() * 0.05), 0, Math.PI * 2);
      g.fill();
    }
  } else {
    for (let k = 0; k < 9; k++) {
      g.lineWidth = h * 0.035;
      g.strokeStyle = shade(tint, -0.75);
      g.beginPath();
      g.moveTo(-w * 0.32 + k * w * 0.07, -h * 0.34);
      g.quadraticCurveTo(w * 0.1 + k * 6, -h * 0.5, w * 0.5, -h * 0.05 + k * h * 0.035);
      g.stroke();
    }
  }
  // Features, eyes closed in calm profile-ish three-quarter.
  g.strokeStyle = shade(tint, -0.7);
  g.lineWidth = h * 0.018;
  g.lineCap = "round";
  for (const ex of [-0.14, 0.1]) {
    g.beginPath();
    g.arc(w * ex, -h * 0.06, w * 0.06, 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(-w * 0.01, -h * 0.02);
  g.quadraticCurveTo(w * 0.05, h * 0.06, -w * 0.04, h * 0.08);
  g.stroke();
  g.fillStyle = shade(tint, -0.45);
  g.beginPath();
  g.ellipse(-w * 0.02, h * 0.15, w * 0.1, h * 0.03, 0, 0, Math.PI * 2);
  g.fill();
  // Highlight rim light.
  g.strokeStyle = "rgba(255,255,255,0.55)";
  g.lineWidth = h * 0.012;
  g.beginPath();
  g.ellipse(0, -h * 0.05, w * 0.37, h * 0.34, 0, -0.9 * Math.PI, -0.45 * Math.PI);
  g.stroke();
  g.restore();
}

const STICKER_WORDS = ["254", "NRB", "TRU", "VIBE", "SHEN", "MTAA", "BEAT", "OG", "FLY", "BOSS", "KE", "DOPE"];
const STICKER_COLS = ["#ff3d57", "#ffd21f", "#2bff88", "#3ad7ff", "#ff6ad5", "#ffffff", "#ff8a1f", "#7b2ff7"];

/** Sticker bombing: overlapping labels, badges and smileys. */
export function drawStickerBomb(g: G, x0: number, y0: number, w: number, h: number, rng: () => number, density = 1) {
  const area = h > 0 ? { x0, y0, w, h } : { x0, y0: y0 - 160, w, h: 160 };
  const n = Math.round(((area.w * area.h) / 2600) * density);
  for (let i = 0; i < n; i++) {
    const x = area.x0 + rng() * area.w;
    const y = area.y0 + rng() * area.h;
    const s = 18 + rng() * 34;
    g.save();
    g.translate(x, y);
    g.rotate((rng() - 0.5) * 0.9);
    const col = pick(rng, STICKER_COLS);
    const kind = rng();
    g.lineWidth = 3;
    g.strokeStyle = "#ffffff";
    if (kind < 0.3) {
      g.fillStyle = col;
      g.beginPath();
      g.roundRect(-s, -s * 0.5, s * 2, s, s * 0.2);
      g.fill();
      g.stroke();
      g.fillStyle = col === "#ffffff" || col === "#ffd21f" ? "#111" : "#fff";
      g.font = `900 ${Math.round(s * 0.62)}px ${displayFont()}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(pick(rng, STICKER_WORDS), 0, 2, s * 1.8);
    } else if (kind < 0.55) {
      smiley(g, 0, 0, s * 0.6, rng);
    } else if (kind < 0.75) {
      g.fillStyle = col;
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
        const r = k % 2 ? s * 0.3 : s * 0.7;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      g.stroke();
    } else {
      // Little flag-stripe badge.
      ["#111", "#b5121b", "#0b7a3b"].forEach((c, k) => {
        g.fillStyle = c;
        g.fillRect(-s * 0.7, -s * 0.45 + k * s * 0.3, s * 1.4, s * 0.3);
      });
      g.strokeRect(-s * 0.7, -s * 0.45, s * 1.4, s * 0.9);
    }
    g.restore();
  }
}

/** Cartoon characters with outlines, the full-mural style of the big nganyas. */
function drawCartoons(g: G, style: LiveryStyle, body: BodySpec, X: (u: number) => number, Y: (v: number) => number, rng: () => number) {
  const n = body.kind === "bus" ? 5 : 3;
  for (let i = 0; i < n; i++) {
    const u = body.length * (0.12 + (i / (n - 1 || 1)) * 0.76);
    const v = body.floor + (body.height - body.floor) * (0.32 + rng() * 0.25);
    const s = (body.height - body.floor) * 200 * (0.22 + rng() * 0.1);
    cartoon(g, X(u), Y(v), s, [style.accents[0], style.accents[1], style.accents[2]][i % 3]!, rng);
  }
}

function cartoon(g: G, x: number, y: number, s: number, col: string, rng: () => number) {
  g.save();
  g.translate(x, y);
  g.lineWidth = s * 0.08;
  g.strokeStyle = "#0a0a0a";
  // Body.
  g.fillStyle = shade(col, -0.25);
  g.beginPath();
  g.roundRect(-s * 0.55, s * 0.45, s * 1.1, s * 0.9, s * 0.3);
  g.fill();
  g.stroke();
  // Head.
  g.fillStyle = col;
  g.beginPath();
  g.arc(0, 0, s * 0.62, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  // Eyes.
  for (const ex of [-0.22, 0.22]) {
    g.fillStyle = "#fff";
    g.beginPath();
    g.ellipse(ex * s, -s * 0.08, s * 0.17, s * 0.22, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = "#111";
    g.beginPath();
    g.arc(ex * s + s * 0.04, -s * 0.04, s * 0.07, 0, Math.PI * 2);
    g.fill();
  }
  // Grin.
  g.fillStyle = "#3a0a0a";
  g.beginPath();
  g.arc(0, s * 0.2, s * 0.25, 0.1 * Math.PI, 0.9 * Math.PI);
  g.closePath();
  g.fill();
  g.stroke();
  // Cap or crown.
  if (rng() < 0.5) {
    g.fillStyle = "#111";
    g.beginPath();
    g.arc(0, -s * 0.35, s * 0.5, Math.PI, 0);
    g.fill();
    g.fillRect(0, -s * 0.4, s * 0.85, s * 0.12);
  } else {
    g.fillStyle = "#ffd21f";
    g.beginPath();
    g.moveTo(-s * 0.4, -s * 0.5);
    g.lineTo(-s * 0.4, -s * 0.9);
    g.lineTo(-s * 0.15, -s * 0.65);
    g.lineTo(0, -s * 1.0);
    g.lineTo(s * 0.15, -s * 0.65);
    g.lineTo(s * 0.4, -s * 0.9);
    g.lineTo(s * 0.4, -s * 0.5);
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.restore();
}

function smiley(g: G, x: number, y: number, r: number, rng: () => number) {
  g.save();
  g.translate(x, y);
  g.fillStyle = "#ffd21f";
  g.strokeStyle = "#b8860b";
  g.lineWidth = r * 0.12;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = "#3a2500";
  const mood = Math.floor(rng() * 4);
  if (mood === 1) {
    // Heart eyes.
    g.fillStyle = "#ff2a5a";
    for (const ex of [-0.35, 0.35]) {
      g.beginPath();
      g.arc(ex * r - r * 0.09, -r * 0.2, r * 0.13, 0, Math.PI * 2);
      g.arc(ex * r + r * 0.09, -r * 0.2, r * 0.13, 0, Math.PI * 2);
      g.moveTo(ex * r - r * 0.22, -r * 0.15);
      g.lineTo(ex * r, r * 0.08);
      g.lineTo(ex * r + r * 0.22, -r * 0.15);
      g.fill();
    }
  } else if (mood === 2) {
    // Shades.
    g.fillStyle = "#111";
    g.fillRect(-r * 0.7, -r * 0.35, r * 1.4, r * 0.3);
  } else {
    for (const ex of [-0.33, 0.33]) {
      g.beginPath();
      g.ellipse(ex * r, -r * 0.2, r * 0.11, r * (mood === 3 ? 0.04 : 0.17), 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.strokeStyle = "#3a2500";
  g.lineWidth = r * 0.12;
  g.beginPath();
  if (mood === 3) g.arc(0, r * 0.55, r * 0.35, 1.15 * Math.PI, 1.85 * Math.PI);
  else g.arc(0, r * 0.05, r * 0.5, 0.15 * Math.PI, 0.85 * Math.PI);
  g.stroke();
  g.restore();
}

// ----------------------------------------------------------------- rear

/** Rear panel across the width: window with a sticker strip, name, chevron panels, plate. */
export function rearTexture(style: LiveryStyle, body: BodySpec, seed: number) {
  const PPM = 220;
  const W = Math.round(body.width * PPM);
  const H = Math.round((body.height - body.floor) * PPM);
  const { c, g } = canvas(W, H);
  const rng = createRng(seed * 131 + 7);
  const level = detailLevel(style);
  const Y = (v: number) => (body.height - v) * PPM;
  const [a1, a2, a3] = style.accents;

  g.fillStyle = style.base;
  g.fillRect(0, 0, W, H);
  if (style.wrap) {
    drawWrap({ g, W, H, beltY: Y(body.rearWindow.v0), floorY: H, at: (f) => f * W, mirror: false, rng, rear: true }, style.wrap, style);
  } else if (level >= 1) sprayArt(g, W, H, [a1, a2, a3, style.glow], rng, level === 1 ? 0.3 : 0.6);
  else {
    [a1, a2, a3].forEach((col, i) => {
      g.fillStyle = col;
      g.fillRect(0, Y(body.rearWindow.v0) + 30 + i * 22, W, 10);
    });
  }

  // Rear window.
  const wy0 = Y(body.rearWindow.v1);
  const wy1 = Y(body.rearWindow.v0);
  const wx = W * 0.07;
  g.save();
  g.beginPath();
  g.roundRect(wx, wy0, W - wx * 2, wy1 - wy0, 14);
  g.clip();
  const glass = g.createLinearGradient(0, wy0, 0, wy1);
  glass.addColorStop(0, "#2a3242");
  glass.addColorStop(1, "#07090f");
  g.fillStyle = glass;
  g.fillRect(0, wy0, W, wy1 - wy0);
  if (level >= 2 || style.mural === "stickers") drawStickerBomb(g, wx, wy1 - (wy1 - wy0) * 0.42, W - wx * 2, (wy1 - wy0) * 0.42, rng, 1.6);
  g.fillStyle = "rgba(255,255,255,0.08)";
  g.fillRect(wx, wy0, (W - wx * 2) * 0.3, wy1 - wy0);
  g.restore();
  g.strokeStyle = level >= 2 ? "#dfe3e8" : "#111";
  g.lineWidth = 6;
  g.beginPath();
  g.roundRect(wx, wy0, W - wx * 2, wy1 - wy0, 14);
  g.stroke();
  // Top sticker strip on the glass.
  g.fillStyle = a1;
  g.fillRect(wx, wy0, W - wx * 2, 26);
  g.fillStyle = "#111";
  g.font = `italic 800 20px ${displayFont()}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("UWANJA · PLAY · CREATE · BELONG", W / 2, wy0 + 14, W - wx * 2 - 10);

  // Crown and name.
  if (level >= 1) crown(g, W / 2, wy1 + 44, 34, "#ffc928");
  const nameY = wy1 + (H - wy1) * (level >= 1 ? 0.48 : 0.36);
  if (level === 0) {
    g.font = `italic 800 ${Math.round(W * 0.15)}px ${displayFont()}`;
    g.fillStyle = "#fff";
    g.strokeStyle = "#111";
    g.lineWidth = 8;
    g.strokeText(style.sideText, W / 2, nameY, W * 0.8);
    g.fillText(style.sideText, W / 2, nameY, W * 0.8);
  } else {
    graffitiText(g, style.sideText, W / 2, nameY, W * 0.86, Math.round(W * 0.2), ["#fff36b", a1], -0.05);
  }

  // Hazard chevron panels either side of the plate.
  const py = H - 78;
  for (const sx of [0.12, 0.76]) {
    g.save();
    g.beginPath();
    g.rect(W * sx, py - 6, W * 0.12, 64);
    g.clip();
    g.fillStyle = "#f2c230";
    g.fillRect(W * sx, py - 6, W * 0.12, 64);
    g.fillStyle = "#c8102e";
    for (let k = -2; k < 6; k++) {
      g.beginPath();
      g.moveTo(W * sx + k * 22, py + 58);
      g.lineTo(W * sx + k * 22 + 30, py - 6);
      g.lineTo(W * sx + k * 22 + 42, py - 6);
      g.lineTo(W * sx + k * 22 + 12, py + 58);
      g.fill();
    }
    g.restore();
  }
  // Plate.
  g.fillStyle = "#ffd21f";
  g.beginPath();
  g.roundRect(W / 2 - 74, py, 148, 52, 6);
  g.fill();
  g.strokeStyle = "#111";
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = "#111";
  g.font = `800 34px ${displayFont()}`;
  g.fillText("KUW 254", W / 2, py + 27, 136);
  return texture(c);
}

function crown(g: G, x: number, y: number, s: number, color: string) {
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
  g.lineWidth = 8;
  g.strokeStyle = "#0a0a0a";
  g.stroke();
  const grd = g.createLinearGradient(0, -s * 0.6, 0, s * 0.45);
  grd.addColorStop(0, "#fff3a6");
  grd.addColorStop(1, color);
  g.fillStyle = grd;
  g.fill();
  g.restore();
}

// ----------------------------------------------------------------- front

/** The nose below the windscreen: chrome grille, badge, plate. */
export function noseTexture(style: LiveryStyle, body: BodySpec) {
  const PPM = 220;
  const W = Math.round(body.width * PPM);
  const H = Math.round((body.nose.v1 - body.nose.v0) * PPM);
  const { c, g } = canvas(W, H);
  const level = detailLevel(style);
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, shade(style.base, 0.2));
  grd.addColorStop(1, shade(style.base, -0.3));
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  // Grille: chrome slats.
  const gx = W * 0.27;
  const gw = W * 0.46;
  const gy = H * 0.12;
  const gh = H * 0.42;
  g.fillStyle = "#15171c";
  g.beginPath();
  g.roundRect(gx, gy, gw, gh, 12);
  g.fill();
  g.fillStyle = level >= 2 ? "#e9edf2" : "#9aa0a8";
  for (let k = 0; k < 5; k++) g.fillRect(gx + 8, gy + 8 + k * (gh / 5), gw - 16, gh / 12);
  g.strokeStyle = "#e9edf2";
  g.lineWidth = 6;
  g.beginPath();
  g.roundRect(gx, gy, gw, gh, 12);
  g.stroke();
  // Name strip across the nose.
  g.fillStyle = style.accents[0];
  g.fillRect(0, H * 0.6, W, H * 0.1);
  g.fillStyle = "#0a0a0a";
  g.font = `italic 900 ${Math.round(H * 0.09)}px ${displayFont()}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(style.sideText, W / 2, H * 0.655, W * 0.9);
  // Plate.
  g.fillStyle = "#f4f4f4";
  g.beginPath();
  g.roundRect(W / 2 - 70, H * 0.76, 140, H * 0.16, 5);
  g.fill();
  g.fillStyle = "#111";
  g.font = `800 ${Math.round(H * 0.11)}px ${displayFont()}`;
  g.fillText("KUW 254", W / 2, H * 0.84, 130);
  return texture(c);
}

/** Sticker strip along the top of the windscreen, with the matatu's name. */
export function windscreenStripTexture(style: LiveryStyle) {
  const { c, g } = canvas(512, 64);
  if (style.visorText) {
    // Dark tint band with the name lit in yellow, like the showroom matatus.
    g.fillStyle = "#07080c";
    g.fillRect(0, 0, 512, 64);
    g.font = `italic 900 48px ${displayFont()}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "#ffd21f";
    g.shadowBlur = 14;
    g.fillStyle = "#ffe14a";
    g.fillText(style.visorText, 256, 35, 470);
    g.shadowBlur = 0;
    return texture(c);
  }
  const grd = g.createLinearGradient(0, 0, 512, 0);
  grd.addColorStop(0, style.accents[0]);
  grd.addColorStop(1, style.accents[1]);
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 64);
  g.fillStyle = "#0a0a0a";
  g.font = `italic 900 44px ${displayFont()}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(style.sideText, 256, 34, 480);
  return texture(c);
}

/**
 * What you see through the open sliding door: the step, the rows of seats in
 * the livery's accent colour, a grab pole and the LED ceiling strip every
 * nganya has. Drawn with the nose on the left, like the kerbside skin.
 */
export function doorwayTexture(style: LiveryStyle) {
  const W = 256;
  const H = 256;
  const { c, g } = canvas(W, H);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#15121c");
  bg.addColorStop(0.55, "#0c0b10");
  bg.addColorStop(1, "#050507");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // Ceiling LED strip and its glow on the roof lining.
  const glow = g.createLinearGradient(0, 0, 0, 70);
  glow.addColorStop(0, style.glow);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  g.globalAlpha = 0.55;
  g.fillStyle = glow;
  g.fillRect(0, 0, W, 70);
  g.globalAlpha = 1;
  g.fillStyle = style.glow;
  g.fillRect(0, 6, W, 7);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 8, W, 2);
  // Far-side windows, tinted.
  g.fillStyle = "rgba(90,110,150,0.35)";
  g.fillRect(8, 30, W - 16, 52);
  // Seat backs: two rows, the nearer one larger.
  const seat = style.accents[0];
  for (const [y, h, n] of [
    [78, 70, 3],
    [96, 96, 2],
  ] as const) {
    const w = (W - 20) / n;
    for (let i = 0; i < n; i++) {
      const x = 10 + i * w;
      const grd = g.createLinearGradient(0, y, 0, y + h);
      grd.addColorStop(0, shade(seat, 0.15));
      grd.addColorStop(1, shade(seat, -0.55));
      g.fillStyle = grd;
      g.beginPath();
      g.roundRect(x + 4, y, w - 8, h, 14);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.18)";
      g.fillRect(x + 12, y + 8, w - 24, 4);
    }
  }
  // Floor and the ribbed step.
  g.fillStyle = "#1c1c22";
  g.fillRect(0, 196, W, 30);
  g.fillStyle = "#3a3d45";
  g.fillRect(0, 226, W, H - 226);
  g.fillStyle = "#c9ced6";
  for (let x = 0; x < W; x += 10) g.fillRect(x, 230, 5, H - 234);
  // Grab pole by the door edge, toward the nose.
  g.fillStyle = "#dfe4ea";
  g.fillRect(26, 14, 7, 212);
  g.fillStyle = "rgba(255,255,255,0.6)";
  g.fillRect(27, 14, 2, 212);
  return texture(c);
}

/** LED visor of emoji faces, a big-nganya signature. */
export function emojiVisorTexture(seed: number) {
  const n = 8;
  const { c, g } = canvas(n * 64, 64);
  g.fillStyle = "#0b0614";
  g.fillRect(0, 0, n * 64, 64);
  const rng = createRng(seed + 99);
  for (let i = 0; i < n; i++) smiley(g, 32 + i * 64, 32, 26, rng);
  return texture(c);
}

/** Lightens (amount > 0) or darkens a hex colour. */
export function shade(hex: string, amount: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  let r = (n >> 16) & 255;
  let gr = (n >> 8) & 255;
  let b = n & 255;
  if (amount >= 0) {
    r += (255 - r) * amount;
    gr += (255 - gr) * amount;
    b += (255 - b) * amount;
  } else {
    r *= 1 + amount;
    gr *= 1 + amount;
    b *= 1 + amount;
  }
  return `#${[r, gr, b].map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("")}`;
}
