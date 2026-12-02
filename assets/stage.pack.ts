import { defineSystem, Time, Update, type EntityHandle } from '@forgeax/engine/ecs';
import { rng } from '@forgeax/engine/math';
import { definePack } from '@forgeax/engine/pack/source';
import type { Plugin } from '@forgeax/engine/plugin';
import { PointLight, Visibility, VisibilityStateValue } from '@forgeax/engine/render';
import { PropagateTransforms, Transform } from '@forgeax/engine/scene';
import { ok } from '@forgeax/engine/types';
import { PACKAGE_IDS, STAGE_PLUGIN_KEY } from './shared/ids.ts';
import {
  DYING_LAMP_KEY,
  EMERGENCY_LIGHT,
  EMERGENCY_LIGHT_INTENSITY,
  LAMPS,
  MONITOR_SCREEN_KEY,
  MORNING_INTENSITY,
  ROBOT_GLOW,
  TUBE_LIT_INTENSITY,
  type Lamp,
  type Vec3,
} from './shared/layout.ts';
import { resolveStoreEntity, type NightEvent } from './shared/protocol.ts';
import { ROBOTS, type RobotId } from './shared/robots.ts';

/** A lamp: its light, its lit and dark tubes, and what is shown now. */
interface Rig {
  readonly lamp: Lamp;
  readonly light: EntityHandle;
  readonly tube?: EntityHandle;
  readonly tubeOff?: EntityHandle;
  shown: number;
  lit: boolean;
}

/** A lamp stuttering from what it showed to `target` between `start` and `end` (seconds into the scene). */
interface Change {
  readonly start: number;
  readonly end: number;
  readonly target: number;
  from?: number;
  on: boolean;
  flipAt: number;
}

type Cue = readonly [key: string, start: number, end: number, target: number];

const STORE_LAMPS = LAMPS.filter((lamp) => lamp.key.startsWith('lamp/store-')).map((lamp) => lamp.key);

/**
 * The power cut, in seconds: the monitor stutters off, the desk lamp dies, then the back rooms and
 * the store go dark one light at a time, and after a moment of black the red emergency light.
 * The street lamp and the battery exit sign stay on.
 */
const POWER_CUT: readonly Cue[] = [
  ['lamp/desk', 0.15, 0.75, 0],
  ['lamp/corridor', 0.9, 1.4, 0],
  ['lamp/warehouse', 1.15, 1.7, 0],
  ...STORE_LAMPS.map((key, index): Cue => [key, 1.5 + index * 0.17, 1.8 + index * 0.17, 0]),
  ['lamp/fridge', 2.4, 2.6, 0],
  [EMERGENCY_LIGHT.key, 2.9, 3.25, EMERGENCY_LIGHT_INTENSITY],
];
/** CCTV screen on/off while it dies. */
const SCREEN_DYING: readonly (readonly [number, boolean])[] = [
  [0, false], [0.07, true], [0.13, false], [0.21, true], [0.3, false], [0.37, true], [0.5, false],
];

/** 6 AM: the office ceiling light stutters on, then the back rooms and every store lamp, the dead ones too. */
const MORNING: readonly Cue[] = [
  ['lamp/office', 0.2, 0.9, MORNING_INTENSITY['lamp/office']!],
  ['lamp/corridor', 0.35, 0.75, MORNING_INTENSITY['lamp/corridor']!],
  ['lamp/warehouse', 0.55, 0.95, MORNING_INTENSITY['lamp/warehouse']!],
  ...STORE_LAMPS.map((key, index): Cue => [key, 0.6 + index * 0.15, 0.9 + index * 0.15, MORNING_INTENSITY[key]!]),
];
/** When six o'clock comes during a power cut, the office and the cooler come back first. */
const POWER_BACK: readonly Cue[] = [
  [EMERGENCY_LIGHT.key, 0, 0.15, 0],
  ['lamp/desk', 0.1, 0.45, 0.8],
  ['lamp/fridge', 1.6, 1.8, 2.2],
];

