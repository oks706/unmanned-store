/**
 * Store robots: routes and the per-robot state machine. Pure logic with no engine state, so the
 * night plugin drives it and unit tests check it.
 *
 * asleep -> holding (wait at a waypoint) -> moving (slide to the next one) -> ... -> at-door
 * at-door: shutter open long enough -> entering (attack); shutter closed long enough -> retreat.
 * A robot that is on the CCTV feed being watched does not move and its timers stop.
 */

export type RobotId = 'a' | 'b' | 'd';
export type DoorSide = 'left' | 'right';

export interface Waypoint {
  readonly x: number;
  readonly z: number;
}

export interface RobotDef {
  readonly id: RobotId;
  readonly name: string;
  /** Game hour (0 = midnight) when the robot starts moving. */
  readonly wakeAtHour: number;
  /** Sliding speed in metres per second. */
  readonly speed: number;
  /** Seconds spent at each waypoint, picked between the two values. */
  readonly hold: readonly [number, number];
  /** Seconds at an open door before it comes in. */
  readonly enterDelay: number;
  /** Seconds at a closed door before it gives up. */
  readonly linger: number;
  /** Waypoint index it goes back to after giving up. */
  readonly retreatTo: number;
  /** Height checked against the CCTV picture (roughly its face). */
  readonly height: number;
  /** Alternative routes, each ending at a door. */
  readonly routes: readonly (readonly Waypoint[])[];
  readonly doors: readonly DoorSide[];
}

export const LEFT_DOOR: Waypoint = { x: -2.75, z: 4.0 };
export const RIGHT_DOOR: Waypoint = { x: 2.75, z: 4.0 };

const ROUTE_A: readonly Waypoint[] = [
  { x: 0.6, z: -10.2 }, { x: -1.3, z: -9.6 }, { x: -1.3, z: -5.0 }, { x: -1.3, z: -0.8 },
  { x: -4.5, z: -0.8 }, { x: -4.5, z: 1.4 }, { x: -4.0, z: 3.2 }, LEFT_DOOR,
];
const ROUTE_B: readonly Waypoint[] = [
  { x: 6.2, z: 4.4 }, { x: 4.5, z: 1.6 }, { x: 4.1, z: -1.0 }, { x: 4.1, z: -7.5 },
  { x: 4.1, z: -1.0 }, { x: 4.5, z: 1.6 }, RIGHT_DOOR,
];
const D_START: readonly Waypoint[] = [{ x: -4.0, z: -8.7 }, { x: -4.5, z: -5.0 }, { x: -4.5, z: -0.8 }];
const ROUTE_D_LEFT: readonly Waypoint[] = [...D_START, { x: -4.5, z: 1.4 }, { x: -4.0, z: 3.2 }, LEFT_DOOR];
const ROUTE_D_RIGHT: readonly Waypoint[] = [
  ...D_START, { x: 1.3, z: -0.8 }, { x: 4.1, z: -0.8 }, { x: 4.5, z: 1.6 }, RIGHT_DOOR,
];

export const ROBOTS: readonly RobotDef[] = [
  {
    id: 'a', name: '안내봇', wakeAtHour: 1, speed: 1.1, hold: [7, 14], enterDelay: 3.5, linger: 6,
    retreatTo: 2, height: 1.45, routes: [ROUTE_A], doors: ['left'],
  },
  {
    id: 'b', name: '도우미봇', wakeAtHour: 3, speed: 2.0, hold: [4, 9], enterDelay: 2.5, linger: 4,
    retreatTo: 1, height: 0.65, routes: [ROUTE_B], doors: ['right'],
  },
  {
    id: 'd', name: '키오스크봇', wakeAtHour: 4, speed: 0.65, hold: [10, 16], enterDelay: 5, linger: 14,
    retreatTo: 1, height: 1.25, routes: [ROUTE_D_LEFT, ROUTE_D_RIGHT], doors: ['left', 'right'],
  },
];

export type RobotPhase = 'asleep' | 'holding' | 'moving' | 'at-door' | 'entering';

