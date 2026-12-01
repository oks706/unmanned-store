/**
 * Store layout in metres, Y up. The store front (entrance) is toward -Z; the office sits behind
 * the store's back wall (z = 0) between the west corridor and the warehouse.
 *
 *   z=-12  +----------- entrance -----------+
 *          |              STORE             |
 *   z=0    +--[gap]--+---------+---[gap]----+------+
 *          | CORRIDOR| OFFICE  |   WAREHOUSE       |
 *   z=6    +---------+---------+-------------------+
 *          x=-6     -2         2                    8
 */

export type Vec3 = readonly [number, number, number];

export type MaterialKey =
  | 'floor-tile' | 'floor-concrete' | 'floor-office' | 'wall' | 'wall-office' | 'ceiling'
  | 'shelf-metal' | 'product-red' | 'product-yellow' | 'product-blue' | 'product-green'
  | 'fridge-body' | 'fridge-glass' | 'counter' | 'glass' | 'metal-dark' | 'desk' | 'screen'
  | 'light-tube' | 'light-tube-off' | 'exit-sign' | 'cardboard' | 'shutter-metal';

export interface Block {
  readonly key: string;
  readonly material: MaterialKey;
  readonly center: Vec3;
  readonly size: Vec3;
}

export const WALL_HEIGHT = 3;
const WALL = 0.2;

function box(key: string, material: MaterialKey, x: [number, number], y: [number, number], z: [number, number]): Block {
  return {
    key,
    material,
    center: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
    size: [x[1] - x[0], y[1] - y[0], z[1] - z[0]],
  };
}
/** A full-height wall running along Z at `x`. */
const wallAlongZ = (key: string, material: MaterialKey, x: number, z0: number, z1: number) =>
  box(key, material, [x - WALL / 2, x + WALL / 2], [0, WALL_HEIGHT], [z0, z1]);
/** A full-height wall running along X at `z`. */
const wallAlongX = (key: string, material: MaterialKey, z: number, x0: number, x1: number) =>
  box(key, material, [x0, x1], [0, WALL_HEIGHT], [z - WALL / 2, z + WALL / 2]);

const PRODUCT_COLORS: readonly MaterialKey[] = ['product-red', 'product-yellow', 'product-blue', 'product-green'];

function shelfRow(index: number, x: number): Block[] {
  const blocks: Block[] = [box(`shelf/${index}`, 'shelf-metal', [x - 0.45, x + 0.45], [0, 1.6], [-8.5, -1.5])];
  [0.35, 0.85, 1.35].forEach((height, level) => {
    for (const side of [-1, 1]) {
      const face = x + side * 0.47;
      blocks.push(box(
        `shelf/${index}/goods-${level}-${side > 0 ? 'e' : 'w'}`,
        PRODUCT_COLORS[(index + level + (side > 0 ? 1 : 0)) % PRODUCT_COLORS.length]!,
        [face - 0.05, face + 0.05], [height - 0.15, height + 0.15], [-8.3, -1.7]));
    }
  });
  return blocks;
}

