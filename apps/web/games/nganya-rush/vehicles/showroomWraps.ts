"use client";

import type { LiveryStyle, ShowroomWrap } from "@uwanja/economy";
import { graffitiText } from "../environments/textures";

/**
 * The six showroom skins from the Matatu Skins design, painted on a side or
 * rear canvas. Everything is drawn with canvas paths: neon splash art,
 * savannah silhouettes, a lion, the flag bands with shield and spears,
 * dancers and street tags.
 */

type G = CanvasRenderingContext2D;

export interface WrapCanvas {
  g: G;
  W: number;
  H: number;
  /** Pixel row of the window belt line and of the floor. */
  beltY: number;
  floorY: number;
  /** x in pixels for a fraction along the body: 0 = rear, 1 = nose. */
  at: (f: number) => number;
  /** True when the nose is on the left of the canvas. */
  mirror: boolean;
  rng: () => number;
  /** Rear panel: background only, no emblems or headline. */
  rear?: boolean;
}

const NEON = ["#ffe600", "#ff2fb3", "#22d3ff", "#39ff14", "#ff7a00", "#b04bff"];

/** Paint the wrap. Returns the headline fill colours, or null when the wrap has no side headline. */
export function drawWrap(c: WrapCanvas, wrap: ShowroomWrap, style: LiveryStyle): [string, string] | null {
  switch (wrap) {
    case "kenyan-royal":
      return kenyanRoyal(c);
    case "lion-pride":
      return lionPride(c);
    case "kenya-flag":
      return kenyaFlag(c);
    case "safari-vibes":
      return safariVibes(c, style);
    case "benga":
      return benga(c);
    case "mtaani":
      return mtaani(c);
  }
}

// ---------------------------------------------------------------- wraps

function kenyanRoyal(c: WrapCanvas): [string, string] {
  const { g, W, H, rng } = c;
  g.fillStyle = "#ffcc00";
  g.fillRect(0, 0, W, H);
  // Layered neon splashes over the whole body.
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 26; i++) {
      splat(g, rng() * W, rng() * H, H * (0.08 + rng() * 0.16) * (1 - layer * 0.25), NEON[Math.floor(rng() * NEON.length)]!, rng);
    }
  }
  // Black graffiti swirls tie it together.
  g.strokeStyle = "rgba(0,0,0,0.75)";
  g.lineWidth = H * 0.018;
  for (let i = 0; i < 9; i++) {
    g.beginPath();
    const x = rng() * W;
    const y = rng() * H;
    for (let t = 0; t < 6; t += 0.2) g.lineTo(x + Math.cos(t) * t * H * 0.03, y + Math.sin(t) * t * H * 0.03);
    g.stroke();
  }
  if (!c.rear) {
    // Wildlife across the upper body, in black.
    g.fillStyle = "#0a0a0a";
    giraffe(g, c.at(0.2), c.beltY, H * 0.34, c.mirror ? -1 : 1);
    elephant(g, c.at(0.3), c.beltY, H * 0.18, c.mirror ? -1 : 1);
    acacia(g, c.at(0.12), c.beltY, H * 0.26);
  }
  return ["#ffe600", "#ff2fb3"];
}

function lionPride(c: WrapCanvas): null {
  const { g, W, H, rng } = c;
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, "#1a1d1a");
  grd.addColorStop(1, "#050605");
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  // Neon green slashes raking back from the nose.
  const dir = c.mirror ? 1 : -1;
  for (let i = 0; i < 14; i++) {
    const x = rng() * W;
    const y = c.beltY + rng() * (H - c.beltY) * 0.9;
    const len = H * (0.5 + rng() * 0.9);
    const thick = H * (0.012 + rng() * 0.03);
    g.fillStyle = i % 3 === 0 ? "#b6ff00" : "#39ff14";
    g.globalAlpha = 0.9;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + dir * len, y - len * 0.22);
    g.lineTo(x + dir * len * 0.96, y - len * 0.22 + thick);
    g.lineTo(x, y + thick * 2.2);
    g.fill();
  }
  // Green flames licking up from the sill.
  for (let x = 0; x < W; x += H * 0.08) {
    const h = H * (0.12 + rng() * 0.18);
    g.fillStyle = rng() < 0.5 ? "#39ff14" : "#1f8f0a";
    g.beginPath();
    g.moveTo(x, c.floorY);
    g.quadraticCurveTo(x + H * 0.02, c.floorY - h * 0.6, x + dir * H * 0.06, c.floorY - h);
    g.quadraticCurveTo(x + H * 0.05, c.floorY - h * 0.4, x + H * 0.08, c.floorY);
    g.fill();
  }
  g.globalAlpha = 1;
  if (!c.rear) lionHead(g, c.at(0.3), (c.beltY + c.floorY) / 2 - H * 0.06, (c.floorY - c.beltY) * 0.82, c.mirror);
  return null;
}