export interface RobotState {
  readonly def: RobotDef;
  route: number;
  /** Waypoint the robot is at (holding) or leaving (moving). */
  index: number;
  x: number;
  z: number;
  /** Facing angle around +Y; 0 faces +Z (toward the office). */
  yaw: number;
  phase: RobotPhase;
  timer: number;
  openTime: number;
  closedTime: number;
  attempts: number;
}

export interface RobotEnv {
  /** Game hours since midnight. */
  readonly hours: number;
  /** Whether the robot at (x, z) is on the CCTV picture the player is watching. */
  readonly watched: (x: number, z: number, height: number) => boolean;
  readonly shutterClosed: (side: DoorSide) => boolean;
  /** Uniform random number in [0, 1). */
  readonly random: () => number;
}

export type RobotEvent =
  | { readonly kind: 'woke' }
  | { readonly kind: 'departed' }
  | { readonly kind: 'arrived-door'; readonly side: DoorSide }
  /** Gave up at the door on `side` and slipped back out of sight. */
  | { readonly kind: 'retreated'; readonly side: DoorSide }
  | { readonly kind: 'attack'; readonly side: DoorSide };

export function doorFacing(side: DoorSide): number {
  return side === 'left' ? Math.PI / 2 : -Math.PI / 2;
}

export function createRobot(def: RobotDef): RobotState {
  const start = def.routes[0]![0]!;
  return {
    def, route: 0, index: 0, x: start.x, z: start.z, yaw: 0,
    phase: 'asleep', timer: 0, openTime: 0, closedTime: 0, attempts: 0,
  };
}

function pickHold(def: RobotDef, random: () => number): number {
  return def.hold[0] + (def.hold[1] - def.hold[0]) * random();
}

/** Advance one robot by `dt` seconds and report what happened. */
export function stepRobot(robot: RobotState, dt: number, env: RobotEnv): RobotEvent[] {
  const { def } = robot;
  if (robot.phase === 'entering') return [];
  if (robot.phase === 'asleep') {
    if (env.hours < def.wakeAtHour) return [];
    robot.phase = 'holding';
    robot.timer = pickHold(def, env.random);
    return [{ kind: 'woke' }];
  }
  // Frozen while the player watches it on CCTV.
  if (env.watched(robot.x, robot.z, def.height)) return [];

  const route = def.routes[robot.route]!;
  const side = def.doors[robot.route]!;
  switch (robot.phase) {
    case 'holding':
      robot.timer -= dt;
      if (robot.timer > 0) return [];
      robot.phase = 'moving';
      return [{ kind: 'departed' }];
    case 'moving': {
      const target = route[robot.index + 1]!;
      const dx = target.x - robot.x;
      const dz = target.z - robot.z;
      const distance = Math.hypot(dx, dz);
      const travel = def.speed * dt;
      if (distance > 1e-6) robot.yaw = Math.atan2(dx, dz);
      if (travel < distance) {
        robot.x += (dx / distance) * travel;
        robot.z += (dz / distance) * travel;
        return [];
      }
      robot.x = target.x;
      robot.z = target.z;
      robot.index += 1;
      if (robot.index === route.length - 1) {
        robot.phase = 'at-door';
        robot.openTime = 0;
        robot.closedTime = 0;
        robot.yaw = doorFacing(side);
        return [{ kind: 'arrived-door', side }];
      }
      robot.phase = 'holding';
      robot.timer = pickHold(def, env.random);
      return [];
    }
    case 'at-door':
      if (env.shutterClosed(side)) {
        robot.closedTime += dt;
        if (robot.closedTime < def.linger) return [];
        // Give up: slip back out of sight to an earlier waypoint, maybe on another route.
        robot.route = Math.floor(env.random() * def.routes.length);
        robot.index = def.retreatTo;
        const back = def.routes[robot.route]![robot.index]!;
        robot.x = back.x;
        robot.z = back.z;
        robot.phase = 'holding';
        robot.timer = pickHold(def, env.random);
        robot.attempts += 1;
        return [{ kind: 'retreated', side }];
      }
      robot.openTime += dt;
      if (robot.openTime < def.enterDelay) return [];
      robot.phase = 'entering';
      return [{ kind: 'attack', side }];
  }
}
