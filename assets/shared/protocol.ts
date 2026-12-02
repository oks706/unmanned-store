import type { EntityHandle, World } from '@forgeax/engine/ecs';
import { sceneEntity, worldResolveSceneEntity } from '@forgeax/engine/scene';
import { SCENE_SOURCE_KEY } from './ids.ts';
import type { Vec3 } from './layout.ts';
import type { DoorSide, RobotEvent, RobotId, RobotPhase } from './robots.ts';

/** UI -> engine: what the player asked the security desk to do. */
export const DESK_COMMAND_CHANNEL = 'store/desk-command';
/** Engine -> UI: what the desk currently shows. */
export const DESK_STATE_CHANNEL = 'store/desk-state';

export type DeskCommand =
  | { readonly kind: 'toggle-monitor' }
  | { readonly kind: 'select-camera'; readonly index: number }
  /** Sent by the UI when it mounts: republish the current state. */
  | { readonly kind: 'sync' };

export interface DeskState {
  readonly monitorUp: boolean;
  readonly cameraIndex: number;
}

/** UI -> engine: shift and device commands. */
export const NIGHT_COMMAND_CHANNEL = 'store/night-command';
/** Engine -> UI: clock, power, devices and the shift phase. */
export const NIGHT_STATE_CHANNEL = 'store/night-state';

export type NightPhase = 'intro' | 'playing' | 'power-out' | 'jumpscare' | 'gameover' | 'cleared';

export type CallStatus = 'waiting' | 'ringing' | 'talking' | 'ended';

export type NightCommand =
  | { readonly kind: 'start' }
  | { readonly kind: 'restart' }
  /** Answer the ringing phone, or hang up during the call. */
  | { readonly kind: 'call' }
  | { readonly kind: 'toggle-shutter'; readonly side: DoorSide }
  | { readonly kind: 'toggle-light'; readonly side: DoorSide }
  | { readonly kind: 'sync' };

export interface NightState {
  readonly phase: NightPhase;
  /** Real seconds since midnight in the game. */
  readonly clock: number;
  /** Remaining power in percent. */
  readonly power: number;
  /** Devices drawing power (1-6). */
  readonly usage: number;
  readonly shutters: Readonly<Record<DoorSide, boolean>>;
  readonly lights: Readonly<Record<DoorSide, boolean>>;
  /** The owner's call and the seconds spent in its current status. */
  readonly call: { readonly status: CallStatus; readonly elapsed: number };
  /** The robot that came in, during the jumpscare and game over. */
  readonly attacker?: RobotId;
  /** How the shift went, shown on the end card. */
  readonly stats: ShiftStats;
}

/** A type alias (not an interface) so it also fits the read projection's plain-object values. */
export type ShiftStats = {
  /** Times a robot gave up at a closed shutter and went back. */
  readonly retreats: number;
  /** Real seconds spent watching the CCTV. */
  readonly cctvSeconds: number;
  /** Times a shutter was brought down. */
  readonly shutterCloses: number;
};

export interface StoreScene {
  readonly root: EntityHandle;
}

/** Things that happen during the shift, for presentation plugins such as sound. */
export type NightEvent =
  | { readonly kind: 'shift-start' }
  | { readonly kind: 'hour'; readonly hour: number }
  | { readonly kind: 'robot'; readonly robot: RobotId; readonly event: RobotEvent }
  | { readonly kind: 'shutter'; readonly side: DoorSide; readonly closed: boolean }
  | { readonly kind: 'light'; readonly side: DoorSide; readonly on: boolean }
  | { readonly kind: 'power-out' }
  /** In the power cut, a robot has come to stand in the dark doorway on `side`. */
  | { readonly kind: 'lurk'; readonly robot: RobotId; readonly side: DoorSide }
  | { readonly kind: 'jumpscare'; readonly robot: RobotId }
  | { readonly kind: 'cleared' }
  | { readonly kind: 'call-ring' }
  | { readonly kind: 'call-answer' }
  | { readonly kind: 'call-end' };

export interface RobotView {
  readonly id: RobotId;
  readonly phase: RobotPhase;
  /** The door its current route ends at. */
  readonly door: DoorSide;
  /** Where it stands on the floor and the way it faces (0 faces +Z). */
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

/** What the night rules share with presentation plugins. */
export interface StoreNightService {
  readonly phase: () => NightPhase;
  readonly hours: () => number;
  readonly robots: () => readonly RobotView[];
  readonly shutterClosed: (side: DoorSide) => boolean;
  readonly onEvent: (listener: (event: NightEvent) => void) => () => void;
}

/** What the security desk lets the night rules do. */
export interface StoreDeskService {
  readonly view: () => DeskState;
  /**
   * Gives the player control of the monitor and cameras, or takes it away and lowers the monitor.
   * `look` (default: same as `enabled`) lets the cursor still turn the view, as in the power cut;
   * without it the view settles back to the desk.
   */
  readonly setControls: (enabled: boolean, look?: boolean) => void;
  /** Points the office view at a world point (jumpscare), or returns it to the cursor. */
  readonly focus: (target: Vec3 | undefined) => void;
  /** Shakes the office view for `seconds`. */
  readonly shake: (seconds: number, strength: number) => void;
  /** Whether a world point is on the CCTV picture the player is looking at. */
  readonly isOnFeed: (point: Vec3) => boolean;
}

declare module '@forgeax/engine/plugin' {
  interface EngineContextServices {
    storeScene: StoreScene;
    storeDesk: StoreDeskService;
    storeNight: StoreNightService;
  }
}

/** Resolve an authored scene entity by its key, independent of display names. */
export function resolveStoreEntity(world: World, scene: StoreScene, key: string): EntityHandle {
  const resolved = worldResolveSceneEntity(world, scene.root, sceneEntity(SCENE_SOURCE_KEY, key));
  if (!resolved.ok) throw resolved.error;
  return resolved.value;
}