function kenyaFlag(c: WrapCanvas): null {
  const { g, W, H } = c;
  g.fillStyle = "#c8102e";
  g.fillRect(0, 0, W, H);
  // Sweeping bands, rising from the rear sill towards the nose roof.
  const band = (offset: number, thick: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    for (let k = 0; k <= 40; k++) {
      const f = k / 40;
      g.lineTo(c.at(f), sweep(c, f, offset));
    }
    for (let k = 40; k >= 0; k--) {
      const f = k / 40;
      g.lineTo(c.at(f), sweep(c, f, offset) + thick);
    }
    g.fill();
  };
  band(-0.46, H * 0.27, "#0a0a0a");
  band(-0.18, H * 0.05, "#ffffff");
  band(0.16, H * 0.05, "#ffffff");
  band(0.22, H * 0.34, "#1a7f37");
  if (!c.rear) shieldAndSpears(g, c.at(0.5), (c.beltY + c.floorY) / 2, (c.floorY - c.beltY) * 0.62);
  return null;
}

function sweep(c: WrapCanvas, f: number, offset: number) {
  // A gentle S-curve that climbs towards the nose.
  return c.H * (0.62 + offset - f * 0.22 + Math.sin(f * Math.PI * 1.4) * 0.06);
}

function safariVibes(c: WrapCanvas, style: LiveryStyle): null {
  const { g, W, H, rng } = c;
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, "#ffc233");
  grd.addColorStop(0.45, style.base);
  grd.addColorStop(1, "#d9480f");
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  if (c.rear) return null;
  // Savannah horizon of black silhouettes along the lower body.
  const ground = c.floorY - (c.floorY - c.beltY) * 0.08;
  g.fillStyle = "#111111";
  g.fillRect(0, ground, W, H - ground);
  const dir = c.mirror ? -1 : 1;
  const herd: [number, "acacia" | "elephant" | "giraffe", number][] = [
    [0.06, "acacia", 0.62],
    [0.2, "elephant", 0.38],
    [0.33, "elephant", 0.3],
    [0.45, "giraffe", 0.78],
    [0.56, "acacia", 0.7],
    [0.68, "giraffe", 0.62],
    [0.8, "elephant", 0.34],
    [0.92, "acacia", 0.5],
  ];
  const tall = c.floorY - c.beltY;
  for (const [f, kind, s] of herd) {
    const x = c.at(f) + (rng() - 0.5) * 10;
    if (kind === "acacia") acacia(g, x, ground, tall * s);
    else if (kind === "elephant") elephant(g, x, ground, tall * s, dir);
    else giraffe(g, x, ground, tall * s, dir);
  }
  return null;
}

function benga(c: WrapCanvas): [string, string] {
  const { g, W, H, rng } = c;
  const grd = g.createLinearGradient(c.at(0), 0, c.at(1), H);
  grd.addColorStop(0, "#ff2fb3");
  grd.addColorStop(0.35, "#7b2ff7");
  grd.addColorStop(0.7, "#2346ff");
  grd.addColorStop(1, "#22d3ff");
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  // Music swirls and notes.
  g.lineWidth = H * 0.012;
  for (let i = 0; i < 10; i++) {
    g.strokeStyle = ["#ffe600", "#22d3ff", "#ff2fb3"][i % 3]!;
    g.globalAlpha = 0.7;
    g.beginPath();
    const y = c.beltY + rng() * (c.floorY - c.beltY);
    for (let x = 0; x <= W; x += 12) g.lineTo(x, y + Math.sin(x / (H * 0.18) + i) * H * 0.05);
    g.stroke();
  }
  g.globalAlpha = 1;
  if (!c.rear) {
    // Dancers in silhouette across the side.
    const tall = (c.floorY - c.beltY) * 1.05;
    for (let k = 0; k < 5; k++) {
      dancer(g, c.at(0.1 + k * 0.17), c.floorY - H * 0.02, tall * (0.85 + rng() * 0.2), k, "rgba(20,6,60,0.85)");
    }
    g.fillStyle = "#ffe600";
    for (let k = 0; k < 6; k++) note(g, rng() * W, c.beltY + rng() * H * 0.25, H * 0.05);
  }
  return ["#fff36b", "#ffb000"];
}

