import { BLOCKS, CCTV_CAMERAS, type Block, type CctvCamera, type Vec3 } from './layout.ts';

/** Vertical field of view and aspect of the CCTV cameras authored in scene.pack.ts. */
export const CCTV_FOV = 1.25;
export const CCTV_ASPECT = 16 / 9;

export interface Rect {
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
}

export function blockRect(block: Pick<Block, 'center' | 'size'>, pad = 0): Rect {
  const [cx, , cz] = block.center;
  const [sx, , sz] = block.size;
  return { x0: cx - sx / 2 - pad, x1: cx + sx / 2 + pad, z0: cz - sz / 2 - pad, z1: cz + sz / 2 + pad };
}

/** Full-height walls block sight; lintels, fittings and glass do not. */
const WALL_RECTS: readonly Rect[] = BLOCKS
  .filter((block) => block.key.startsWith('wall/') && block.size[1] >= 2.5)
  .map((block) => blockRect(block));

/** Whether the XZ segment a->b crosses the rectangle (slab test). */
export function segmentHitsRect(ax: number, az: number, bx: number, bz: number, rect: Rect): boolean {
  let t0 = 0;
  let t1 = 1;
  const clip = (origin: number, delta: number, min: number, max: number) => {
    if (Math.abs(delta) < 1e-9) return origin >= min && origin <= max;
    let near = (min - origin) / delta;
    let far = (max - origin) / delta;
    if (near > far) [near, far] = [far, near];
    t0 = Math.max(t0, near);
    t1 = Math.min(t1, far);
    return t0 <= t1;
  };
  return clip(ax, bx - ax, rect.x0, rect.x1) && clip(az, bz - az, rect.z0, rect.z1);
}

export function lineOfSight(from: Vec3, to: Vec3): boolean {
  return !WALL_RECTS.some((rect) => segmentHitsRect(from[0], from[2], to[0], to[2], rect));
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = (a: Vec3): Vec3 => {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

/** Whether `point` is inside the camera's picture (with a small margin) and not behind a wall. */
export function cameraSees(camera: CctvCamera, point: Vec3): boolean {
  const forward = normalize(sub(camera.target, camera.eye));
  const right = normalize(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const offset = sub(point, camera.eye);
  const depth = dot(offset, forward);
  if (depth < 0.3) return false;
  const halfHeight = Math.tan(CCTV_FOV / 2) * depth * 0.95;
  const halfWidth = halfHeight * CCTV_ASPECT;
  if (Math.abs(dot(offset, right)) > halfWidth || Math.abs(dot(offset, up)) > halfHeight) return false;
  return lineOfSight(camera.eye, point);
}

/** Indices of the CCTV cameras that show `point`. */
export function camerasSeeing(point: Vec3): number[] {
  return CCTV_CAMERAS.flatMap((camera, index) => (cameraSees(camera, point) ? [index] : []));
}
