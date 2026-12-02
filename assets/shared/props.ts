/**
 * Store props on top of the block layout (layout.ts): gondolas and a wall shelf full of goods, the
 * drinks cooler, counter fittings, floor and ceiling tiles, clutter in the back rooms and a few
 * things on the office desk. Each group is one merged, vertex-coloured mesh (geometry.pack.ts)
 * placed once by the scene. Everything derives from fixed seeds, so the Pack build stays cached.
 */
import { rng, type Rng } from '@forgeax/engine/math';
import { CCTV_CAMERAS, WALL_HEIGHT, type Vec3 } from './layout.ts';
import {
  DOWN,
  dot,
  hex,
  mixRgb,
  PropBatch,
  shade,
  SHAPES,
  UP,
  type Paint,
  type PropGeometry,
  type Range,
  type Rgb,
  type ShapeName,
} from './prop-kit.ts';
import { SIGN_ATLAS, signAspect, type SignName } from './sign-atlas.ts';

/**
 * One merged mesh per material (surfaces.ts PROP_SURFACES). `lit` is unlit (cooler and display
 * light); `print` and `lightbox` carry the sign atlas, lit by the room or by themselves.
 */
export const PROP_GROUPS = ['goods', 'matte', 'metal', 'lit', 'floor', 'print', 'lightbox'] as const;
export type PropGroup = (typeof PROP_GROUPS)[number];

interface Bounds {
  readonly x: Range;
  readonly y: Range;
  readonly z: Range;
}

/** A piece of furniture the rules test keeps clear of robot routes. */
export interface Footprint {
  readonly key: string;
  readonly center: Vec3;
  readonly size: Vec3;
}

const footprint = (key: string, { x, y, z }: Bounds): Footprint => ({
  key,
  center: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2],
  size: [x[1] - x[0], y[1] - y[0], z[1] - z[0]],
});
const order = (a: number, b: number): Range => (a < b ? [a, b] : [b, a]);
const mid = (range: Range) => (range[0] + range[1]) / 2;

// ---------------------------------------------------------------------------------------------
// Where things stand. Robot routes (robots.ts) run along x = -4.5, -1.3 and 4.1 and z = -0.8.

const GONDOLA_X = [-2.6, 0, 2.6] as const;
const GONDOLA_Z: Range = [-8.5, -1.5];
const GONDOLA_HALF = 0.45;
const GONDOLA_TOP = 1.6;
const GONDOLA_LEVELS = [0.12, 0.52, 0.92, 1.32];
const BOARD = 0.025;

const WALL_SHELF: Bounds = { x: [-5.9, -5.43], y: [0, 1.95], z: [-8.9, -1.2] };
const WALL_SHELF_LEVELS = [0.12, 0.49, 0.86, 1.23, 1.6];

/** The drinks cooler on the east wall: six glass doors facing -X, door handles out to x 5.09. */
const COOLER: Bounds = { x: [5.09, 5.9], y: [0, 2.2], z: [-10.5, -2.5] };
const COOLER_FACE = 5.15;
const COOLER_MULLIONS = [-10.4, -9.1, -7.8, -6.5, -5.2, -3.9, -2.6];
const COOLER_LEVELS = [0.17, 0.62, 1.07, 1.52];

/** Behind the counter: a low cabinet and the cigarette display above it, on the front wall. */
const BACK_CABINET: Bounds = { x: [-5.88, -3.3], y: [0, 0.93], z: [-11.9, -11.45] };
const CIGARETTE_RACK: Bounds = { x: [-5.85, -3.35], y: [1.12, 2.38], z: [-11.88, -11.64] };
const ATM: Bounds = { x: [5.22, 5.88], y: [0, 1.8], z: [-11.85, -11.0] };
const FREEZER: Bounds = { x: [-2.95, -1.85], y: [0, 0.84], z: [-11.86, -11.14] };
const BINS: Bounds = { x: [1.85, 3.05], y: [0, 0.82], z: [-11.86, -11.46] };
const RACK: Bounds = { x: [7.3, 7.9], y: [0, 2.2], z: [2, 5] };
const PALLET: Bounds = { x: [2.35, 3.35], y: [0, 1.0], z: [0.35, 1.35] };
/** Out of the office's view through the left door, so it is never mistaken for a robot there. */
const MOP_BUCKET: Bounds = { x: [-4.8, -4.36], y: [0, 1.3], z: [4.95, 5.39] };
const WET_FLOOR_SIGN: Bounds = { x: [-3.65, -3.15], y: [0, 0.62], z: [5.2, 5.56] };
const CARTONS: readonly (readonly [string, Bounds])[] = [
  ['warehouse/carton-1', { x: [3.7, 4.3], y: [0, 0.6], z: [4.5, 5.1] }],
  ['warehouse/carton-2', { x: [3.76, 4.24], y: [0.6, 1.05], z: [4.56, 5.04] }],
  ['warehouse/carton-3', { x: [4.4, 5.0], y: [0, 0.6], z: [4.6, 5.2] }],
  ['warehouse/carton-4', { x: [6.8, 7.6], y: [0, 0.8], z: [0.6, 1.4] }],
  ['warehouse/carton-5', { x: [6.9, 7.5], y: [0.8, 1.35], z: [0.7, 1.3] }],
  ['warehouse/carton-6', { x: [5.15, 5.6], y: [0, 0.42], z: [5.3, 5.8] }],
  ['corridor/carton-1', { x: [-5.8, -5.05], y: [0, 0.55], z: [4.8, 5.6] }],
  ['corridor/carton-2', { x: [-5.7, -5.15], y: [0.55, 0.95], z: [4.9, 5.45] }],
];

export const PROP_FOOTPRINTS: readonly Footprint[] = [
  ...GONDOLA_X.map((x, index) =>
    footprint(`gondola/${index}`, { x: [x - GONDOLA_HALF, x + GONDOLA_HALF], y: [0, GONDOLA_TOP], z: GONDOLA_Z })),
  footprint('wall-shelf', WALL_SHELF),
  footprint('cooler', COOLER),
  footprint('back-cabinet', BACK_CABINET),
  footprint('atm', ATM),
  footprint('freezer', FREEZER),
  footprint('bins', BINS),
  footprint('warehouse/rack', RACK),
  footprint('warehouse/pallet', PALLET),
  footprint('corridor/mop-bucket', MOP_BUCKET),
  footprint('corridor/wet-floor-sign', WET_FLOOR_SIGN),
  ...CARTONS.map(([key, bounds]) => footprint(key, bounds)),
];

// ---------------------------------------------------------------------------------------------
// Colours (sRGB hex, converted to linear).

const BRAND = hex(0x14a38b);
const SHELF_PAINT = hex(0xd5d8dc);
const SHELF_SHADOW = hex(0x9da3aa);
const SHELF_BASE = hex(0x2f3338);
const RAIL = hex(0xf1f1ec);
const TAG_WHITE = hex(0xf8f8f2);
const TAG_YELLOW = hex(0xffd23f);
const TAG_SALE = hex(0xe03131);
const DARK = hex(0x1c1e22);
const OFF_WHITE = hex(0xe9e7df);
const CARDBOARD = hex(0xb08455);
const CARDBOARD_DARK = hex(0x8c6239);
const TAPE = hex(0xc9a46a);

