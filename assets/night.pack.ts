import { defineSystem, Time, Update, type EntityHandle } from '@forgeax/engine/ecs';
import { INPUT_SNAPSHOT_RESOURCE_KEY } from '@forgeax/engine/input';
import { quat, rng } from '@forgeax/engine/math';
import { definePack } from '@forgeax/engine/pack/source';
import type { Plugin } from '@forgeax/engine/plugin';
import { PointLight, Visibility, VisibilityStateValue } from '@forgeax/engine/render';
import { PropagateTransforms, Transform } from '@forgeax/engine/scene';
import { ok } from '@forgeax/engine/types';
import { NIGHT_PLUGIN_KEY, PACKAGE_IDS } from './shared/ids.ts';
import {
  DOOR_LIGHT_INTENSITY,
  DOOR_LIGHTS,
  DYING_LAMP_KEY,
  EMERGENCY_LIGHT,
  EMERGENCY_LIGHT_INTENSITY,
  LAMPS,
  MONITOR_SCREEN_KEY,
  OFFICE_LAMP_KEYS,
  SHUTTER_CLOSED_Y,
  SHUTTER_OPEN_Y,
  SHUTTER_Z,
  SHUTTERS,
} from './shared/layout.ts';
import {
  NIGHT_COMMAND_CHANNEL,
  NIGHT_STATE_CHANNEL,
  resolveStoreEntity,
  type CallStatus,
  type NightCommand,
  type NightEvent,
  type NightPhase,
  type NightState,
  type StoreNightService,
} from './shared/protocol.ts';
import { CALL_AUTO_ANSWER, CALL_RING_DELAY, CALL_SECONDS } from './shared/call.ts';
import { createRobot, ROBOTS, stepRobot, type DoorSide, type RobotEnv, type RobotState } from './shared/robots.ts';
import {
  JUMPSCARE_SECONDS,
  NIGHT_SECONDS,
  POWER_DRAIN_PER_DEVICE,
  POWER_OUT_GRACE,
  powerUsage,
  SECONDS_PER_HOUR,
} from './shared/rules.ts';

const SIDES: readonly DoorSide[] = ['left', 'right'];
/** Shutter travel speed in metres per second. */
const SHUTTER_SPEED = 7;
/** Where a robot that gets in stands: between the desk and the chair, facing the player. */
const INTRUDER_Z = 3.6;

const DEVICE_KEYS: readonly (readonly [string, NightCommand])[] = [
  ['KeyQ', { kind: 'toggle-shutter', side: 'left' }],
  ['KeyE', { kind: 'toggle-shutter', side: 'right' }],
  ['KeyA', { kind: 'toggle-light', side: 'left' }],
  ['KeyD', { kind: 'toggle-light', side: 'right' }],
];

function isNightCommand(value: unknown): value is NightCommand {
  if (!value || typeof value !== 'object' || !('kind' in value)) return false;
  const command = value as { kind: unknown; side?: unknown };
  if (command.kind === 'start' || command.kind === 'restart' || command.kind === 'sync' || command.kind === 'call') return true;
  return (command.kind === 'toggle-shutter' || command.kind === 'toggle-light')
    && (command.side === 'left' || command.side === 'right');
}

function yawQuat(yaw: number): [number, number, number, number] {
  const value = quat.fromAxisAngle(quat.create(), [0, 1, 0], yaw);
  return [value[0] ?? 0, value[1] ?? 0, value[2] ?? 0, value[3] ?? 1];
}

const lampIntensity = (key: string) => LAMPS.find((lamp) => lamp.key === key)?.intensity ?? 0;

