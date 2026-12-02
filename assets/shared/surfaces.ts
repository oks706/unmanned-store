import type { MaterialKey } from './layout.ts';
import type { PropGroup } from './props.ts';

type Rgb = readonly [number, number, number];

export interface Surface {
  readonly color: Rgb;
  readonly roughness: number;
  readonly metallic?: number;
  /** Linear HDR emission; values above 1 reach the bloom threshold. */
  readonly emissive?: Rgb;
  readonly emissiveIntensity?: number;
}

/** Plain block surfaces: flat colours. */
export const SURFACES: Readonly<Record<MaterialKey, Surface>> = {
  // Grout between the floor tiles (props.ts lays the tiles on top).
  'floor-tile': { color: [0.2, 0.2, 0.19], roughness: 0.5 },
  'floor-concrete': { color: [0.38, 0.38, 0.37], roughness: 0.85 },
  'floor-office': { color: [0.3, 0.31, 0.33], roughness: 0.6 },
  wall: { color: [0.72, 0.72, 0.69], roughness: 0.85 },
  'wall-office': { color: [0.34, 0.37, 0.35], roughness: 0.8 },
  // Shows as the grid between the store's ceiling tiles; bare ceiling in the back rooms.
  ceiling: { color: [0.22, 0.22, 0.22], roughness: 0.9 },
  counter: { color: [0.32, 0.24, 0.18], roughness: 0.6 },
  glass: { color: [0.04, 0.06, 0.09], roughness: 0.08 },
  'metal-dark': { color: [0.18, 0.19, 0.2], roughness: 0.45, metallic: 0.8 },
  desk: { color: [0.22, 0.22, 0.24], roughness: 0.55 },
  screen: { color: [0.02, 0.03, 0.03], roughness: 0.9, emissive: [0.12, 0.42, 0.34], emissiveIntensity: 0.35 },
  'light-tube': { color: [0.9, 0.95, 1.0], roughness: 0.5, emissive: [0.9, 0.95, 1.0], emissiveIntensity: 4 },
  'light-tube-off': { color: [0.32, 0.33, 0.34], roughness: 0.5 },
  'exit-sign': { color: [0.05, 0.3, 0.1], roughness: 0.5, emissive: [0.1, 1.0, 0.35], emissiveIntensity: 3 },
  'shutter-metal': { color: [0.46, 0.48, 0.5], roughness: 0.4, metallic: 0.85 },
};

export const MATERIAL_KEYS = Object.keys(SURFACES) as MaterialKey[];

/**
 * Prop materials: white, so the vertex colours carry the colour. `unlit` props are self-lit;
 * `signs` print the sign atlas (assets/textures/signs.png).
 */
export interface PropSurface {
  readonly roughness: number;
  readonly metallic?: number;
  readonly unlit?: boolean;
  readonly signs?: boolean;
}

export const PROP_SURFACES: Readonly<Record<PropGroup, PropSurface>> = {
  goods: { roughness: 0.5 },
  matte: { roughness: 0.82 },
  metal: { roughness: 0.38, metallic: 0.25 },
  lit: { roughness: 1, unlit: true },
  floor: { roughness: 0.28 },
  print: { roughness: 0.6, signs: true },
  lightbox: { roughness: 1, unlit: true, signs: true },
};

export const propMaterialKey = (group: PropGroup) => `prop-${group}`;