type Kit = Readonly<Record<PropGroup, PropBatch>>;
const WHITE: Rgb = [1, 1, 1];

/** A sign `height` tall and as wide as its artwork, centred on `center` and facing `normal`. */
function sign(batch: PropBatch, name: SignName, center: Vec3, normal: Vec3, height: number, tint: Rgb = WHITE): void {
  batch.panel(center, normal, height * signAspect(name), height, tint, SIGN_ATLAS[name]);
}

// ---------------------------------------------------------------------------------------------
// Goods.

type Variant = readonly [body: number, label: number, cap?: number];

interface Goods {
  readonly shape: 'box' | Exclude<ShapeName, 'box' | 'cylinder'>;
  /** Along the shelf; the diameter of round goods. */
  readonly width: Range;
  readonly height: Range;
  /** Front-to-back depth of a box (round goods are as deep as they are wide). */
  readonly depth?: number;
  /** How many stand one behind the other. */
  readonly rows?: number;
  /** Stack up to this many when they fit under the next shelf. */
  readonly stack?: number;
  readonly repeat: Range;
  readonly variants: readonly Variant[];
  readonly weight?: number;
}
type Category = readonly Goods[];

const SNACKS: Category = [
  { shape: 'box', width: [0.16, 0.22], height: [0.24, 0.3], depth: 0.3, repeat: [2, 4], weight: 3, variants: [
    [0xd62828, 0xffd60a], [0xf6bd29, 0xd62828], [0xf77f00, 0xffffff], [0x1d4e89, 0xffd60a],
    [0x2a9d55, 0xffffff], [0x6a4c93, 0xffd60a], [0xaeb6bf, 0xd62828], [0x222222, 0xf77f00]] },
  { shape: 'box', width: [0.1, 0.15], height: [0.15, 0.22], depth: 0.26, repeat: [2, 4], weight: 2, variants: [
    [0xe63946, 0xfefae0], [0xf4a261, 0x264653], [0x2a9d8f, 0xffffff], [0xe9c46a, 0x9d0208], [0x264653, 0xe9c46a]] },
  { shape: 'can', width: [0.075, 0.08], height: [0.22, 0.25], rows: 2, repeat: [3, 5], variants: [
    [0xc1121f, 0xffffff, 0xc1121f], [0x2b9348, 0xffffff, 0x2b9348], [0x1d3557, 0xffd60a, 0x1d3557], [0xf77f00, 0xffffff, 0xf77f00]] },
];

const SWEETS: Category = [
  { shape: 'box', width: [0.08, 0.14], height: [0.1, 0.16], depth: 0.24, stack: 2, repeat: [2, 5], weight: 3, variants: [
    [0x7f4f24, 0xfff1e6], [0xd4a373, 0x3d2b1f], [0xe76f51, 0xffffff], [0x6d597a, 0xffd60a],
    [0x3a86ff, 0xffffff], [0xff006e, 0xffffff], [0xffbe0b, 0x7f4f24]] },
  { shape: 'box', width: [0.12, 0.18], height: [0.18, 0.24], depth: 0.26, repeat: [2, 4], weight: 2, variants: [
    [0xff595e, 0xffffff], [0xffca3a, 0xd62828], [0x8ac926, 0xffffff], [0x1982c4, 0xffffff], [0x6a4c93, 0xffca3a]] },
  { shape: 'can', width: [0.1, 0.11], height: [0.12, 0.15], rows: 2, repeat: [2, 4], variants: [
    [0xf72585, 0xffffff, 0xffffff], [0x4cc9f0, 0xffffff, 0xffffff], [0xffd60a, 0xd62828, 0xd62828]] },
];

const RAMEN: Category = [
  { shape: 'cup', width: [0.1, 0.12], height: [0.09, 0.11], rows: 2, stack: 2, repeat: [3, 6], weight: 3, variants: [
    [0xc1121f, 0xffffff, 0xf1f1f1], [0xe85d04, 0xffd60a, 0xf1f1f1], [0xffba08, 0xc1121f, 0xf1f1f1],
    [0xf8f9fa, 0xc1121f, 0xd9d9d9], [0x1b1b1b, 0xe85d04, 0xd9d9d9], [0x2d6a4f, 0xffffff, 0xf1f1f1]] },
  { shape: 'box', width: [0.26, 0.32], height: [0.1, 0.12], depth: 0.3, stack: 2, repeat: [1, 3], weight: 2, variants: [
    [0xc1121f, 0xffd60a], [0xe85d04, 0xffffff], [0xffba08, 0xc1121f], [0x370617, 0xffd60a], [0x1b1b1b, 0xe85d04]] },
  { shape: 'cup', width: [0.15, 0.16], height: [0.08, 0.09], rows: 2, stack: 3, repeat: [2, 4], variants: [
    [0xd00000, 0xffffff, 0xf1f1f1], [0xf48c06, 0x03071e, 0xf1f1f1], [0x03071e, 0xd00000, 0xd9d9d9]] },
];

const PANTRY: Category = [
  { shape: 'can', width: [0.075, 0.09], height: [0.07, 0.1], rows: 2, stack: 3, repeat: [3, 6], weight: 2, variants: [
    [0xc9a227, 0xb23a48, 0xc0c0c0], [0xb23a48, 0xffffff, 0xc0c0c0], [0x1d3557, 0xffd60a, 0xc0c0c0], [0xe9edc9, 0x588157, 0xc0c0c0]] },
  { shape: 'box', width: [0.12, 0.14], height: [0.16, 0.19], depth: 0.26, repeat: [3, 5], weight: 2, variants: [
    [0xffb703, 0x9b2226], [0xfb8500, 0xffffff], [0x9b2226, 0xffb703], [0x283618, 0xfefae0]] },
  { shape: 'can', width: [0.12, 0.13], height: [0.05, 0.06], rows: 2, stack: 3, repeat: [2, 4], variants: [
    [0xf8f9fa, 0xd00000, 0xf1f1f1], [0xe9ecef, 0x2b9348, 0xf1f1f1]] },
];

const WATER_AND_JUICE: Category = [
  { shape: 'bottle', width: [0.1, 0.105], height: [0.29, 0.31], rows: 2, repeat: [4, 7], weight: 2, variants: [
    [0xcfe8ff, 0x0077b6, 0x0077b6], [0xd8f3ff, 0x2a9d8f, 0xffffff], [0xe0f2fe, 0x1d4e89, 0x1d4e89]] },
  { shape: 'box', width: [0.09, 0.1], height: [0.22, 0.25], depth: 0.1, rows: 3, repeat: [3, 5], weight: 2, variants: [
    [0xffb703, 0xffffff], [0xf94144, 0xffffff], [0x90be6d, 0xffffff], [0xf8961e, 0x2b9348], [0xffffff, 0x0077b6]] },
  { shape: 'bottle', width: [0.066, 0.07], height: [0.2, 0.22], rows: 2, repeat: [4, 6], variants: [
    [0xcfe8ff, 0x0077b6, 0xffffff], [0xb5651d, 0xf1faee, 0xc1121f]] },
];