function mtaani(c: WrapCanvas): [string, string] {
  const { g, W, H, rng } = c;
  g.fillStyle = "#f4f4f4";
  g.fillRect(0, 0, W, H);
  // Red and green swooshes and splats, street-tag style.
  for (let i = 0; i < 7; i++) {
    g.strokeStyle = i % 2 ? "#16a34a" : "#e11d2a";
    g.lineWidth = H * (0.04 + rng() * 0.05);
    g.lineCap = "round";
    g.beginPath();
    const y = c.beltY + rng() * (c.floorY - c.beltY);
    g.moveTo(rng() * W * 0.3, y);
    g.bezierCurveTo(W * 0.3, y - H * 0.25, W * 0.6, y + H * 0.25, W * (0.7 + rng() * 0.3), y - H * 0.1);
    g.stroke();
  }
  for (let i = 0; i < 20; i++) splat(g, rng() * W, rng() * H, H * (0.04 + rng() * 0.09), rng() < 0.5 ? "#e11d2a" : "#16a34a", rng);
  // Black drips under the belt line.
  g.fillStyle = "#0a0a0a";
  for (let i = 0; i < 18; i++) {
    const x = rng() * W;
    const h = H * (0.04 + rng() * 0.12);
    g.fillRect(x, c.beltY + 6, 5, h);
    g.beginPath();
    g.arc(x + 2.5, c.beltY + 6 + h, 5, 0, Math.PI * 2);
    g.fill();
  }
  g.lineCap = "butt";
  return ["#ffe600", "#16a34a"];
}

/** The side headline, in bubble letters, for wraps that have one. */
export function drawWrapHeadline(c: WrapCanvas, text: string, fill: [string, string], size: number) {
  const x = c.at(0.42);
  const y = (c.beltY + c.floorY) / 2 + size * 0.05;
  graffitiText(c.g, text, x, y, c.W * 0.62, size, fill, c.mirror ? 0.05 : -0.05);
}

// ---------------------------------------------------------------- shapes

function splat(g: G, x: number, y: number, r: number, color: string, rng: () => number) {
  g.fillStyle = color;
  g.beginPath();
  const n = 9;
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * Math.PI * 2;
    const rr = r * (0.7 + rng() * 0.5);
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.fill();
  for (let k = 0; k < 4; k++) {
    const a = rng() * Math.PI * 2;
    const d = r * (1.2 + rng() * 0.8);
    g.beginPath();
    g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.08 + rng() * 0.14), 0, Math.PI * 2);
    g.fill();
  }
  // A drip.
  g.fillRect(x - r * 0.08, y, r * 0.16, r * (0.8 + rng()));
}

function acacia(g: G, x: number, groundY: number, h: number) {
  g.fillRect(x - h * 0.025, groundY - h * 0.75, h * 0.05, h * 0.75);
  g.beginPath();
  g.moveTo(x, groundY - h * 0.55);
  g.lineTo(x - h * 0.22, groundY - h * 0.78);
  g.lineTo(x - h * 0.2, groundY - h * 0.8);
  g.lineTo(x, groundY - h * 0.6);
  g.fill();
  g.beginPath();
  g.ellipse(x, groundY - h * 0.85, h * 0.55, h * 0.12, 0, 0, Math.PI * 2);
  g.fill();
}

