/**
 * Merging kit for static props. Shapes come from the engine's geometry factories; the kit copies
 * them, scaled and moved, into one vertex-coloured batch per material, so hundreds of differently
 * coloured products cost one draw call (`Instances` take one colour per material).
 */
import { createBoxGeometry, createCylinderGeometry, createRevolutionGeometry } from '@forgeax/engine/geometry';
import type { AssetError, MeshAsset, Result } from '@forgeax/engine/types';
import type { Vec3 } from './layout.ts';

export type Rgb = readonly [number, number, number];
/** A vertex colour, or one picked from the vertex's world normal and its spot in the unit shape (-0.5..0.5). */
export type Paint = Rgb | ((normal: Vec3, local: Vec3) => Rgb);
export type Range = readonly [number, number];

const toLinear = (channel: number) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
/** sRGB hex (0xRRGGBB) to linear RGB. */
export function hex(value: number): Rgb {
  return [toLinear(((value >> 16) & 255) / 255), toLinear(((value >> 8) & 255) / 255), toLinear((value & 255) / 255)];
}
export const shade = (color: Rgb, amount: number): Rgb => [color[0] * amount, color[1] * amount, color[2] * amount];
export const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb =>
  [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export const UP: Vec3 = [0, 1, 0];
export const DOWN: Vec3 = [0, -1, 0];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scaled = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];

interface Shape {
  readonly position: Float32Array;
  readonly normal: Float32Array;
  readonly uv: Float32Array;
  readonly indices: ArrayLike<number>;
}

function shape(result: Result<MeshAsset, AssetError>): Shape {
  if (!result.ok) throw result.error;
  const { attributes, indices } = result.value;
  const channel = (value: unknown, name: string) => {
    if (!(value instanceof Float32Array)) throw new Error(`prop shape has no ${name} channel`);
    return value;
  };
  if (!indices) throw new Error('prop shape has no indices');
  return {
    position: channel(attributes.position, 'position'),
    normal: channel(attributes.normal, 'normal'),
    uv: channel(attributes.uv, 'uv'),
    indices,
  };
}

/**
 * Unit shapes centred on the origin, spanning -0.5..0.5 on every axis. Round goods have a ring at
 * mid height so a vertex colour there reads as a label band.
 */
export const SHAPES = {
  box: shape(createBoxGeometry(1, 1, 1)),
  /** Buckets, bins and pipes. */
  cylinder: shape(createCylinderGeometry(0.5, 0.5, 1, 10, 2)),
  /** Many small round goods: fewer sides, same look at CCTV distance. */
  can: shape(createCylinderGeometry(0.5, 0.5, 1, 6, 2)),
  /** Instant noodle cups, wider at the rim. */
  cup: shape(createCylinderGeometry(0.5, 0.4, 1, 6, 2)),
  /** A drinks bottle: body, label, shoulder and capped neck. */
  bottle: shape(createRevolutionGeometry([
    { x: 0, y: -0.5 }, { x: 0.5, y: -0.5 }, { x: 0.5, y: -0.1 }, { x: 0.5, y: 0.14 },
    { x: 0.21, y: 0.36 }, { x: 0.2, y: 0.5 }, { x: 0, y: 0.5 },
  ], 6)),
} as const;
export type ShapeName = keyof typeof SHAPES;

export interface PropGeometry {
  readonly position: Float32Array;
  readonly normal: Float32Array;
  readonly uv: Float32Array;
  readonly color: Float32Array;
  readonly indices: Uint32Array;
}

/** One material's worth of merged props. */
export class PropBatch {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly uv: number[] = [];
  private readonly color: number[] = [];
  private readonly indices: number[] = [];

  get vertexCount(): number {
    return this.position.length / 3;
  }

  private vertex(position: Vec3, normal: Vec3, uv: readonly [number, number], color: Rgb): number {
    this.position.push(position[0], position[1], position[2]);
    this.normal.push(normal[0], normal[1], normal[2]);
    this.uv.push(uv[0], uv[1]);
    this.color.push(color[0], color[1], color[2], 1);
    return this.vertexCount - 1;
  }