const HOUSEHOLD: Category = [
  { shape: 'box', width: [0.22, 0.26], height: [0.09, 0.11], depth: 0.3, stack: 3, repeat: [1, 3], weight: 2, variants: [
    [0xf8f9fa, 0x74c69d], [0xbde0fe, 0xffffff], [0xffc8dd, 0xffffff], [0xcaffbf, 0x2b9348], [0xfdffb6, 0xf77f00]] },
  { shape: 'bottle', width: [0.08, 0.1], height: [0.2, 0.27], rows: 2, repeat: [2, 4], weight: 2, variants: [
    [0x00b4d8, 0xffffff, 0x03045e], [0xf72585, 0xffffff, 0xf8f9fa], [0x7209b7, 0xffffff, 0xf8f9fa],
    [0x52b788, 0xffffff, 0x1b4332], [0xf8f9fa, 0x03045e, 0x03045e], [0xffd166, 0xef476f, 0xef476f]] },
  { shape: 'box', width: [0.18, 0.22], height: [0.05, 0.06], depth: 0.2, stack: 4, repeat: [1, 2], variants: [
    [0xe63946, 0xffffff], [0x457b9d, 0xffffff], [0xf1faee, 0xe63946], [0x2a9d8f, 0xffffff]] },
  { shape: 'box', width: [0.12, 0.16], height: [0.24, 0.3], depth: 0.2, repeat: [1, 3], variants: [
    [0xff9f1c, 0xffffff], [0x2ec4b6, 0xffffff], [0xe71d36, 0xfdfffc], [0x011627, 0x2ec4b6]] },
];

const PET_SMALL: Goods = { shape: 'bottle', width: [0.066, 0.068], height: [0.2, 0.22], rows: 2, repeat: [3, 6], variants: [
  [0x2b1611, 0xd62828, 0xd62828], [0xc7f9cc, 0x2b9348, 0x2b9348], [0xf77f00, 0xffffff, 0xf77f00], [0xcfe8ff, 0x0077b6, 0x0077b6],
  [0xb5651d, 0xf1faee, 0x2b9348], [0xcaf0f8, 0x0096c7, 0x0096c7], [0xd4a373, 0x3d2b1f, 0x3d2b1f]] };
const PET_LARGE: Goods = { shape: 'bottle', width: [0.09, 0.095], height: [0.3, 0.32], rows: 2, repeat: [2, 4], variants: [
  [0x2b1611, 0xd62828, 0xd62828], [0xc7f9cc, 0x2b9348, 0x2b9348], [0xcfe8ff, 0x0077b6, 0x0077b6], [0xf77f00, 0xffffff, 0xf77f00]] };
const CANS: Goods = { shape: 'can', width: [0.066, 0.066], height: [0.12, 0.123], rows: 2, stack: 2, repeat: [4, 8], variants: [
  [0xd62828, 0xffffff, 0xc0c0c0], [0x2b9348, 0xffffff, 0xc0c0c0], [0x111111, 0x70e000, 0xc0c0c0],
  [0xe9c46a, 0x1d3557, 0xc0c0c0], [0x6f4518, 0xf1faee, 0xc0c0c0], [0x1d4e89, 0xe5e5e5, 0xc0c0c0]] };
const MILK: Goods = { shape: 'box', width: [0.07, 0.075], height: [0.19, 0.2], depth: 0.07, rows: 3, repeat: [3, 6], variants: [
  [0xf8f9fa, 0x0077b6], [0x6f4518, 0xffffff], [0xffafcc, 0xffffff]] };
const BANANA_MILK: Goods = { shape: 'cup', width: [0.075, 0.08], height: [0.11, 0.12], rows: 2, stack: 2, repeat: [4, 8], variants: [
  [0xffd60a, 0x0077b6, 0xf8f9fa], [0xff8fab, 0xffffff, 0xf8f9fa], [0x95d5b2, 0xffffff, 0xf8f9fa]] };
const SOJU: Goods = { shape: 'bottle', width: [0.064, 0.066], height: [0.22, 0.23], rows: 2, repeat: [4, 8], variants: [
  [0x2d6a4f, 0xf8f9fa, 0x2d6a4f], [0x40916c, 0xffffff, 0x1b4332]] };
/** Cooler shelves, lowest first. */
const COOLER_STOCK: readonly Category[] = [
  [{ ...PET_LARGE, weight: 2 }, CANS],
  [{ ...PET_SMALL, weight: 2 }, MILK],
  [{ ...CANS, weight: 2 }, BANANA_MILK, PET_SMALL],
  [SOJU, CANS, PET_SMALL],
];

function pickWeighted(random: Rng, items: Category): Goods {
  const total = items.reduce((sum, item) => sum + (item.weight ?? 1), 0);
  let roll = random.next() * total;
  for (const item of items) {
    roll -= item.weight ?? 1;
    if (roll < 0) return item;
  }
  return items[items.length - 1]!;
}

/** Packaging: the front face brightest toward its top, the top a little darker, the sides darker still. */
const boxPaint = (body: Rgb, facing: Vec3): Paint => (normal, local) => {
  if (dot(normal, facing) > 0.5) return shade(body, 0.92 + 0.2 * (local[1] + 0.5));
  return normal[1] > 0.5 ? shade(body, 0.9) : shade(body, 0.66);
};

/** Round goods: a label band around the middle and a cap or lid on top. */
const roundPaint = (shape: ShapeName, body: Rgb, label: Rgb, cap: Rgb): Paint => (normal, local) => {
  if (shape === 'bottle') return local[1] > 0.3 ? cap : local[1] > -0.3 ? label : body;
  if (normal[1] > 0.7) return cap;
  return Math.abs(local[1]) < 0.25 ? label : body;
};

/** Unlit goods (the cooler) get their shading baked: lit from the doors and from above. */
const bake = (paint: Paint, facing: Vec3): Paint => (normal, local) => {
  const color = typeof paint === 'function' ? paint(normal, local) : paint;
  return shade(color, 0.42 + 0.58 * Math.max(0, dot(normal, facing)) + 0.18 * Math.max(0, normal[1]));
};

interface ShelfSide {
  /** x of the face goods stand against, and of the shelf's front edge. Goods face from back to front. */
  readonly back: number;
  readonly front: number;
  readonly z: Range;
  /** Tops of the boards, lowest first. */
  readonly levels: readonly number[];
  /** Highest point goods on the top board may reach. */
  readonly ceiling: number;
}

/**
 * Stand a run of `count` identical products on a shelf from `z` on: the front row one by one (stacked
 * when there is room), and the rows behind it as one darker block, which is all a CCTV camera sees.
 */