/** Night rules: clock, power, shutters, door lights, robots, power cut, jumpscare and the shift result. */
export const night: Plugin = {
  name: 'store/night',
  provide: 'storeNight',
  inject: ['world', 'gameHost', 'storeScene', 'storeDesk'],
  apply(ctx) {
    const world = ctx.world;
    const host = ctx.gameHost;
    if (host === undefined) throw new Error('store/night requires the App-owned GameHost');
    const desk = ctx.storeDesk;
    const entity = (key: string) => resolveStoreEntity(world, ctx.storeScene, key);
    const robotEntity = new Map(ROBOTS.map((def) => [def.id, entity(`robot/${def.id}`)] as const));
    const shutterEntity = { left: entity(SHUTTERS.left.key), right: entity(SHUTTERS.right.key) };
    const doorLightEntity = { left: entity(DOOR_LIGHTS.left.key), right: entity(DOOR_LIGHTS.right.key) };
    const emergencyLight = entity(EMERGENCY_LIGHT.key);
    const officeLamps = OFFICE_LAMP_KEYS.map((key) => ({ entity: entity(key), intensity: lampIntensity(key) }));
    const dyingLamp = entity(DYING_LAMP_KEY);
    const dyingIntensity = lampIntensity(DYING_LAMP_KEY);
    const monitorScreen = entity(MONITOR_SCREEN_KEY);
    const random = rng.create(Date.now() % 2147483647);

    let phase: NightPhase = 'intro';
    let clock = 0;
    let power = 100;
    let usage = 1;
    const shutters: Record<DoorSide, boolean> = { left: false, right: false };
    const lights: Record<DoorSide, boolean> = { left: false, right: false };
    const shutterY: Record<DoorSide, number> = { left: SHUTTER_OPEN_Y, right: SHUTTER_OPEN_Y };
    const lightShown: Record<DoorSide, number> = { left: -1, right: -1 };
    let robots: RobotState[] = [];
    const placed = new Map<string, string>();
    let phaseTimer = 0;
    let attacker: RobotState | undefined;
    let flickerIn = 0;
    let published = '';
    let lastHour = 0;
    // The owner's call: waiting -> ringing -> talking -> ended, timed in seconds per status.
    let callStatus: CallStatus = 'ended';
    let callTime = 0;
    const commands: NightCommand[] = [];
    const listeners = new Set<(event: NightEvent) => void>();
    const emit = (event: NightEvent) => {
      for (const listener of listeners) listener(event);
    };
    const setCall = (status: CallStatus) => {
      callStatus = status;
      callTime = 0;
      if (status === 'ringing') emit({ kind: 'call-ring' });
      if (status === 'talking') emit({ kind: 'call-answer' });
      if (status === 'ended') emit({ kind: 'call-end' });
    };
    /** Hang up if the phone is still ringing or talking (power cut, jumpscare, end of shift). */
    const dropCall = () => {
      if (callStatus === 'ringing' || callStatus === 'talking') setCall('ended');
    };
    const service: StoreNightService = {
      phase: () => phase,
      hours: () => clock / SECONDS_PER_HOUR,
      robots: () => robots.map((robot) => ({ id: robot.def.id, phase: robot.phase, door: robot.def.doors[robot.route]! })),
      shutterClosed: (side) => shutters[side],
      onEvent: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };

    const setIntensity = (target: EntityHandle, intensity: number) =>
      world.set(target, PointLight, { intensity }).unwrap();

    const placeRobot = (robot: RobotState) => {
      const key = `${robot.x.toFixed(3)},${robot.z.toFixed(3)},${robot.yaw.toFixed(3)}`;
      if (placed.get(robot.def.id) === key) return;
      placed.set(robot.def.id, key);
      world.set(robotEntity.get(robot.def.id)!, Transform, { pos: [robot.x, 0, robot.z], quat: yawQuat(robot.yaw) }).unwrap();
    };

    const setOfficePower = (on: boolean) => {
      for (const lamp of officeLamps) setIntensity(lamp.entity, on ? lamp.intensity : 0);
      setIntensity(emergencyLight, on ? 0 : EMERGENCY_LIGHT_INTENSITY);
      world.set(monitorScreen, Visibility, {
        state: on ? VisibilityStateValue.inherited : VisibilityStateValue.hidden,
      }).unwrap();
    };

    /** Back to the start of the shift: robots home, full power, shutters up. */
    const reset = (next: NightPhase) => {
      phase = next;
      clock = 0;
      power = 100;
      usage = 1;
      attacker = undefined;
      for (const side of SIDES) {
        shutters[side] = false;
        lights[side] = false;
      }
      robots = ROBOTS.map(createRobot);
      robots.forEach(placeRobot);
      setOfficePower(true);
      desk.focus(undefined);
      desk.shake(0, 0);
      desk.setControls(next === 'playing');
      lastHour = 0;
      dropCall();
      callStatus = next === 'playing' ? 'waiting' : 'ended';
      callTime = 0;
      if (next === 'playing') emit({ kind: 'shift-start' });
    };

    const powerOut = () => {
      phase = 'power-out';
      power = 0;
      phaseTimer = POWER_OUT_GRACE[0] + (POWER_OUT_GRACE[1] - POWER_OUT_GRACE[0]) * random.next();
      dropCall();
      emit({ kind: 'power-out' });
      for (const side of SIDES) {
        if (shutters[side]) emit({ kind: 'shutter', side, closed: false });
        shutters[side] = false;
        lights[side] = false;
      }
      setOfficePower(false);
      desk.setControls(false);
    };

    const attack = (robot: RobotState) => {
      phase = 'jumpscare';
      phaseTimer = JUMPSCARE_SECONDS;
      attacker = robot;
      robot.phase = 'entering';
      robot.x = 0;
      robot.z = INTRUDER_Z;
      robot.yaw = 0;
      placeRobot(robot);
      desk.setControls(false);
      desk.focus([0, robot.def.height, INTRUDER_Z]);
      desk.shake(JUMPSCARE_SECONDS, 0.05);
      dropCall();
      emit({ kind: 'jumpscare', robot: robot.def.id });
    };

    const finishShift = () => {
      phase = 'cleared';
      clock = NIGHT_SECONDS;
      desk.setControls(false);
      setOfficePower(true);
      dropCall();
      emit({ kind: 'cleared' });
    };

    reset('intro');

    ctx.effect(function* () {
      const receive = (event: MessageEvent) => {
        const data = event.data as { channel?: unknown; command?: unknown } | undefined;
        if (data?.channel === NIGHT_COMMAND_CHANNEL && isNightCommand(data.command)) commands.push(data.command);
      };
      host.port?.addEventListener('message', receive);
      host.port?.start();
      yield () => host.port?.removeEventListener('message', receive);
      yield ctx.provide('storeNight', service);
      yield () => listeners.clear();

      const env: RobotEnv = {
        get hours() {
          return clock / SECONDS_PER_HOUR;
        },
        watched: (x, z, height) => desk.isOnFeed([x, height, z]),
        shutterClosed: (side) => shutters[side],
        random: () => random.next(),
      };

      const system = defineSystem({
        name: 'store-night',
        before: [PropagateTransforms],
        queries: [],
        fn: () => {
          const time = world.getResource(Time);
          const dt = Math.min(time.delta, 0.1);
          const input = world.getResource(INPUT_SNAPSHOT_RESOURCE_KEY);
          for (const [code, command] of DEVICE_KEYS) if (input.keyboard.justPressedCode(code)) commands.push(command);
          if (input.keyboard.justPressedCode('Enter')) commands.push({ kind: phase === 'intro' ? 'start' : 'restart' });
          if (input.keyboard.justPressedCode('KeyC')) commands.push({ kind: 'call' });

          let resync = false;
          // Shutters need the monitor down; door lights also work while watching CCTV.
          const devicesFree = () => phase === 'playing' && !desk.view().monitorUp;
          const lightsFree = () => phase === 'playing';
          for (const command of commands.splice(0)) {
            switch (command.kind) {
              case 'start':
                if (phase === 'intro') reset('playing');
                break;
              case 'restart':
                if (phase === 'gameover' || phase === 'cleared') reset('playing');
                break;
              case 'sync':
                resync = true;
                break;
              case 'call':
                if (callStatus === 'ringing') setCall('talking');
                else if (callStatus === 'talking') setCall('ended');
                break;
              case 'toggle-shutter':
                if (devicesFree()) {
                  shutters[command.side] = !shutters[command.side];
                  emit({ kind: 'shutter', side: command.side, closed: shutters[command.side] });
                }
                break;
              case 'toggle-light':
                if (lightsFree()) {
                  lights[command.side] = !lights[command.side];
                  emit({ kind: 'light', side: command.side, on: lights[command.side] });
                }
                break;
            }
          }

          if (phase === 'playing' || phase === 'power-out') {
            clock += dt;
            const hour = Math.floor(clock / SECONDS_PER_HOUR);
            if (hour > lastHour) {
              lastHour = hour;
              emit({ kind: 'hour', hour });
            }
            if (clock >= NIGHT_SECONDS) finishShift();
          }
          if (phase === 'playing' && callStatus !== 'ended') {
            // The call is a recording that plays in real time, so its timer runs on raw host time. The game
            // clock drops the part of a long frame over the 0.1 s catch-up cap, which would leave the
            // subtitles behind the voice after every hitch.
            callTime += time.unscaledDelta;
            if (callStatus === 'waiting' && callTime >= CALL_RING_DELAY) setCall('ringing');
            else if (callStatus === 'ringing' && callTime >= CALL_AUTO_ANSWER) setCall('talking');
            else if (callStatus === 'talking' && callTime >= CALL_SECONDS) setCall('ended');
          }
          if (phase === 'playing') {
            usage = powerUsage({ monitorUp: desk.view().monitorUp, shutters, lights });
            power = Math.max(0, power - usage * POWER_DRAIN_PER_DEVICE * dt);
            if (power <= 0) powerOut();
          }
          if (phase === 'playing') {
            for (const robot of robots) {
              const events = stepRobot(robot, dt, env);
              placeRobot(robot);
              for (const event of events) emit({ kind: 'robot', robot: robot.def.id, event });
              if (events.some((event) => event.kind === 'attack')) {
                attack(robot);
                break;
              }
            }
          } else if (phase === 'power-out') {
            phaseTimer -= dt;
            if (phaseTimer <= 0) attack(robots.find((robot) => robot.phase !== 'asleep') ?? robots[0]!);
          } else if (phase === 'jumpscare') {
            phaseTimer -= dt;
            if (phaseTimer <= 0) {
              phase = 'gameover';
              desk.shake(0, 0);
            }
          }

          for (const side of SIDES) {
            // Shutters slide toward their state; door lights only work during play.
            const goal = shutters[side] ? SHUTTER_CLOSED_Y : SHUTTER_OPEN_Y;
            if (shutterY[side] !== goal) {
              const step = SHUTTER_SPEED * dt;
              const delta = goal - shutterY[side];
              shutterY[side] = Math.abs(delta) <= step ? goal : shutterY[side] + Math.sign(delta) * step;
              world.set(shutterEntity[side], Transform, { pos: [SHUTTERS[side].x, shutterY[side], SHUTTER_Z] }).unwrap();
            }
            const intensity = lights[side] && phase === 'playing' ? DOOR_LIGHT_INTENSITY : 0;
            if (lightShown[side] !== intensity) {
              lightShown[side] = intensity;
              setIntensity(doorLightEntity[side], intensity);
            }
          }

          // The dying store light stutters at random.
          flickerIn -= dt;
          if (flickerIn <= 0) {
            const lit = random.next() < 0.35;
            setIntensity(dyingLamp, lit ? dyingIntensity * (1 + 2.5 * random.next()) : 0);
            flickerIn = lit ? 0.04 + 0.12 * random.next() : 0.1 + 1.2 * random.next();
          }

          // Subtitles follow the call, so it republishes every half second while talking.
          const callTick = callStatus === 'talking' ? Math.floor(callTime * 2) : 0;
          const key = [phase, Math.floor(clock), Math.floor(power), usage, shutters.left, shutters.right,
            lights.left, lights.right, attacker?.def.id ?? '', callStatus, callTick].join('|');
          if (key !== published || resync) {
            published = key;
            const state: NightState = {
              phase,
              clock,
              power,
              usage,
              shutters: { ...shutters },
              lights: { ...lights },
              call: { status: callStatus, elapsed: callTime },
              ...(attacker ? { attacker: attacker.def.id } : {}),
            };
            host.port?.postMessage({ channel: NIGHT_STATE_CHANNEL, state });
          }
        },
      });
      world.addSystem(Update, system).unwrap();
      yield () => world.removeSystem(Update, system).unwrap();

      const unregisterRead = host.gameProjection?.registerRead({
        id: 'store.night',
        title: 'Night shift',
        description: 'Shift phase, clock, power, shutters, door lights and each robot.',
        read: () => ({
          phase,
          clock: Math.round(clock * 100) / 100,
          power: Math.round(power * 10) / 10,
          usage,
          shutters: { ...shutters },
          lights: { ...lights },
          call: { status: callStatus, elapsed: Math.round(callTime * 10) / 10 },
          attacker: attacker?.def.id ?? null,
          robots: robots.map((robot) => ({
            id: robot.def.id,
            phase: robot.phase,
            route: robot.route,
            index: robot.index,
            x: Math.round(robot.x * 100) / 100,
            z: Math.round(robot.z * 100) / 100,
            attempts: robot.attempts,
          })),
        }),
      });
      if (unregisterRead !== undefined) yield unregisterRead;
    }, 'store/night');
  },
};

export default definePack({
  schemaVersion: '2.0.0',
  plugins: true,
  packageId: PACKAGE_IDS.night,
  build: () => ok({
    [NIGHT_PLUGIN_KEY]: {
      kind: 'plugin',
      module: { specifier: './night.pack.ts', export: 'night' },
    },
  }),
});
