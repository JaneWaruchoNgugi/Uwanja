"use client";

import type { QualityPreset } from "@uwanja/game-sdk";

export interface QualitySettings {
  preset: QualityPreset;
  /** Device pixel ratio range for the canvas. */
  dpr: [number, number];
  shadows: boolean;
  shadowMapSize: number;
  bloom: boolean;
  ambientOcclusion: boolean;
  antialias: boolean;
  /** Pooled traffic vehicles. */
  traffic: number;
  /** Building rows per side of the road. */
  cityDepth: 1 | 2 | 3;
  particles: boolean;
}

export const QUALITY: Record<QualityPreset, QualitySettings> = {
  low: { preset: "low", dpr: [0.6, 1], shadows: false, shadowMapSize: 512, bloom: false, ambientOcclusion: false, antialias: false, traffic: 8, cityDepth: 1, particles: false },
  medium: { preset: "medium", dpr: [0.8, 1.25], shadows: false, shadowMapSize: 1024, bloom: true, ambientOcclusion: false, antialias: false, traffic: 11, cityDepth: 2, particles: true },
  high: { preset: "high", dpr: [1, 1.75], shadows: true, shadowMapSize: 2048, bloom: true, ambientOcclusion: false, antialias: true, traffic: 14, cityDepth: 3, particles: true },
  ultra: { preset: "ultra", dpr: [1, 2], shadows: true, shadowMapSize: 4096, bloom: true, ambientOcclusion: true, antialias: true, traffic: 16, cityDepth: 3, particles: true },
};

export interface DeviceProfile {
  mobile: boolean;
  cores: number;
  memoryGb: number | null;
  gpu: string | null;
  webgl2: boolean;
  /** navigator.gpu exists. WebGPU is reported, not forced (see docs/GAME_ENGINE.md). */
  webgpu: boolean;
}

export function detectDevice(): DeviceProfile {
  const nav = navigator as Navigator & { deviceMemory?: number; gpu?: unknown };
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent) || (nav.maxTouchPoints > 1 && window.innerWidth < 1100);
  let gpu: string | null = null;
  let webgl2 = false;
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    webgl2 = Boolean(gl);
    const ctx = gl ?? c.getContext("webgl");
    const ext = ctx?.getExtension("WEBGL_debug_renderer_info");
    if (ctx && ext) gpu = String(ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL));
    ctx?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    /* ignore */
  }
  return { mobile, cores: nav.hardwareConcurrency ?? 4, memoryGb: nav.deviceMemory ?? null, gpu, webgl2, webgpu: Boolean(nav.gpu) };
}

/** Picks a sensible default preset from device capabilities. */
export function recommendPreset(d: DeviceProfile): QualityPreset {
  const gpu = (d.gpu ?? "").toLowerCase();
  const software = /swiftshader|llvmpipe|software|basic render/.test(gpu);
  if (software || !d.webgl2) return "low";
  if (d.mobile) return d.cores >= 8 && (d.memoryGb ?? 4) >= 6 ? "medium" : "low";
  const discrete = /nvidia|geforce|rtx|radeon rx|apple m[2-9]|arc a/.test(gpu);
  if (discrete && d.cores >= 8) return "ultra";
  if (d.cores >= 6) return "high";
  return "medium";
}

const KEY = "uwanja.quality";

export function loadQualityPreference(): QualityPreset | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "low" || v === "medium" || v === "high" || v === "ultra" ? v : null;
  } catch {
    return null;
  }
}

export function saveQualityPreference(p: QualityPreset) {
  try {
    localStorage.setItem(KEY, p);
  } catch {
    /* ignore */
  }
}
