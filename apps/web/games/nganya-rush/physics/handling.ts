import { NGANYA } from "@uwanja/game-sdk";

/**
 * Arcade handling for the matatu, as pure maths so it can be unit tested.
 * Rapier owns collisions; this decides the velocity and heading the body
 * should have on each fixed physics step.
 *
 * Heading 0 faces -Z (down the highway). Positive heading turns left.
 */
export interface DriveInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (left) .. 1 (right)
  handbrake: boolean;
}

export interface HandlingOut {
  vx: number;
  vz: number;
  heading: number;
  /** Forward speed after this step (m/s). */
  speed: number;
  /** Lateral (sideways) speed: how much the car is sliding (m/s). */
  slip: number;
  drifting: boolean;
}

export const HANDLING = {
  accel: 13,
  brake: 32,
  reverseMax: 6,
  coastDrag: 1.6,
  airDrag: 0.0016,
  handbrakeDrag: 4,
  steerRate: 1.55,
  driftSteerBoost: 1.55,
  maxHeading: 0.7,
  autoAlign: 1.4,
  grip: 10,
  driftGrip: 1.1,
} as const;

export function forwardOf(h: number) {
  return { x: -Math.sin(h), z: -Math.cos(h) };
}
export function rightOf(h: number) {
  return { x: Math.cos(h), z: -Math.sin(h) };
}

export function stepHandling(input: DriveInput, vx: number, vz: number, heading: number, dt: number): HandlingOut {
  const f = forwardOf(heading);
  const r = rightOf(heading);
  let fwd = vx * f.x + vz * f.z;
  let lat = vx * r.x + vz * r.z;

  // Longitudinal.
  if (input.throttle > 0 && fwd < NGANYA.topSpeed) {
    const falloff = 1 - Math.max(0, fwd) / NGANYA.topSpeed;
    fwd += HANDLING.accel * input.throttle * (0.35 + 0.65 * falloff) * dt;
  }
  if (input.brake > 0) {
    if (fwd > 0.5) fwd -= HANDLING.brake * input.brake * dt;
    else fwd = Math.max(-HANDLING.reverseMax, fwd - HANDLING.accel * 0.5 * input.brake * dt);
  }
  const drag = HANDLING.coastDrag * (input.throttle > 0 ? 0.25 : 1) + HANDLING.airDrag * fwd * fwd + (input.handbrake ? HANDLING.handbrakeDrag : 0);
  if (fwd > 0) fwd = Math.max(0, fwd - drag * dt);
  else if (fwd < 0 && input.brake === 0) fwd = Math.min(0, fwd + drag * dt);
  fwd = Math.min(fwd, NGANYA.topSpeed);

  // Steering: needs some speed, gets calmer at the top end.
  const speedFactor = Math.min(1, Math.abs(fwd) / 7) / (1 + Math.abs(fwd) / 55);
  const drifting = input.handbrake && fwd >= NGANYA.minDriftSpeed;
  const rate = HANDLING.steerRate * (drifting ? HANDLING.driftSteerBoost : 1) * speedFactor * Math.sign(fwd || 1);
  let h = heading - input.steer * rate * dt;
  // Straight-highway assist: when not steering, ease back to face down the road.
  if (Math.abs(input.steer) < 0.05 && !drifting) h -= h * Math.min(1, HANDLING.autoAlign * dt);
  h = Math.max(-HANDLING.maxHeading, Math.min(HANDLING.maxHeading, h));

  // Lateral grip. While drifting the tyres let go and the car slides.
  // The slide keeps the old velocity direction, so rotate it into the new frame.
  const grip = drifting ? HANDLING.driftGrip : HANDLING.grip;
  lat *= Math.exp(-grip * dt);
  if (drifting) lat += Math.sin(heading - h) * fwd * 0.9;

  const nf = forwardOf(h);
  const nr = rightOf(h);
  return {
    vx: nf.x * fwd + nr.x * lat,
    vz: nf.z * fwd + nr.z * lat,
    heading: h,
    speed: fwd,
    slip: lat,
    drifting,
  };
}
