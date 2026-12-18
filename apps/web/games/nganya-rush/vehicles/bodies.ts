/**
 * Body shapes for the two kinds of nganya on Nairobi roads: the 14-seat van
 * and the 33-seat minibus. Profiles are side silhouettes in metres, with u
 * running from the rear bumper (0) to the nose (length) and v the height above
 * the road. The 3D model extrudes them and the livery art is painted to the
 * same coordinates, so windows and murals line up with the shape.
 */

export type BodyKind = "van" | "bus";

export interface Rect {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}

export interface BodySpec {
  kind: BodyKind;
  length: number;
  width: number;
  /** Highest point of the roof. */
  height: number;
  /** Bottom of the body panels. */
  floor: number;
  wheelRadius: number;
  /** Axle positions along u. */
  axles: [number, number];
  /** Side silhouette, counter-clockwise from the rear bottom. */
  profile: [number, number][];
  /** Windscreen edge (top, bottom) on the profile. */
  windscreen: [[number, number], [number, number]];
  /** Side windows, painted as tinted glass. */
  windows: Rect[];
  /** Rear panel: window area and the lower panel, in (x across, v) metres. */
  rearWindow: { v0: number; v1: number };
  /** Lower front: grille, lights and plate, between these heights. */
  nose: { v0: number; v1: number };
  /** Kerbside sliding door, along u. It runs from the sill to just above the windows. */
  door: { u0: number; u1: number };
}

/** The door's height range on the side, shared by the art and the moving panel. */
export function doorRect(b: BodySpec): Rect {
  return { u0: b.door.u0, u1: b.door.u1, v0: b.floor + 0.05, v1: b.windows[0]!.v1 + 0.04 };
}

const VAN: BodySpec = {
  kind: "van",
  length: 5.0,
  width: 2.0,
  height: 2.2,
  floor: 0.34,
  wheelRadius: 0.36,
  axles: [0.95, 4.05],
  profile: [
    [0, 0.34],
    [0, 2.05],
    [0.12, 2.19],
    [0.35, 2.2],
    [3.9, 2.2],
    [4.12, 2.14],
    [4.68, 1.36],
    [4.93, 1.27],
    [5.0, 1.1],
    [5.0, 0.42],
    [4.92, 0.34],
  ],
  windscreen: [
    [4.1, 2.12],
    [4.66, 1.39],
  ],
  windows: [
    { u0: 0.3, u1: 1.2, v0: 1.42, v1: 2.02 },
    { u0: 1.32, u1: 2.22, v0: 1.42, v1: 2.02 },
    { u0: 2.34, u1: 3.24, v0: 1.42, v1: 2.02 },
    { u0: 3.42, u1: 3.95, v0: 1.42, v1: 2.02 },
  ],
  rearWindow: { v0: 1.38, v1: 2.02 },
  nose: { v0: 0.42, v1: 1.1 },
  door: { u0: 2.28, u1: 3.32 },
};

const BUS: BodySpec = {
  kind: "bus",
  length: 7.05,
  width: 2.3,
  height: 3.0,
  floor: 0.42,
  wheelRadius: 0.44,
  axles: [1.55, 5.75],
  profile: [
    [0, 0.42],
    [0, 2.86],
    [0.12, 3.0],
    [6.82, 3.0],
    [6.98, 2.86],
    [7.05, 1.55],
    [7.05, 0.52],
    [6.95, 0.42],
  ],
  windscreen: [
    [6.97, 2.74],
    [7.04, 1.6],
  ],
  windows: [
    { u0: 0.3, u1: 1.15, v0: 1.8, v1: 2.72 },
    { u0: 1.25, u1: 2.1, v0: 1.8, v1: 2.72 },
    { u0: 2.2, u1: 3.05, v0: 1.8, v1: 2.72 },
    { u0: 3.15, u1: 4.0, v0: 1.8, v1: 2.72 },
    { u0: 4.1, u1: 4.95, v0: 1.8, v1: 2.72 },
    { u0: 5.05, u1: 5.9, v0: 1.8, v1: 2.72 },
    { u0: 6.1, u1: 6.85, v0: 1.6, v1: 2.72 },
  ],
  rearWindow: { v0: 1.85, v1: 2.72 },
  nose: { v0: 0.52, v1: 1.55 },
  door: { u0: 6.02, u1: 6.9 },
};

export const BODIES: Record<BodyKind, BodySpec> = { van: VAN, bus: BUS };

export function bodyFor(kind: BodyKind | undefined): BodySpec {
  return BODIES[kind ?? "van"];
}