  /**
   * Copy a unit shape scaled to `size` around `center`. `skip` drops faces that point along any of
   * the given directions (bottoms on the floor, backs against a wall).
   */
  add(source: Shape, center: Vec3, size: Vec3, paint: Paint, skip: readonly Vec3[] = []): void {
    const { position, normal, uv, indices } = source;
    const remap = new Int32Array(position.length / 3).fill(-1);
    const faceAxis = (corners: readonly number[], axis: number) =>
      normal[corners[0]! * 3 + axis]! + normal[corners[1]! * 3 + axis]! + normal[corners[2]! * 3 + axis]!;
    for (let t = 0; t + 2 < indices.length; t += 3) {
      const corners = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
      if (skip.length > 0) {
        const face: Vec3 = [faceAxis(corners, 0), faceAxis(corners, 1), faceAxis(corners, 2)];
        const length = Math.hypot(face[0], face[1], face[2]) || 1;
        if (skip.some((direction) => dot(face, direction) / length > 0.9)) continue;
      }
      for (const corner of corners) {
        if (remap[corner]! < 0) {
          const local: Vec3 = [position[corner * 3]!, position[corner * 3 + 1]!, position[corner * 3 + 2]!];
          // Normals of a scaled shape scale by the inverse.
          const n: Vec3 = [normal[corner * 3]! / size[0], normal[corner * 3 + 1]! / size[1], normal[corner * 3 + 2]! / size[2]];
          const length = Math.hypot(n[0], n[1], n[2]) || 1;
          const worldNormal: Vec3 = [n[0] / length, n[1] / length, n[2] / length];
          remap[corner] = this.vertex(
            [center[0] + local[0] * size[0], center[1] + local[1] * size[1], center[2] + local[2] * size[2]],
            worldNormal,
            [uv[corner * 2]!, uv[corner * 2 + 1]!],
            typeof paint === 'function' ? paint(worldNormal, local) : paint,
          );
        }
        this.indices.push(remap[corner]!);
      }
    }
  }

  /** A box spanning the given ranges. */
  span(x: Range, y: Range, z: Range, paint: Paint, skip: readonly Vec3[] = []): void {
    this.add(SHAPES.box, [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], [x[1] - x[0], y[1] - y[0], z[1] - z[0]], paint, skip);
  }

  /**
   * A flat rectangle centred on `center`, facing `normal` (an axis direction). Its width runs
   * horizontally and its height up, or along Z for rectangles facing up or down. `uvRect` is
   * [u0, v0, u1, v1] with v0 at the top edge.
   */
  panel(center: Vec3, normal: Vec3, width: number, height: number, paint: Rgb | readonly [Rgb, Rgb, Rgb, Rgb],
    uvRect: readonly [number, number, number, number] = [0, 0, 1, 1]): void {
    const up: Vec3 = Math.abs(normal[1]) > 0.5 ? (normal[1] > 0 ? [0, 0, -1] : [0, 0, 1]) : UP;
    const across = cross(up, normal);
    const u = scaled(across, width);
    const v = scaled(up, height);
    const origin: Vec3 = [
      center[0] - u[0] / 2 - v[0] / 2, center[1] - u[1] / 2 - v[1] / 2, center[2] - u[2] / 2 - v[2] / 2,
    ];
    this.quad(origin, u, v, paint, uvRect);
  }

  /** Corners origin, origin+u, origin+u+v, origin+v; the front side is u x v. */
  quad(origin: Vec3, u: Vec3, v: Vec3, paint: Rgb | readonly [Rgb, Rgb, Rgb, Rgb],
    uvRect: readonly [number, number, number, number] = [0, 0, 1, 1]): void {
    const n = cross(u, v);
    const length = Math.hypot(n[0], n[1], n[2]) || 1;
    const normal: Vec3 = [n[0] / length, n[1] / length, n[2] / length];
    const colors = paint.length === 4 ? paint as readonly [Rgb, Rgb, Rgb, Rgb] : [paint, paint, paint, paint] as const;
    const [u0, v0, u1, v1] = uvRect;
    const at = (a: number, b: number): Vec3 =>
      [origin[0] + u[0] * a + v[0] * b, origin[1] + u[1] * a + v[1] * b, origin[2] + u[2] * a + v[2] * b];
    const first = this.vertex(at(0, 0), normal, [u0, v1], colors[0] as Rgb);
    this.vertex(at(1, 0), normal, [u1, v1], colors[1] as Rgb);
    this.vertex(at(1, 1), normal, [u1, v0], colors[2] as Rgb);
    this.vertex(at(0, 1), normal, [u0, v0], colors[3] as Rgb);
    this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  finish(): PropGeometry {
    return {
      position: new Float32Array(this.position),
      normal: new Float32Array(this.normal),
      uv: new Float32Array(this.uv),
      color: new Float32Array(this.color),
      indices: new Uint32Array(this.indices),
    };
  }
}