const faceHeight = (id: RobotId) => ROBOTS.find((def) => def.id === id)!.height;

/**
 * Staging: the lights, screens and glows for the moments the night rules report. The rules decide
 * what happens; this plugin only shows it. Night: the dying store lamp stutters. Power cut: the
 * office and then the store go dark and a robot's face screen glows in a doorway. Jumpscare: that
 * face lights up in front of you. 6 AM: the lights come back on.
 */
export const stage: Plugin = {
  name: 'store/stage',
  inject: ['world', 'storeScene', 'storeNight'],
  apply(ctx) {
    const world = ctx.world;
    const night = ctx.storeNight;
    const entity = (key: string) => resolveStoreEntity(world, ctx.storeScene, key);
    const lamps: Lamp[] = [...LAMPS, { key: EMERGENCY_LIGHT.key, position: EMERGENCY_LIGHT.position, color: EMERGENCY_LIGHT.color, intensity: 0, range: 5 }];
    const rigs = new Map(lamps.map((lamp): [string, Rig] => [lamp.key, {
      lamp,
      light: entity(lamp.key),
      ...(lamp.tube ? { tube: entity(`${lamp.key}/tube`), tubeOff: entity(`${lamp.key}/tube-off`) } : {}),
      shown: lamp.intensity,
      lit: lamp.intensity >= TUBE_LIT_INTENSITY,
    }]));
    const rig = (key: string) => rigs.get(key)!;
    const screen = entity(MONITOR_SCREEN_KEY);
    const glow = entity(ROBOT_GLOW.key);
    const random = rng.create('store/stage');

    const show = (target: EntityHandle, shown: boolean) => world.set(target, Visibility, {
      state: shown ? VisibilityStateValue.inherited : VisibilityStateValue.hidden,
    }).unwrap();
    const setLamp = (target: Rig, intensity: number) => {
      if (target.shown !== intensity) {
        target.shown = intensity;
        world.set(target.light, PointLight, { intensity }).unwrap();
      }
      const lit = intensity >= TUBE_LIT_INTENSITY;
      if (target.tube && target.tubeOff && target.lit !== lit) {
        target.lit = lit;
        show(target.tube, lit);
        show(target.tubeOff, !lit);
      }
    };
    let screenOn = true;
    const setScreen = (on: boolean) => {
      if (screenOn === on) return;
      screenOn = on;
      show(screen, on);
      setLamp(rig('lamp/monitor'), on ? rig('lamp/monitor').lamp.intensity : 0);
    };

    let sceneTime = 0;
    const changes = new Map<Rig, Change>();
    let screenCues: (readonly [number, boolean])[] = [];
    let dyingIn = 0;
    /** The robot whose face glows (lurking in a doorway, or in your face), and how bright. */
    let face: { robot: RobotId; strength: number } | undefined;
    let glowShown = -1;
    let glowAt = '';
    let powerCut = false;
    let lastPhase = night.phase();

    const play = (cues: readonly Cue[]) => {
      sceneTime = 0;
      changes.clear();
      for (const [key, start, end, target] of cues) {
        changes.set(rig(key), { start, end, target, on: false, flipAt: start });
      }
    };
    /** Night as authored: every lamp at its own level, the screen on, no glow. */
    const restore = () => {
      changes.clear();
      screenCues = [];
      for (const target of rigs.values()) setLamp(target, target.lamp.intensity);
      setScreen(true);
      face = undefined;
    };

    const onEvent = (event: NightEvent) => {
      switch (event.kind) {
        case 'shift-start':
          powerCut = false;
          restore();
          break;
        case 'power-out':
          powerCut = true;
          play(POWER_CUT);
          screenCues = [...SCREEN_DYING];
          break;
        case 'lurk':
          face = { robot: event.robot, strength: 1 };
          break;
        case 'jumpscare':
          face = { robot: event.robot, strength: 4.5 };
          break;
        case 'cleared':
          // Six o'clock can come in the dark: the power is back either way.
          face = undefined;
          play(powerCut ? [...POWER_BACK, ...MORNING] : MORNING);
          screenCues = powerCut ? [[0.25, true]] : [];
          powerCut = false;
          break;
      }
    };

    ctx.effect(function* () {
      yield night.onEvent(onEvent);

      const system = defineSystem({
        name: 'store-stage',
        before: [PropagateTransforms],
        queries: [],
        fn: () => {
          const dt = Math.min(world.getResource(Time).delta, 0.1);
          sceneTime += dt;
          const phase = night.phase();

          for (const [target, change] of changes) {
            if (sceneTime < change.start) continue;
            change.from ??= target.shown;
            if (sceneTime >= change.end) {
              setLamp(target, change.target);
              changes.delete(target);
              continue;
            }
            if (sceneTime >= change.flipAt) {
              change.on = !change.on;
              change.flipAt = sceneTime + (change.on ? 0.03 + 0.07 * random.next() : 0.04 + 0.16 * random.next());
              setLamp(target, change.on ? Math.max(change.from, change.target) * (0.5 + 0.7 * random.next()) : 0);
            }
          }
          while (screenCues.length > 0 && screenCues[0]![0] <= sceneTime) setScreen(screenCues.shift()![1]);

          // At night the dying store lamp stutters at random.
          const dying = rig(DYING_LAMP_KEY);
          if ((phase === 'intro' || phase === 'playing') && !changes.has(dying)) {
            dyingIn -= dt;
            if (dyingIn <= 0) {
              const lit = random.next() < 0.35;
              setLamp(dying, lit ? dying.lamp.intensity * (1 + 2.5 * random.next()) : 0);
              dyingIn = lit ? 0.04 + 0.12 * random.next() : 0.1 + 1.2 * random.next();
            }
          }

          // The jumpscare strobes whatever light the office has left; afterwards it holds still.
          const office = powerCut ? rig(EMERGENCY_LIGHT.key) : rig('lamp/desk');
          const steady = powerCut ? EMERGENCY_LIGHT_INTENSITY : office.lamp.intensity;
          if (phase === 'jumpscare') setLamp(office, random.next() < 0.45 ? 0 : steady * (1 + 1.5 * random.next()));
          else if (lastPhase === 'jumpscare') setLamp(office, steady);
          lastPhase = phase;

          // A face screen glowing in the dark, flickering like a failing display.
          let intensity = 0;
          let at: Vec3 = [0, -5, 0];
          const robot = face && night.robots().find((view) => view.id === face!.robot);
          if (face && robot) {
            const pulse = 0.75 + 0.25 * Math.sin(sceneTime * Math.PI * 1.4);
            const dropout = random.next() < 0.04 ? 0.15 : 1;
            intensity = ROBOT_GLOW.intensity * face.strength * pulse * dropout * (phase === 'gameover' ? 0.5 : 1);
            const reach = 0.3;
            at = [robot.x + Math.sin(robot.yaw) * reach, faceHeight(robot.id), robot.z + Math.cos(robot.yaw) * reach];
          }
          const rounded = Math.round(intensity * 100) / 100;
          if (rounded !== glowShown) {
            glowShown = rounded;
            world.set(glow, PointLight, { intensity: rounded }).unwrap();
          }
          const where = at.map((value) => value.toFixed(3)).join(',');
          if (where !== glowAt) {
            glowAt = where;
            world.set(glow, Transform, { pos: at }).unwrap();
          }
        },
      });
      world.addSystem(Update, system).unwrap();
      yield () => world.removeSystem(Update, system).unwrap();
    }, 'store/stage');
  },
};

export default definePack({
  schemaVersion: '2.0.0',
  plugins: true,
  packageId: PACKAGE_IDS.stage,
  build: () => ok({
    [STAGE_PLUGIN_KEY]: {
      kind: 'plugin',
      module: { specifier: './stage.pack.ts', export: 'stage' },
    },
  }),
});
