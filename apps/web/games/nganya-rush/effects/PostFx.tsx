"use client";

import { Bloom, EffectComposer, N8AO, Vignette } from "@react-three/postprocessing";
import type { QualitySettings } from "@/games/engine/PerformanceManager";

/**
 * Post-processing by quality preset: bloom on medium and up for the neon,
 * screen-space ambient occlusion only on ultra. Low renders straight to
 * screen with no composer at all.
 */
export function PostFx({ quality }: { quality: QualitySettings }) {
  if (!quality.bloom) return null;
  return (
    <EffectComposer multisampling={quality.antialias ? 4 : 0} renderPriority={1}>
      <>{quality.ambientOcclusion && <N8AO aoRadius={2} intensity={2.2} distanceFalloff={1} quality="medium" halfRes />}</>
      <Bloom mipmapBlur intensity={0.9} luminanceThreshold={0.62} luminanceSmoothing={0.2} radius={0.7} />
      <Vignette offset={0.3} darkness={0.55} />
    </EffectComposer>
  );
}
