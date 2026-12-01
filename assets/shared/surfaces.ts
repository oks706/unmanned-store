import type { MaterialKey } from './layout.ts';

type Rgb = readonly [number, number, number];

export interface Surface {
  readonly color: Rgb;
  readonly roughness: number;
  readonly metallic?: number;
  /** Linear HDR emission; values above 1 reach the bloom threshold. */
  readonly emissive?: Rgb;
  readonly emissiveIntensity?: number;
}

/** Graybox surfaces: flat colours now, textures later. */
export const SURFACES: Readonly<Record<MaterialKey, Surface>> = {
  'floor-tile': { color: [0.62, 0.63, 0.62], roughness: 0.32 },
  'floor-concrete': { color: [0.38, 0.38, 0.37], roughness: 0.85 },
  'floor-office': { color: [0.3, 0.31, 0.33], roughness: 0.6 },
  wall: { color: [0.72, 0.72, 0.69], roughness: 0.85 },
  'wall-office': { color: [0.34, 0.37, 0.35], roughness: 0.8 },
  ceiling: { color: [0.5, 0.5, 0.5], roughness: 0.9 },
  'shelf-metal': { color: [0.42, 0.45, 0.5], roughness: 0.45, metallic: 0.6 },
  'product-red': { color: [0.7, 0.12, 0.1], roughness: 0.6 },
  'product-yellow': { color: [0.85, 0.65, 0.1], roughness: 0.6 },
  'product-blue': { color: [0.12, 0.3, 0.7], roughness: 0.6 },
  'product-green': { color: [0.15, 0.55, 0.25], roughness: 0.6 },
  'fridge-body': { color: [0.2, 0.21, 0.23], roughness: 0.5, metallic: 0.3 },
  'fridge-glass': { color: [0.1, 0.12, 0.14], roughness: 0.2, emissive: [0.75, 0.88, 1.0], emissiveIntensity: 1.4 },
  counter: { color: [0.32, 0.24, 0.18], roughness: 0.6 },
  glass: { color: [0.04, 0.06, 0.09], roughness: 0.08 },
  'metal-dark': { color: [0.18, 0.19, 0.2], roughness: 0.45, metallic: 0.8 },
  desk: { color: [0.22, 0.22, 0.24], roughness: 0.55 },
  screen: { color: [0.02, 0.03, 0.03], roughness: 0.9, emissive: [0.12, 0.42, 0.34], emissiveIntensity: 0.35 },
  'light-tube': { color: [0.9, 0.95, 1.0], roughness: 0.5, emissive: [0.9, 0.95, 1.0], emissiveIntensity: 4 },
  'light-tube-off': { color: [0.32, 0.33, 0.34], roughness: 0.5 },
  'exit-sign': { color: [0.05, 0.3, 0.1], roughness: 0.5, emissive: [0.1, 1.0, 0.35], emissiveIntensity: 3 },
  cardboard: { color: [0.55, 0.42, 0.28], roughness: 0.9 },
  'shutter-metal': { color: [0.46, 0.48, 0.5], roughness: 0.4, metallic: 0.85 },
};

export const MATERIAL_KEYS = Object.keys(SURFACES) as MaterialKey[];