export const BLOCKS: readonly Block[] = [
  // Floors, ceiling and the pavement outside the glass entrance.
  box('floor/store', 'floor-tile', [-6, 6], [-0.1, 0], [-12, 0]),
  box('floor/corridor', 'floor-concrete', [-6, -2], [-0.1, 0], [0, 6]),
  box('floor/office', 'floor-office', [-2, 2], [-0.1, 0], [0, 6]),
  box('floor/warehouse', 'floor-concrete', [2, 8], [-0.1, 0], [0, 6]),
  box('floor/outside', 'floor-concrete', [-6, 6], [-0.1, 0], [-16, -12]),
  box('ceiling', 'ceiling', [-6, 8], [WALL_HEIGHT, WALL_HEIGHT + 0.1], [-12, 6]),

  // Store shell with a glass entrance on the front wall.
  wallAlongX('wall/front-west', 'wall', -12, -6, -1.5),
  wallAlongX('wall/front-east', 'wall', -12, 1.5, 6),
  box('wall/front-lintel', 'wall', [-1.5, 1.5], [2.4, WALL_HEIGHT], [-12.1, -11.9]),
  box('glass/entrance-west', 'glass', [-1.5, -0.02], [0, 2.4], [-12.03, -11.97]),
  box('glass/entrance-east', 'glass', [0.02, 1.5], [0, 2.4], [-12.03, -11.97]),
  wallAlongZ('wall/store-west', 'wall', -6, -12, 0),
  wallAlongZ('wall/store-east', 'wall', 6, -12, 0),
  // Back wall with openings to the corridor (x -5.4..-3.6) and the warehouse (x 3.6..5.4).
  wallAlongX('wall/back-west', 'wall', 0, -6, -5.4),
  wallAlongX('wall/back-middle', 'wall', 0, -3.6, 3.6),
  wallAlongX('wall/back-east', 'wall', 0, 5.4, 8),
  box('wall/back-lintel-west', 'wall', [-5.4, -3.6], [2.4, WALL_HEIGHT], [-0.1, 0.1]),
  box('wall/back-lintel-east', 'wall', [3.6, 5.4], [2.4, WALL_HEIGHT], [-0.1, 0.1]),

  // Corridor, office (doors at z 3.4..4.6 on both side walls) and warehouse.
  wallAlongZ('wall/corridor-west', 'wall', -6, 0, 6),
  wallAlongX('wall/corridor-back', 'wall', 6, -6, -2),
  wallAlongZ('wall/office-west-front', 'wall-office', -2, 0, 3.4),
  wallAlongZ('wall/office-west-back', 'wall-office', -2, 4.6, 6),
  box('wall/office-west-lintel', 'wall-office', [-2.1, -1.9], [2.3, WALL_HEIGHT], [3.4, 4.6]),
  wallAlongZ('wall/office-east-front', 'wall-office', 2, 0, 3.4),
  wallAlongZ('wall/office-east-back', 'wall-office', 2, 4.6, 6),
  box('wall/office-east-lintel', 'wall-office', [1.9, 2.1], [2.3, WALL_HEIGHT], [3.4, 4.6]),
  wallAlongX('wall/office-back', 'wall-office', 6, -2, 2),
  wallAlongZ('wall/warehouse-east', 'wall', 8, 0, 6),
  wallAlongX('wall/warehouse-back', 'wall', 6, 2, 8),

  // Store fittings.
  ...shelfRow(0, -2.6),
  ...shelfRow(1, 0),
  ...shelfRow(2, 2.6),
  box('fridge/body', 'fridge-body', [5.2, 5.9], [0, 2.2], [-10.5, -2.5]),
  box('fridge/glass', 'fridge-glass', [5.15, 5.2], [0.15, 2.05], [-10.3, -2.7]),
  ...[-9.0, -7.7, -6.4, -5.1, -3.8].map((z, index) =>
    box(`fridge/mullion-${index}`, 'metal-dark', [5.12, 5.16], [0.15, 2.05], [z - 0.03, z + 0.03])),
  box('counter', 'counter', [-5.6, -3.2], [0, 1.0], [-10.4, -9.6]),
  box('counter/register', 'metal-dark', [-4.6, -4.2], [1.0, 1.25], [-10.1, -9.8]),
  box('counter/register-screen', 'screen', [-4.58, -4.22], [1.05, 1.22], [-9.8, -9.78]),
  box('entrance-mat', 'metal-dark', [-1.2, 1.2], [0, 0.01], [-11.8, -10.8]),
  box('exit-sign', 'exit-sign', [-4.9, -4.1], [2.45, 2.7], [-0.13, -0.1]),

  // Warehouse and corridor clutter.
  box('warehouse/rack', 'shelf-metal', [7.3, 7.9], [0, 2.2], [2, 5]),
  box('warehouse/box-1', 'cardboard', [3.7, 4.3], [0, 0.6], [4.5, 5.1]),
  box('warehouse/box-2', 'cardboard', [3.75, 4.25], [0.6, 1.1], [4.55, 5.05]),
  box('warehouse/box-3', 'cardboard', [4.4, 5.0], [0, 0.6], [4.6, 5.2]),
  box('warehouse/box-4', 'cardboard', [6.8, 7.6], [0, 0.8], [0.6, 1.4]),
  box('warehouse/box-5', 'cardboard', [6.9, 7.5], [0.8, 1.4], [0.7, 1.3]),
  box('corridor/crates', 'cardboard', [-5.8, -5.0], [0, 0.9], [4.8, 5.6]),

  // Office desk with the CCTV monitor facing the chair.
  box('office/desk', 'desk', [-1.3, 1.3], [0, 0.75], [2.35, 3.05]),
  box('office/monitor', 'metal-dark', [-0.45, 0.45], [0.75, 1.35], [2.55, 2.75]),
  box('office/monitor-screen', 'screen', [-0.4, 0.4], [0.8, 1.3], [2.75, 2.77]),
];

/** Ceiling fixtures: an emissive tube plus the point light under it. */
export interface Lamp {
  readonly key: string;
  readonly position: Vec3;
  readonly color: Vec3;
  readonly intensity: number;
  readonly range: number;
  readonly tube?: Vec3;
}

/** Store ceiling lights at night: most on, one dying, one dead (intensity 0 keeps its tube dark). */
const STORE_LAMP_INTENSITY: Readonly<Record<string, number>> = {
  '-3,-9': 3, '0,-9': 0.4, '3,-9': 3,
  '-3,-4': 2.5, '0,-4': 3, '3,-4': 0,
};