function placeRun(batch: PropBatch, goods: Goods, variant: Variant, side: ShelfSide, y: number, z: number, count: number,
  width: number, gap: number, height: number, room: number, lit: boolean): void {
  const s = Math.sign(side.front - side.back);
  const facing: Vec3 = [s, 0, 0];
  const back: Vec3 = [-s, 0, 0];
  const body = hex(variant[0]);
  const label = hex(variant[1]);
  const cap = hex(variant[2] ?? variant[1]);
  const available = Math.abs(side.front - side.back) - 0.01;
  const stack = Math.max(1, Math.min(goods.stack ?? 1, Math.floor(room / height)));
  const finish = (paint: Paint) => (lit ? bake(paint, facing) : paint);
  const depth = goods.shape === 'box' ? Math.min(goods.depth ?? available, available) : width;
  const length = count * (width + gap) - gap;
  for (let level = 0; level < stack; level += 1) {
    const bottom = y + height * level;
    // Identical boxes side by side read as one block with a label per box; round goods keep their silhouettes.
    if (goods.shape === 'box') {
      batch.add(SHAPES.box, [side.front - s * (depth / 2), bottom + height * 0.4925, z + length / 2], [depth, height * 0.985, length],
        finish(boxPaint(body, facing)), [DOWN, back]);
    }
    for (let index = 0; index < count; index += 1) {
      const zc = z + index * (width + gap) + width / 2;
      if (goods.shape === 'box') {
        batch.panel([side.front + s * 0.0015, bottom + height * 0.62, zc], facing, width * 0.72, height * 0.34, label);
      } else {
        batch.add(SHAPES[goods.shape], [side.front - s * (depth / 2), bottom + height * 0.5, zc], [width, height * 0.985, width],
          finish(roundPaint(goods.shape, body, label, cap)), [DOWN]);
      }
    }
  }
  const rows = Math.min(goods.rows ?? 1, Math.floor(available / (depth + 0.004)));
  if (rows < 2) return;
  const behind = (rows - 1) * (depth + 0.004);
  const x0 = side.front - s * (depth + 0.004);
  batch.span(order(x0, x0 - s * behind), [y, y + height * stack * 0.97], [z + 0.004, z + count * (width + gap) - gap - 0.004],
    finish(shade(body, 0.5)), [DOWN, back]);
}

/** Fill every board of a shelf side with runs of products, with a price tag under each run. */
function stockShelf(batch: PropBatch, tags: PropBatch | undefined, side: ShelfSide, stock: (level: number) => Category,
  random: Rng, lit: boolean): void {
  const s = Math.sign(side.front - side.back);
  side.levels.forEach((y, level) => {
    const next = side.levels[level + 1];
    const room = (next !== undefined ? next - BOARD - 0.03 : side.ceiling) - y;
    const fitting = stock(level).filter((goods) => goods.height[0] <= room);
    if (fitting.length === 0) return;
    let z = side.z[0] + 0.015;
    for (;;) {
      const goods = pickWeighted(random, fitting);
      const width = random.range(goods.width[0], goods.width[1]);
      const height = Math.min(random.range(goods.height[0], goods.height[1]), room);
      const variant = random.pick(goods.variants)!;
      const gap = 0.006 + random.next() * 0.006;
      const count = Math.min(random.int(goods.repeat[0], goods.repeat[1]), Math.floor((side.z[1] - z) / (width + gap)));
      if (count <= 0) break;
      const start = z;
      placeRun(batch, goods, variant, side, y, z, count, width, gap, height, room, lit);
      z += count * (width + gap);
      if (tags) {
        const roll = random.next();
        tags.panel([side.front + s * 0.0235, y - 0.022, (start + z - gap) / 2], [s, 0, 0], Math.min(0.055, (z - start) * 0.8), 0.026,
          roll < 0.12 ? TAG_SALE : roll < 0.35 ? TAG_YELLOW : TAG_WHITE);
      }
      z += 0.012;
    }
  });
}

/** Boards and the white price rail along their front edges. */
function shelfBoards(kit: Kit, side: ShelfSide): void {
  const s = Math.sign(side.front - side.back);
  for (const y of side.levels) {
    kit.metal.span(order(side.back, side.front + s * 0.01), [y - BOARD, y], side.z,
      (normal) => (normal[1] > 0.5 ? SHELF_PAINT : SHELF_SHADOW));
    kit.matte.span(order(side.front + s * 0.01, side.front + s * 0.022), [y - 0.048, y + 0.004], side.z, RAIL);
  }
}

// ---------------------------------------------------------------------------------------------
// Fittings.

const GONDOLA_STOCK: readonly (readonly [west: Category, east: Category])[] = [
  [SNACKS, PANTRY],
  [SWEETS, RAMEN],
  [SNACKS, WATER_AND_JUICE],
];

function gondola(kit: Kit, index: number, x: number, random: Rng): void {
  const [z0, z1] = GONDOLA_Z;
  kit.metal.span([x - GONDOLA_HALF, x + GONDOLA_HALF], [0, 0.1], [z0, z1], SHELF_BASE, [DOWN]);
  kit.metal.span([x - 0.035, x + 0.035], [0.1, GONDOLA_TOP], [z0 + 0.02, z1 - 0.02], SHELF_PAINT, [DOWN]);
  for (let bay = 0; bay <= 6; bay += 1) {
    const z = z0 + 0.04 + (bay * (z1 - z0 - 0.08)) / 6;
    kit.metal.span([x - 0.045, x + 0.045], [0.1, GONDOLA_TOP + 0.015], [z - 0.02, z + 0.02], SHELF_SHADOW, [DOWN]);
  }
  // End panels: the store colour below, white above.
  for (const [a, b] of [[z0 - 0.025, z0], [z1, z1 + 0.025]] as const) {
    kit.matte.span([x - GONDOLA_HALF, x + GONDOLA_HALF], [0, 1.0], [a, b], BRAND, [DOWN]);
    kit.matte.span([x - GONDOLA_HALF, x + GONDOLA_HALF], [1.0, GONDOLA_TOP], [a, b], SHELF_PAINT);
  }
  const stock = GONDOLA_STOCK[index]!;
  for (const s of [-1, 1] as const) {
    const side: ShelfSide = {
      back: x + s * 0.035, front: x + s * 0.43, z: [z0 + 0.03, z1 - 0.03], levels: GONDOLA_LEVELS, ceiling: GONDOLA_TOP + 0.04,
    };
    shelfBoards(kit, side);
    stockShelf(kit.goods, kit.matte, side, () => stock[s < 0 ? 0 : 1], random.fork(s < 0 ? 'west' : 'east'), false);
  }
}

function wallShelf(kit: Kit, random: Rng): void {
  const { x: [x0, x1], y: [, top], z: [z0, z1] } = WALL_SHELF;
  kit.metal.span([x0, x0 + 0.03], [0, top], [z0, z1], SHELF_PAINT, [DOWN, [-1, 0, 0]]);
  kit.metal.span([x0, x1], [0, 0.1], [z0, z1], SHELF_BASE, [DOWN, [-1, 0, 0]]);
  for (const [a, b] of [[z0, z0 + 0.03], [z1 - 0.03, z1]] as const) kit.metal.span([x0, x1], [0, top], [a, b], SHELF_SHADOW, [DOWN]);
  kit.matte.span([x0, x1 + 0.01], [top - 0.12, top], [z0, z1], BRAND);
  const side: ShelfSide = { back: x0 + 0.03, front: x1 - 0.02, z: [z0 + 0.04, z1 - 0.04], levels: WALL_SHELF_LEVELS, ceiling: top - 0.14 };
  shelfBoards(kit, side);
  stockShelf(kit.goods, kit.matte, side, () => HOUSEHOLD, random, false);
}

