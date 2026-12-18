/** Traffic vehicle kinds and their body sizes [width, height, length] in metres. */
export type Kind = "saloon" | "pickup" | "bus" | "lorry" | "matatu";
export const SIZES: Record<Kind, [number, number, number]> = {
  saloon: [1.9, 1.45, 4.5],
  pickup: [2.0, 1.8, 5.2],
  bus: [2.55, 3.1, 11],
  lorry: [2.5, 3.2, 8.5],
  matatu: [2.1, 2.2, 5.15],
};
export const PAINT = ["#c9ccd1", "#1f2a44", "#8a1c1c", "#f2f2f2", "#2d5a3a", "#3a3a3a", "#d9a21b", "#4a6fa5"];