function elephant(g: G, x: number, groundY: number, h: number, dir: number) {
  g.save();
  g.translate(x, groundY);
  g.scale(dir, 1);
  g.beginPath();
  g.ellipse(0, -h * 0.62, h * 0.62, h * 0.38, 0, 0, Math.PI * 2);
  g.fill();
  // Legs.
  for (const lx of [-0.42, -0.18, 0.18, 0.4]) g.fillRect(h * lx - h * 0.08, -h * 0.45, h * 0.16, h * 0.45);
  // Head, ear and trunk.
  g.beginPath();
  g.ellipse(h * 0.62, -h * 0.78, h * 0.26, h * 0.24, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(h * 0.48, -h * 0.72, h * 0.2, h * 0.26, -0.3, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(h * 0.8, -h * 0.8);
  g.quadraticCurveTo(h * 1.0, -h * 0.4, h * 0.88, -h * 0.08);
  g.lineTo(h * 0.78, -h * 0.1);
  g.quadraticCurveTo(h * 0.86, -h * 0.42, h * 0.68, -h * 0.68);
  g.fill();
  // Tail.
  g.fillRect(-h * 0.66, -h * 0.72, h * 0.04, h * 0.3);
  g.restore();
}

function giraffe(g: G, x: number, groundY: number, h: number, dir: number) {
  g.save();
  g.translate(x, groundY);
  g.scale(dir, 1);
  // Body.
  g.beginPath();
  g.ellipse(0, -h * 0.55, h * 0.2, h * 0.1, -0.15, 0, Math.PI * 2);
  g.fill();
  for (const lx of [-0.14, -0.08, 0.1, 0.16]) g.fillRect(h * lx - h * 0.018, -h * 0.55, h * 0.036, h * 0.55);
  // Neck and head.
  g.beginPath();
  g.moveTo(h * 0.1, -h * 0.6);
  g.lineTo(h * 0.26, -h * 0.98);
  g.lineTo(h * 0.32, -h * 0.96);
  g.lineTo(h * 0.2, -h * 0.55);
  g.fill();
  g.beginPath();
  g.ellipse(h * 0.33, -h * 0.98, h * 0.07, h * 0.035, 0.4, 0, Math.PI * 2);
  g.fill();
  g.fillRect(h * 0.27, -h * 1.05, h * 0.015, h * 0.06);
  g.restore();
}

function lionHead(g: G, cx: number, cy: number, r: number, mirror: boolean) {
  g.save();
  g.translate(cx, cy);
  if (mirror) g.scale(-1, 1);
  // Mane: two rings of flame-like spikes.
  for (const [rr, col] of [
    [1.0, "#b45309"],
    [0.82, "#f59e0b"],
  ] as const) {
    g.fillStyle = col;
    g.beginPath();
    const n = 22;
    for (let k = 0; k <= n * 2; k++) {
      const a = (k / (n * 2)) * Math.PI * 2;
      const rad = r * rr * (k % 2 ? 0.72 : 1);
      g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad * 1.08);
    }
    g.fill();
  }
  // Face.
  const face = g.createRadialGradient(0, -r * 0.1, r * 0.1, 0, 0, r * 0.6);
  face.addColorStop(0, "#ffd27a");
  face.addColorStop(1, "#e08a1e");
  g.fillStyle = face;
  g.beginPath();
  g.ellipse(0, r * 0.02, r * 0.5, r * 0.6, 0, 0, Math.PI * 2);
  g.fill();
  // Ears.
  g.fillStyle = "#e08a1e";
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(s * r * 0.42, -r * 0.48, r * 0.13, 0, Math.PI * 2);
    g.fill();
  }
  // Eyes: fierce, angled.
  g.fillStyle = "#0a0a0a";
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * r * 0.08, -r * 0.14);
    g.lineTo(s * r * 0.34, -r * 0.24);
    g.lineTo(s * r * 0.3, -r * 0.1);
    g.closePath();
    g.fill();
  }
  g.fillStyle = "#39ff14";
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(s * r * 0.24, -r * 0.16, r * 0.035, 0, Math.PI * 2);
    g.fill();
  }
  // Muzzle, nose and mouth.
  g.fillStyle = "#fff1cf";
  g.beginPath();
  g.ellipse(0, r * 0.3, r * 0.26, r * 0.18, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#3b1d0a";
  g.beginPath();
  g.moveTo(-r * 0.1, r * 0.12);
  g.lineTo(r * 0.1, r * 0.12);
  g.lineTo(0, r * 0.24);
  g.closePath();
  g.fill();
  g.strokeStyle = "#3b1d0a";
  g.lineWidth = r * 0.03;
  g.beginPath();
  g.moveTo(0, r * 0.24);
  g.lineTo(0, r * 0.32);
  g.moveTo(-r * 0.14, r * 0.38);
  g.quadraticCurveTo(0, r * 0.3, r * 0.14, r * 0.38);
  g.stroke();
  // Dark outline ties it to the black body.
  g.strokeStyle = "rgba(0,0,0,0.6)";
  g.lineWidth = r * 0.04;
  g.beginPath();
  g.ellipse(0, r * 0.02, r * 0.5, r * 0.6, 0, 0, Math.PI * 2);
  g.stroke();
  g.restore();
}