function cooler(kit: Kit, random: Rng): void {
  const { y: [, top], z: [z0, z1] } = COOLER;
  const frame = hex(0x2b2e33);
  const handle = hex(0xb9bec4);
  kit.metal.span([COOLER_FACE, 5.9], [0, 0.15], [z0, z1], frame, [DOWN]);
  kit.metal.span([COOLER_FACE, 5.9], [1.98, top], [z0, z1], frame);
  kit.metal.span([COOLER_FACE, 5.9], [0.15, 1.98], [z0, z0 + 0.1], frame);
  kit.metal.span([COOLER_FACE, 5.9], [0.15, 1.98], [z1 - 0.1, z1], frame);
  // Lit inside: a pale back wall, white shelves, and LED strips down every door frame.
  kit.lit.panel([5.869, 1.065, mid(COOLER.z)], [-1, 0, 0], z1 - z0 - 0.2, 1.83, hex(0x8fa3b5));
  kit.lit.panel([COOLER_FACE - 0.001, 2.09, mid(COOLER.z)], [-1, 0, 0], z1 - z0 - 0.12, 0.15, hex(0x3b4650));
  for (const y of COOLER_LEVELS) {
    kit.lit.span([5.2, 5.86], [y - 0.02, y], [z0 + 0.1, z1 - 0.1], (normal) => (normal[1] > 0.5 ? hex(0xc8d2dc) : hex(0x6c7884)));
    kit.lit.panel([5.199, y - 0.014, mid(COOLER.z)], [-1, 0, 0], z1 - z0 - 0.2, 0.028, hex(0xf4f4f0));
  }
  COOLER_MULLIONS.forEach((z, index) => {
    kit.metal.span([5.12, 5.18], [0.15, 1.98], [z - 0.025, z + 0.025], frame);
    kit.lit.panel([5.119, 1.065, z], [-1, 0, 0], 0.016, 1.76, [2.4, 2.6, 2.8]);
    const next = COOLER_MULLIONS[index + 1];
    if (next === undefined) return;
    // Door rails and a handle near the door's free edge.
    kit.metal.span([5.12, 5.18], [0.15, 0.21], [z, next], frame);
    kit.metal.span([5.12, 5.18], [1.92, 1.98], [z, next], frame);
    sign(kit.lightbox, index % 2 === 0 ? 'cooler-a' : 'cooler-b', [COOLER_FACE - 0.002, 2.09, (z + next) / 2], [-1, 0, 0], 0.14,
      [0.9, 0.9, 0.9]);
    const handleZ = index % 2 === 0 ? next - 0.1 : z + 0.1;
    kit.metal.span([5.095, 5.115], [0.78, 1.42], [handleZ - 0.012, handleZ + 0.012], handle);
    const door: ShelfSide = { back: 5.84, front: 5.25, z: [z + 0.04, next - 0.04], levels: COOLER_LEVELS, ceiling: 1.95 };
    stockShelf(kit.lit, undefined, door, (level) => COOLER_STOCK[level]!, random.fork(`door-${index}`), true);
  });
}

function counter(kit: Kit, random: Rng): void {
  const top = hex(0xc9c9c2);
  // Laminate top over the counter block, the store colour along the customer side.
  kit.matte.span([-5.64, -3.16], [1.0, 1.035], [-10.44, -9.56], top);
  kit.matte.span([-5.6, -3.2], [0.64, 0.76], [-9.6, -9.588], BRAND);
  // Card reader, receipt printer and scanner beside the register.
  kit.matte.span([-4.05, -3.9], [1.035, 1.075], [-9.95, -9.76], DARK, [DOWN]);
  kit.lit.panel([-3.975, 1.0755, -9.855], UP, 0.11, 0.12, hex(0x3d8b6e));
  kit.matte.span([-4.92, -4.7], [1.035, 1.16], [-10.25, -10.02], OFF_WHITE, [DOWN]);
  kit.matte.span([-3.74, -3.6], [1.035, 1.22], [-10.14, -10.0], DARK, [DOWN]);
  kit.lit.panel([-3.67, 1.16, -9.9995], [0, 0, 1], 0.1, 0.035, [2.2, 0.15, 0.1]);
  // A stepped stand of gum and sweets at the end of the counter.
  for (let step = 0; step < 3; step += 1) {
    const z: Range = [-10.08 - step * 0.09, -9.99 - step * 0.09];
    const y = 1.035 + step * 0.05;
    kit.metal.span([-3.5, -3.22], [1.035, y + 0.01], z, SHELF_SHADOW, [DOWN]);
    for (let slot = 0; slot < 6; slot += 1) {
      const color = hex(random.pick([0xff006e, 0xffbe0b, 0x3a86ff, 0x8ac926, 0xfb5607, 0xffffff])!);
      kit.goods.span([-3.49 + slot * 0.045, -3.455 + slot * 0.045], [y + 0.01, y + 0.06], [z[0] + 0.01, z[1] - 0.01], color, [DOWN]);
    }
  }
  // Behind the counter: the cabinet, and the cigarette display on the wall above it.
  const cabinet = hex(0x5f646b);
  kit.matte.span(BACK_CABINET.x, [0, 0.9], BACK_CABINET.z, cabinet, [DOWN]);
  kit.matte.span(BACK_CABINET.x, [0.9, 0.93], [-11.9, -11.42], top);
  for (let door = 0; door < 4; door += 1) {
    const x = -5.83 + door * 0.635;
    kit.matte.panel([x + 0.3, 0.46, -11.4495], [0, 0, 1], 0.6, 0.78, shade(cabinet, 0.8));
    kit.metal.span([x + 0.52, x + 0.54], [0.62, 0.78], [-11.449, -11.43], hex(0xb9bec4));
  }
  const { x: [rx0, rx1], y: [ry0, ry1], z: [rz0, rz1] } = CIGARETTE_RACK;
  kit.metal.span([rx0, rx1], [ry0, ry0 + 0.04], [rz0, rz1], SHELF_PAINT);
  kit.metal.span([rx0, rx1], [ry1 - 0.04, ry1], [rz0, rz1], SHELF_PAINT);
  kit.metal.span([rx0, rx0 + 0.03], [ry0, ry1], [rz0, rz1], SHELF_PAINT);
  kit.metal.span([rx1 - 0.03, rx1], [ry0, ry1], [rz0, rz1], SHELF_PAINT);
  kit.lit.panel([mid(CIGARETTE_RACK.x), mid(CIGARETTE_RACK.y), rz0 + 0.01], [0, 0, 1], rx1 - rx0 - 0.06, ry1 - ry0 - 0.08, hex(0x6f6b62));
  const packs = [0xf8f9fa, 0xd62828, 0x1d4e89, 0xc9a227, 0x212529, 0x2b9348, 0x8d99ae, 0x6a4c93, 0x0096c7];
  for (let row = 0; row < 7; row += 1) {
    const y = ry0 + 0.07 + row * 0.162;
    kit.lit.panel([mid(CIGARETTE_RACK.x), y - 0.01, rz1 - 0.01], [0, 0, 1], rx1 - rx0 - 0.06, 0.014, hex(0xc8c8c0));
    for (let x = rx0 + 0.07; x + 0.055 < rx1 - 0.04; x += 0.066) {
      const body = hex(random.pick(packs)!);
      const band = hex(random.pick(packs)!);
      kit.lit.panel([x, y + 0.045, rz1 - 0.04], [0, 0, 1], 0.054, 0.086, shade(body, 0.42));
      kit.lit.panel([x, y + 0.075, rz1 - 0.039], [0, 0, 1], 0.054, 0.024, shade(band, 0.42));
    }
  }
}