export const LAMPS: readonly Lamp[] = [
  ...[-3, 0, 3].flatMap((x) => [-9, -4].map((z): Lamp => ({
    key: `lamp/store-${x}-${-z}`,
    position: [x, 2.8, z],
    color: [0.88, 0.94, 1.0],
    intensity: STORE_LAMP_INTENSITY[`${x},${z}`] ?? 3,
    range: 8,
    tube: [1.2, 0.05, 0.25],
  }))),
  { key: 'lamp/fridge', position: [4.7, 1.3, -6.5], color: [0.65, 0.82, 1.0], intensity: 2.2, range: 4.5 },
  { key: 'lamp/street', position: [0, 2.6, -14], color: [0.5, 0.6, 0.9], intensity: 3, range: 6 },
  // Corridor and warehouse lights stay away from the office doors, so a robot waiting at a door
  // is only a dim shape until the player switches on that door's light.
  { key: 'lamp/corridor', position: [-4.6, 2.75, 0.8], color: [1.0, 0.85, 0.6], intensity: 0.7, range: 3.3, tube: [0.8, 0.05, 0.2] },
  { key: 'lamp/warehouse', position: [6.4, 2.75, 1.4], color: [0.9, 0.9, 1.0], intensity: 0.8, range: 3.8, tube: [0.8, 0.05, 0.2] },
  { key: 'lamp/desk', position: [0.4, 1.1, 2.7], color: [1.0, 0.78, 0.5], intensity: 0.8, range: 2.0 },
  { key: 'lamp/monitor', position: [0, 0.95, 3.4], color: [0.4, 0.8, 0.7], intensity: 0.35, range: 2.2 },
  { key: 'lamp/exit-sign', position: [-4.5, 2.4, -0.4], color: [0.2, 1.0, 0.4], intensity: 0.6, range: 3 },
];

/** Seated eye position in the office; the view turns left and right from facing -Z. */
export const OFFICE_EYE: Vec3 = [0, 1.25, 4.7];
/** How far the office view turns toward each door, in radians. */
export const OFFICE_MAX_YAW = 1.1;

/** Settled CCTV picture: a light film grain and fringe that keep robots readable. */
export const CCTV_LENS_REST = {
  vignetteIntensity: 0.4,
  vignetteRadius: 0.5,
  vignetteSoftness: 0.6,
  vignetteColor: [0, 0, 0] as Vec3,
  chromaticAberration: 0.4,
  chromaticAberrationStartOffset: 0.25,
  grainIntensity: 0.06,
  grainSize: 1,
} as const;
/** Picture right after the feed switches; it settles back to CCTV_LENS_REST. */
export const CCTV_LENS_SWITCH = { grainIntensity: 0.55, chromaticAberration: 3.5 } as const;
/** Exponential settle time constant in seconds (the feed is clean after about five of these). */
export const CCTV_SETTLE_SECONDS = 0.3;

export interface CctvCamera {
  readonly key: string;
  readonly label: string;
  readonly eye: Vec3;
  readonly target: Vec3;
}

export const CCTV_CAMERAS: readonly CctvCamera[] = [
  { key: 'cctv/1', label: '입구', eye: [-5.6, 2.75, -6.5], target: [0.5, 0.8, -11.5] },
  { key: 'cctv/2', label: '계산대', eye: [-1.0, 2.75, -11.6], target: [-4.5, 0.8, -8.5] },
  { key: 'cctv/3', label: '음료 냉장고', eye: [3.6, 2.75, -11.6], target: [5.0, 0.8, -3.5] },
  { key: 'cctv/4', label: '과자 진열대', eye: [-5.6, 2.75, -1.2], target: [2.0, 0.6, -7.0] },
  { key: 'cctv/5', label: '창고', eye: [7.6, 2.75, 5.6], target: [3.5, 0.6, 0.8] },
  { key: 'cctv/6', label: '관리실 앞 복도', eye: [-5.6, 2.75, 0.4], target: [-2.6, 0.6, 4.6] },
];

/** Office shutters sit in the door openings; open ones are raised into the lintel. */
export const SHUTTERS = {
  left: { key: 'shutter/left', x: -2 },
  right: { key: 'shutter/right', x: 2 },
} as const;
export const SHUTTER_SIZE: Vec3 = [0.08, 2.3, 1.2];
export const SHUTTER_Z = 4.0;
export const SHUTTER_OPEN_Y = 3.45;
export const SHUTTER_CLOSED_Y = 1.15;

/** Lights outside each office door (off until the player switches them on) and the power-cut light. */
export const DOOR_LIGHTS = {
  left: { key: 'lamp/door-left', position: [-2.9, 2.2, 4.0] as Vec3 },
  right: { key: 'lamp/door-right', position: [2.9, 2.2, 4.0] as Vec3 },
} as const;
export const DOOR_LIGHT_INTENSITY = 2.5;
export const DOOR_LIGHT_COLOR: Vec3 = [1.0, 0.92, 0.75];
export const EMERGENCY_LIGHT = { key: 'lamp/emergency', position: [0, 2.7, 4.6] as Vec3, color: [1.0, 0.1, 0.08] as Vec3 };
export const EMERGENCY_LIGHT_INTENSITY = 0.6;
/** Office lights that go dark when the power fails, and the store light that is dying. */
export const OFFICE_LAMP_KEYS = ['lamp/desk', 'lamp/monitor'] as const;
export const DYING_LAMP_KEY = 'lamp/store-0-9';
export const MONITOR_SCREEN_KEY = 'office/monitor-screen';