function shieldAndSpears(g: G, cx: number, cy: number, h: number) {
  g.save();
  g.translate(cx, cy);
  // Two crossed spears behind the shield.
  g.strokeStyle = "#ffffff";
  g.lineWidth = h * 0.03;
  for (const s of [-1, 1]) {
    g.save();
    g.rotate(s * 0.5);
    g.beginPath();
    g.moveTo(0, -h * 0.7);
    g.lineTo(0, h * 0.7);
    g.stroke();
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.moveTo(0, -h * 0.86);
    g.lineTo(h * 0.05, -h * 0.66);
    g.lineTo(-h * 0.05, -h * 0.66);
    g.closePath();
    g.fill();
    g.restore();
  }
  // Shield: black edge, red body, white bands and centre.
  const w = h * 0.3;
  g.fillStyle = "#0a0a0a";
  g.beginPath();
  g.ellipse(0, 0, w * 1.08, h * 0.52, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#c8102e";
  g.beginPath();
  g.ellipse(0, 0, w, h * 0.48, 0, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = "#0a0a0a";
  g.fillRect(-w, -h * 0.48, w * 0.32, h * 0.96);
  g.fillRect(w * 0.68, -h * 0.48, w * 0.32, h * 0.96);
  g.restore();
  g.fillStyle = "#ffffff";
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(0, s * h * 0.25, w * 0.16, h * 0.12, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.beginPath();
  g.ellipse(0, 0, w * 0.2, h * 0.08, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function dancer(g: G, x: number, groundY: number, h: number, pose: number, color: string) {
  g.save();
  g.translate(x, groundY);
  g.fillStyle = color;
  g.strokeStyle = color;
  g.lineCap = "round";
  g.lineWidth = h * 0.07;
  const sway = (pose % 2 ? 1 : -1) * h * 0.08;
  // Head and torso.
  g.beginPath();
  g.arc(sway, -h * 0.9, h * 0.07, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = h * 0.12;
  g.beginPath();
  g.moveTo(sway, -h * 0.8);
  g.lineTo(sway * 0.4, -h * 0.48);
  g.stroke();
  // Arms up, alternating.
  g.lineWidth = h * 0.05;
  g.beginPath();
  g.moveTo(sway, -h * 0.76);
  g.lineTo(sway - h * 0.22, -h * (pose % 3 === 0 ? 1.05 : 0.7));
  g.moveTo(sway, -h * 0.76);
  g.lineTo(sway + h * 0.24, -h * (pose % 3 === 1 ? 0.62 : 1.02));
  // Legs mid-step.
  g.moveTo(sway * 0.4, -h * 0.48);
  g.lineTo(-h * 0.14, 0);
  g.moveTo(sway * 0.4, -h * 0.48);
  g.lineTo(h * 0.16, -h * 0.06);
  g.stroke();
  g.restore();
}

function note(g: G, x: number, y: number, s: number) {
  g.beginPath();
  g.ellipse(x, y, s * 0.5, s * 0.36, -0.4, 0, Math.PI * 2);
  g.fill();
  g.fillRect(x + s * 0.38, y - s * 1.6, s * 0.12, s * 1.6);
  g.fillRect(x + s * 0.38, y - s * 1.6, s * 0.7, s * 0.2);
}