function entrance(kit: Kit): void {
  const frame = hex(0x9aa0a6);
  const z: Range = [-12.06, -11.94];
  for (const x of [[-1.56, -1.46], [-0.035, 0.035], [1.46, 1.56]] as const) kit.metal.span(x, [0, 2.4], z, frame);
  kit.metal.span([-1.56, 1.56], [2.32, 2.42], z, frame);
  kit.metal.span([-1.56, 1.56], [0, 0.07], z, frame);
  kit.metal.span([-0.16, -0.13], [0.85, 1.4], [-11.94, -11.91], hex(0xd9dde1));
  kit.metal.span([0.13, 0.16], [0.85, 1.4], [-11.94, -11.91], hex(0xd9dde1));
  // Door sensor on the lintel, with its red eye.
  kit.matte.span([-0.16, 0.16], [2.44, 2.54], [-11.9, -11.8], DARK);
  kit.lit.panel([0.1, 2.49, -11.7995], [0, 0, 1], 0.014, 0.014, [3, 0.2, 0.1]);
}

function atm(kit: Kit): void {
  const { x: [x0, x1], z: [z0, z1] } = ATM;
  const zc = mid(ATM.z);
  kit.matte.span([x0 + 0.04, x1], [0, 1.6], [z0, z1], hex(0x2c3e50), [DOWN]);
  kit.matte.span([x0, x0 + 0.04], [0.8, 1.55], [z0 + 0.06, z1 - 0.06], hex(0x95a5b5));
  kit.matte.span([x0, x1], [1.6, 1.8], [z0, z1], hex(0x1f2d3a));
  sign(kit.lightbox, 'atm', [x0 - 0.0015, 1.7, zc], [-1, 0, 0], 0.14, [1.15, 1.15, 1.15]);
  kit.lit.panel([x0 - 0.001, 1.33, zc], [-1, 0, 0], 0.34, 0.24, hex(0x4aa3b8));
  kit.matte.span([x0 - 0.07, x0], [1.0, 1.04], [zc - 0.17, zc + 0.17], hex(0x5c6b7a));
  kit.matte.panel([x0 - 0.035, 1.0405, zc - 0.05], UP, 0.05, 0.12, DARK);
  kit.lit.panel([x0 - 0.001, 1.13, zc + 0.12], [-1, 0, 0], 0.07, 0.012, [0.2, 1.6, 0.4]);
}

function freezer(kit: Kit, random: Rng): void {
  const { x: [x0, x1], z: [z0, z1] } = FREEZER;
  const body = hex(0xe8ecef);
  // An open tub: four walls round a lit well.
  kit.matte.span([x0, x1], [0, 0.78], [z0, z0 + 0.05], body, [DOWN]);
  kit.matte.span([x0, x1], [0, 0.78], [z1 - 0.05, z1], body, [DOWN]);
  kit.matte.span([x0, x0 + 0.05], [0, 0.78], [z0 + 0.05, z1 - 0.05], body, [DOWN]);
  kit.matte.span([x1 - 0.05, x1], [0, 0.78], [z0 + 0.05, z1 - 0.05], body, [DOWN]);
  kit.matte.span([x0 - 0.004, x1 + 0.004], [0.5, 0.62], [z0 - 0.004, z1 + 0.004], hex(0x1e6fd9), [DOWN, UP]);
  const rim = hex(0xb9bec4);
  kit.metal.span([x0, x1], [0.78, 0.84], [z0, z0 + 0.05], rim);
  kit.metal.span([x0, x1], [0.78, 0.84], [z1 - 0.05, z1], rim);
  kit.metal.span([x0, x0 + 0.05], [0.78, 0.84], [z0, z1], rim);
  kit.metal.span([x1 - 0.05, x1], [0.78, 0.84], [z0, z1], rim);
  // Inside, under the sliding lid: frosty light and rows of ice cream.
  kit.lit.panel([mid(FREEZER.x), 0.62, mid(FREEZER.z)], UP, x1 - x0 - 0.1, z1 - z0 - 0.1, hex(0x7fb3c4));
  const treats = [0xff8fab, 0x8d5524, 0xffd60a, 0x4cc9f0, 0xf8f9fa, 0x2b9348, 0xd62828];
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 7; column += 1) {
      const x = x0 + 0.09 + column * 0.13;
      const z = z0 + 0.1 + row * 0.15;
      const color = hex(random.pick(treats)!);
      kit.lit.add(SHAPES.box, [x, 0.66, z], [0.11, 0.07 + random.next() * 0.04, 0.12], bake(boxPaint(color, UP), UP), [DOWN]);
    }
  }
}

function bins(kit: Kit): void {
  const { z: [z0, z1] } = BINS;
  [0x6c757d, 0x1d4e89, 0x2a9d55].forEach((value, index) => {
    const color = hex(value);
    const x0 = BINS.x[0] + index * 0.41;
    const x1 = x0 + 0.38;
    kit.matte.span([x0, x1], [0, 0.76], [z0, z1], color, [DOWN]);
    kit.matte.span([x0 - 0.01, x1 + 0.01], [0.76, 0.82], [z0 - 0.01, z1 + 0.01], shade(color, 0.7));
    kit.matte.panel([(x0 + x1) / 2, 0.8205, z1 - 0.12], UP, 0.22, 0.06, DARK);
    kit.matte.panel([(x0 + x1) / 2, 0.52, z1 + 0.0015], [0, 0, 1], 0.2, 0.12, TAG_WHITE);
  });
}

function floorTiles(batch: PropBatch, random: Rng): void {
  const size = 0.6;
  const light = hex(0xc4c5c0);
  const dark = hex(0xa9aaa5);
  for (let ix = 0; ix < 20; ix += 1) {
    for (let iz = 0; iz < 20; iz += 1) {
      const x = -6 + (ix + 0.5) * size;
      const z = -12 + (iz + 0.5) * size;
      const base = (ix + iz) % 2 === 0 ? light : dark;
      batch.panel([x, 0.002, z], UP, size - 0.01, size - 0.01, shade(base, 0.96 + random.next() * 0.08));
    }
  }
}

/** Drop-ceiling tiles over the store; the darker ceiling shows between them as the grid. */
function ceilingTiles(batch: PropBatch, random: Rng): void {
  const size = 0.6;
  const tile = hex(0xb4b4ae);
  const stain = hex(0x8d7b62);
  for (let ix = 0; ix < 20; ix += 1) {
    for (let iz = 0; iz < 20; iz += 1) {
      const roll = random.next();
      // One tile is missing over the back of the store.
      if (ix === 15 && iz === 17) continue;
      const color = roll < 0.03 ? mixRgb(tile, stain, 0.6) : shade(tile, 0.94 + random.next() * 0.08);
      batch.panel([-6 + (ix + 0.5) * size, WALL_HEIGHT - 0.004, -12 + (iz + 0.5) * size], DOWN, size - 0.024, size - 0.024, color);
    }
  }
}

/** A dome camera on a short pendant behind each CCTV viewpoint (out of its own picture), red light on. */
function cctvDomes(kit: Kit): void {
  for (const camera of CCTV_CAMERAS) {
    const dx = camera.target[0] - camera.eye[0];
    const dz = camera.target[2] - camera.eye[2];
    const length = Math.hypot(dx, dz) || 1;
    const facing: Vec3 = [dx / length, 0, dz / length];
    const x = camera.eye[0] - facing[0] * 0.16;
    const z = camera.eye[2] - facing[2] * 0.16;
    const y = camera.eye[1] + 0.06;
    kit.metal.span([x - 0.015, x + 0.015], [y + 0.04, WALL_HEIGHT], [z - 0.015, z + 0.015], OFF_WHITE);
    kit.matte.add(SHAPES.cylinder, [x, y + 0.02, z], [0.16, 0.04, 0.16], OFF_WHITE);
    kit.matte.add(SHAPES.cylinder, [x, y - 0.02, z], [0.12, 0.05, 0.12], DARK);
    kit.lit.panel([x + facing[0] * 0.081, y + 0.02, z + facing[2] * 0.081], facing, 0.012, 0.012, [3, 0.15, 0.1]);
  }
}

function carton(kit: Kit, { x, y, z }: Bounds, random: Rng): void {
  const tone = mixRgb(CARDBOARD, CARDBOARD_DARK, random.next());
  kit.matte.span(x, y, z, (normal) => (normal[1] > 0.5 ? shade(tone, 1.08) : Math.abs(normal[0]) > 0.5 ? shade(tone, 0.88) : tone), [DOWN]);
  // Packing tape over the top along the longer side and down both ends.
  const top = y[1];
  if (x[1] - x[0] >= z[1] - z[0]) kit.matte.span([x[0] - 0.002, x[1] + 0.002], [top - 0.05, top + 0.002], [mid(z) - 0.03, mid(z) + 0.03], TAPE, [DOWN]);
  else kit.matte.span([mid(x) - 0.03, mid(x) + 0.03], [top - 0.05, top + 0.002], [z[0] - 0.002, z[1] + 0.002], TAPE, [DOWN]);
  if (random.next() < 0.7) {
    const face = random.int(0, 3);
    const normal: Vec3 = face === 0 ? [1, 0, 0] : face === 1 ? [-1, 0, 0] : face === 2 ? [0, 0, 1] : [0, 0, -1];
    const at: Vec3 = [
      normal[0] === 0 ? mid(x) : normal[0] > 0 ? x[1] + 0.0015 : x[0] - 0.0015,
      y[0] + (y[1] - y[0]) * 0.55,
      normal[2] === 0 ? mid(z) : normal[2] > 0 ? z[1] + 0.0015 : z[0] - 0.0015,
    ];
    kit.matte.panel(at, normal, 0.14, 0.1, TAG_WHITE);
  }
}

function rack(kit: Kit, random: Rng): void {
  const { x: [x0, x1], y: [, top], z: [z0, z1] } = RACK;
  const upright = hex(0x2456a6);
  const beam = hex(0xe8770e);
  for (const x of [x0, x1 - 0.06]) {
    for (const z of [z0, mid(RACK.z) - 0.03, z1 - 0.06]) kit.metal.span([x, x + 0.06], [0, top], [z, z + 0.06], upright, [DOWN]);
  }
  const decks = [0.14, 0.86, 1.56, 2.14];
  decks.forEach((y, level) => {
    for (const x of [x0, x1 - 0.05]) kit.metal.span([x, x + 0.05], [y - 0.08, y], [z0 + 0.06, z1 - 0.06], beam);
    kit.matte.span([x0 + 0.05, x1 - 0.05], [y - 0.025, y], [z0 + 0.06, z1 - 0.06], hex(0x8a8f96));
    const next = decks[level + 1];
    if (next === undefined) return;
    const room = next - 0.1 - y;
    let z = z0 + 0.1;
    let box = 0;
    while (z < z1 - 0.4) {
      const depth = random.range(0.3, 0.55);
      const height = random.range(0.45, 1) * room;
      carton(kit, { x: [x0 + 0.06, x1 - 0.06], y: [y, y + height], z: [z, z + depth] }, random.fork(`deck-${level}-${box}`));
      z += depth + random.range(0.04, 0.2);
      box += 1;
    }
  });
}

/** A pallet of shrink-wrapped six-packs of water, the top layer half used. */
function pallet(kit: Kit, random: Rng): void {
  const { x: [x0, x1], z: [z0, z1] } = PALLET;
  const wood = hex(0xa47a4f);
  for (const z of [z0, mid(PALLET.z) - 0.05, z1 - 0.1]) kit.matte.span([x0, x1], [0, 0.1], [z, z + 0.1], shade(wood, 0.75), [DOWN]);
  for (let board = 0; board < 7; board += 1) {
    const x = x0 + (board * (x1 - x0 - 0.1)) / 6;
    kit.matte.span([x, x + 0.1], [0.1, 0.13], [z0, z1], wood);
  }
  const wrap = hex(0xc9dbe8);
  for (let layer = 0; layer < 3; layer += 1) {
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 4; j += 1) {
        if (layer === 2 && (i + j) % 3 === 0) continue;
        if (layer === 2 && random.next() < 0.3) continue;
        const center: Vec3 = [x0 + 0.17 + i * 0.33, 0.13 + 0.14 + layer * 0.28, z0 + 0.13 + j * 0.245];
        kit.goods.add(SHAPES.box, center, [0.32, 0.27, 0.235], (normal) => (normal[1] > 0.5 ? shade(wrap, 1.1) : wrap), [DOWN]);
        kit.goods.span([center[0] - 0.161, center[0] + 0.161], [center[1] - 0.04, center[1] + 0.03], [center[2] - 0.118, center[2] + 0.118],
          hex(0x1d6fb8), [DOWN, UP]);
      }
    }
  }
}

function mopBucket(kit: Kit): void {
  const x = mid(MOP_BUCKET.x);
  const z = mid(MOP_BUCKET.z);
  kit.matte.add(SHAPES.cylinder, [x, 0.18, z], [0.4, 0.3, 0.4], hex(0xf2c14e), [DOWN]);
  kit.matte.span([x - 0.13, x + 0.13], [0.3, 0.42], [z + 0.06, z + 0.18], hex(0x495057));
  kit.matte.span([x - 0.1, x + 0.1], [0.22, 0.34], [z - 0.13, z + 0.04], hex(0x8d8d86));
  kit.metal.span([x - 0.015, x + 0.015], [0.3, 1.3], [z - 0.06, z - 0.03], hex(0x2b6cb0));
}

/** A yellow wet-floor A-frame. */
function wetFloorSign(kit: Kit): void {
  const { x: [x0, x1], y: [, top], z: [z0, z1] } = WET_FLOOR_SIGN;
  const zc = mid(WET_FLOOR_SIGN.z);
  kit.print.quad([x1, 0, z0], [x0 - x1, 0, 0], [0, top, zc - z0], WHITE, SIGN_ATLAS['wet-floor']);
  kit.print.quad([x0, 0, z1], [x1 - x0, 0, 0], [0, top, zc - z1], WHITE, SIGN_ATLAS['wet-floor']);
}

/** The security desk: keyboard, phone, a mug, papers and the desk lamp. */
function officeDesk(kit: Kit): void {
  kit.matte.span([-0.24, 0.24], [0.75, 0.772], [2.84, 2.99], hex(0x2a2c30), [DOWN]);
  kit.matte.panel([0, 0.7725, 2.915], UP, 0.44, 0.12, hex(0x4a4d52));
  kit.matte.span([0.62, 0.9], [0.75, 0.8], [2.6, 2.86], hex(0x3a3c40), [DOWN]);
  kit.matte.span([0.63, 0.69], [0.8, 0.845], [2.61, 2.85], hex(0x202226));
  kit.matte.panel([0.8, 0.8005, 2.76], UP, 0.12, 0.1, hex(0x7d828a));
  kit.matte.add(SHAPES.cylinder, [-0.74, 0.8, 2.86], [0.085, 0.1, 0.085],
    (normal) => (normal[1] > 0.7 ? hex(0x3b2416) : hex(0xd8d4cc)), [DOWN]);
  kit.matte.span([-1.2, -0.92], [0.75, 0.753], [2.42, 2.8], hex(0xe7e5df), [DOWN]);
  kit.matte.span([-1.16, -0.88], [0.753, 0.756], [2.46, 2.84], hex(0xf2f0ea), [DOWN]);
  kit.matte.span([-1.1, -0.92], [0.756, 0.759], [2.5, 2.62], hex(0xf5d76e), [DOWN]);
  const lamp = hex(0x1f2125);
  kit.matte.add(SHAPES.cylinder, [0.62, 0.765, 2.44], [0.14, 0.03, 0.14], lamp, [DOWN]);
  kit.metal.span([0.61, 0.63], [0.78, 1.14], [2.43, 2.45], lamp);
  kit.metal.span([0.48, 0.66], [1.1, 1.15], [2.42, 2.6], lamp);
  // A cork board with notes on the wall behind the monitor.
  kit.matte.span([-1.55, -0.55], [1.35, 2.0], [0.1, 0.12], hex(0x9c6b3e));
  [0xf2f0ea, 0xf5d76e, 0xf7a1c4].forEach((note, index) => {
    kit.matte.panel([-1.42 + index * 0.2, 1.62 + (index % 2) * 0.17, 0.1215], [0, 0, 1], 0.15, 0.2, hex(note));
  });
  sign(kit.print, 'rules', [-0.75, 1.67, 0.1215], [0, 0, 1], 0.28);
  sign(kit.print, 'calendar', [1.0, 1.62, 0.1015], [0, 0, 1], 0.5);
}

/** Printed signs and posters (sign-atlas.ts) and the lit ones over the counter and the exit. */
function signage(kit: Kit): void {
  const inStore: Vec3 = [0, 0, 1];
  const towardEntrance: Vec3 = [0, 0, -1];
  // Over the way out, on the entrance lintel; stickers on the glass doors.
  sign(kit.print, 'store-banner', [0, 2.76, -11.898], inStore, 0.32);
  for (const x of [-0.75, 0.75]) sign(kit.print, 'door', [x, 1.5, -11.968], inStore, 0.085);
  // Front wall: posters either side of the door and the CCTV notice.
  sign(kit.print, 'poster-sale', [-2.4, 1.55, -11.898], inStore, 0.6);
  sign(kit.print, 'cctv', [1.9, 1.62, -11.898], inStore, 0.2);
  sign(kit.print, 'poster-robot', [3.6, 1.55, -11.898], inStore, 0.6);
  sign(kit.print, 'poster-2p1', [4.2, 1.55, -11.898], inStore, 0.6);
  // Back wall: staff only over the warehouse opening, the exit light over the corridor opening.
  sign(kit.print, 'staff-only', [4.5, 2.66, -0.1015], towardEntrance, 0.28);
  sign(kit.print, 'cctv', [-3.1, 1.6, -0.1015], towardEntrance, 0.2);
  sign(kit.lightbox, 'exit', [-4.5, 2.575, -0.1315], towardEntrance, 0.23, [1.6, 1.6, 1.6]);
  // A lit sign hanging over the counter.
  kit.matte.span([-4.92, -3.88], [2.3, 2.6], [-10.015, -9.985], SHELF_PAINT);
  for (const x of [-4.85, -3.95]) kit.metal.span([x - 0.005, x + 0.005], [2.6, WALL_HEIGHT], [-10.005, -9.995], SHELF_SHADOW);
  sign(kit.lightbox, 'self-checkout', [-4.4, 2.45, -9.9835], inStore, 0.26);
  sign(kit.lightbox, 'self-checkout', [-4.4, 2.45, -10.0165], towardEntrance, 0.26);
  // Aisle headers on top of both ends of every gondola, and posters on the end panels.
  const [z0, z1] = GONDOLA_Z;
  const front: readonly SignName[] = ['poster-1p1', 'poster-sale', 'poster-2p1'];
  const back: readonly SignName[] = ['poster-new', 'poster-robot', 'poster-1p1'];
  GONDOLA_X.forEach((x, index) => {
    const header = `header-${index}` as SignName;
    kit.matte.span([x - GONDOLA_HALF, x + GONDOLA_HALF], [GONDOLA_TOP, GONDOLA_TOP + 0.26], [z0 - 0.025, z0], SHELF_PAINT);
    kit.matte.span([x - GONDOLA_HALF, x + GONDOLA_HALF], [GONDOLA_TOP, GONDOLA_TOP + 0.26], [z1, z1 + 0.025], SHELF_PAINT);
    sign(kit.print, header, [x, GONDOLA_TOP + 0.13, z0 - 0.0265], towardEntrance, 0.235);
    sign(kit.print, header, [x, GONDOLA_TOP + 0.13, z1 + 0.0265], inStore, 0.235);
    sign(kit.print, front[index]!, [x, 0.55, z0 - 0.0262], towardEntrance, 0.6);
    sign(kit.print, back[index]!, [x, 0.55, z1 + 0.0262], inStore, 0.6);
  });
}

/** Build every prop group. Pure: the same seed always gives the same meshes. */
export function buildProps(seed = 'unmanned-store/props'): Record<PropGroup, PropGeometry> {
  const kit = Object.fromEntries(PROP_GROUPS.map((group) => [group, new PropBatch()])) as Kit;
  const random = rng.create(seed);
  floorTiles(kit.floor, random.fork('floor'));
  ceilingTiles(kit.matte, random.fork('ceiling'));
  GONDOLA_X.forEach((x, index) => gondola(kit, index, x, random.fork(`gondola-${index}`)));
  wallShelf(kit, random.fork('wall-shelf'));
  cooler(kit, random.fork('cooler'));
  counter(kit, random.fork('counter'));
  entrance(kit);
  atm(kit);
  freezer(kit, random.fork('freezer'));
  bins(kit);
  cctvDomes(kit);
  rack(kit, random.fork('rack'));
  for (const [key, bounds] of CARTONS) carton(kit, bounds, random.fork(key));
  pallet(kit, random.fork('pallet'));
  mopBucket(kit);
  wetFloorSign(kit);
  officeDesk(kit);
  signage(kit);
  return Object.fromEntries(PROP_GROUPS.map((group) => [group, kit[group].finish()])) as Record<PropGroup, PropGeometry>;
}
