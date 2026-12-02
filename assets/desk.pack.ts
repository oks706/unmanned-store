import { defineSystem, Time, Update } from '@forgeax/engine/ecs';
import { INPUT_SNAPSHOT_RESOURCE_KEY } from '@forgeax/engine/input';
import { definePack } from '@forgeax/engine/pack/source';
import type { Plugin } from '@forgeax/engine/plugin';
import { LensEffects, setActiveCamera } from '@forgeax/engine/render';
import { PropagateTransforms, setTransformLookAt } from '@forgeax/engine/scene';
import { ok } from '@forgeax/engine/types';
import { DESK_PLUGIN_KEY, PACKAGE_IDS } from './shared/ids.ts';
import {
  CCTV_CAMERAS,
  CCTV_LENS_REST,
  CCTV_LENS_SWITCH,
  CCTV_SETTLE_SECONDS,
  OFFICE_EYE,
  OFFICE_MAX_YAW,
  type Vec3,
} from './shared/layout.ts';
import {
  DESK_COMMAND_CHANNEL,
  DESK_STATE_CHANNEL,
  resolveStoreEntity,
  type DeskCommand,
  type DeskState,
  type StoreDeskService,
} from './shared/protocol.ts';
import { cameraSees } from './shared/visibility.ts';

/** Cursor x in [-1, 1] -> look angle: still around the middle, turning toward a door near the edges. */
function lookTarget(cursorX: number): number {
  const edge = Math.min(1, Math.max(0, (Math.abs(cursorX) - 0.2) / 0.7));
  return Math.sign(cursorX) * edge * edge * (3 - 2 * edge) * OFFICE_MAX_YAW;
}

function isDeskCommand(value: unknown): value is DeskCommand {
  if (!value || typeof value !== 'object' || !('kind' in value)) return false;
  const command = value as { kind: unknown; index?: unknown };
  if (command.kind === 'toggle-monitor' || command.kind === 'sync') return true;
  return command.kind === 'select-camera' && typeof command.index === 'number';
}

const mix = (rest: number, peak: number, amount: number) => rest + (peak - rest) * amount;

/** The security desk: the seated office view, the CCTV monitor and camera selection. */
export const desk: Plugin = {
  name: 'store/desk',
  provide: 'storeDesk',
  inject: ['world', 'gameHost', 'storeScene'],
  apply(ctx) {
    const world = ctx.world;
    const host = ctx.gameHost;
    if (host === undefined) throw new Error('store/desk requires the App-owned GameHost');
    const officeCamera = resolveStoreEntity(world, ctx.storeScene, 'camera/office');
    const cctvCameras = CCTV_CAMERAS.map((camera) => resolveStoreEntity(world, ctx.storeScene, camera.key));
    const commands: DeskCommand[] = [];
    let controls = true;
    let lookAround = true;
    let monitorUp = false;
    let cameraIndex = 0;
    let yaw = 0;
    let targetYaw = 0;
    let focusTarget: Vec3 | undefined;
    let shakeLeft = 0;
    let shakeStrength = 0;
    let shownCamera: number | undefined;
    let published = '';
    // CCTV picture noise: strong when a feed appears, settling to the clean rest look.
    let feedSince = 0;
    let feedSettled = true;

    const service: StoreDeskService = {
      view: () => ({ monitorUp, cameraIndex }),
      setControls: (enabled, look = enabled) => {
        controls = enabled;
        lookAround = look;
        if (!enabled) monitorUp = false;
        if (!look) targetYaw = 0;
      },
      focus: (target) => {
        focusTarget = target;
      },
      shake: (seconds, strength) => {
        shakeLeft = seconds;
        shakeStrength = strength;
      },
      isOnFeed: (point) => monitorUp && cameraSees(CCTV_CAMERAS[cameraIndex]!, point),
    };

    ctx.effect(function* () {
      // The player aims the cursor at buttons, so the canvas never captures the pointer.
      host.setPointerLockAllowed?.(false);
      const receive = (event: MessageEvent) => {
        const data = event.data as { channel?: unknown; command?: unknown } | undefined;
        if (data?.channel === DESK_COMMAND_CHANNEL && isDeskCommand(data.command)) commands.push(data.command);
      };
      host.port?.addEventListener('message', receive);
      host.port?.start();
      yield () => host.port?.removeEventListener('message', receive);
      yield ctx.provide('storeDesk', service);

      const system = defineSystem({
        name: 'store-desk',
        before: [PropagateTransforms],
        queries: [],
        fn: () => {
          const input = world.getResource(INPUT_SNAPSHOT_RESOURCE_KEY);
          const time = world.getResource(Time);
          const dt = time.delta;
          if (input.keyboard.justPressedCode('Space')) commands.push({ kind: 'toggle-monitor' });
          for (let index = 0; index < cctvCameras.length; index += 1)
            if (input.keyboard.justPressedCode(`Digit${index + 1}`)) commands.push({ kind: 'select-camera', index });
          let resync = false;
          for (const command of commands.splice(0)) {
            if (command.kind === 'sync') resync = true;
            else if (!controls) continue;
            else if (command.kind === 'toggle-monitor') monitorUp = !monitorUp;
            // Camera keys only switch the feed while the monitor is up; Space alone raises it.
            else if (monitorUp && command.index >= 0 && command.index < cctvCameras.length) cameraIndex = command.index;
          }

          const view = monitorUp ? cctvCameras[cameraIndex]! : officeCamera;
          if (view !== shownCamera) {
            setActiveCamera(world, view);
            shownCamera = view;
            if (monitorUp) {
              feedSince = time.elapsed;
              feedSettled = false;
            }
          }
          if (monitorUp && !feedSettled) {
            const age = time.elapsed - feedSince;
            const noise = age >= CCTV_SETTLE_SECONDS * 5 ? 0 : Math.exp(-age / CCTV_SETTLE_SECONDS);
            world.set(view, LensEffects, {
              grainIntensity: mix(CCTV_LENS_REST.grainIntensity, CCTV_LENS_SWITCH.grainIntensity, noise),
              chromaticAberration: mix(CCTV_LENS_REST.chromaticAberration, CCTV_LENS_SWITCH.chromaticAberration, noise),
            }).unwrap();
            if (noise === 0) feedSettled = true;
          }

          // Office view: follow the cursor, or stare at a focus point during a jumpscare.
          if (!monitorUp && lookAround && focusTarget === undefined) {
            const cursor = input.mouse.position;
            const size = host.drawingBufferSize?.();
            if (cursor && size && size.width > 0) targetYaw = lookTarget((cursor.x / size.width) * 2 - 1);
          }
          yaw += (targetYaw - yaw) * (1 - Math.exp(-6 * dt));
          let eye: Vec3 = OFFICE_EYE;
          if (shakeLeft > 0) {
            shakeLeft = Math.max(0, shakeLeft - dt);
            const amount = shakeStrength * (0.4 + 0.6 * Math.random());
            eye = [OFFICE_EYE[0] + (Math.random() - 0.5) * amount, OFFICE_EYE[1] + (Math.random() - 0.5) * amount, OFFICE_EYE[2]];
          }
          const target: Vec3 = focusTarget ?? [OFFICE_EYE[0] + Math.sin(yaw), OFFICE_EYE[1] - 0.04, OFFICE_EYE[2] - Math.cos(yaw)];
          setTransformLookAt(world, officeCamera, eye, target).unwrap();

          const key = `${monitorUp}:${cameraIndex}`;
          if (key !== published || resync) {
            published = key;
            const state: DeskState = { monitorUp, cameraIndex };
            host.port?.postMessage({ channel: DESK_STATE_CHANNEL, state });
          }
        },
      });
      world.addSystem(Update, system).unwrap();
      yield () => world.removeSystem(Update, system).unwrap();

      // Read-only state for playthrough scripts and live inspection.
      const unregisterRead = host.gameProjection?.registerRead({
        id: 'store.desk',
        title: 'Security desk',
        description: 'Whether the CCTV monitor is up, the selected camera, and the office look angle.',
        read: () => ({
          monitorUp,
          cameraIndex,
          camera: CCTV_CAMERAS[cameraIndex]?.label ?? '',
          controls,
          feedSettled,
          yaw: Math.round(yaw * 1000) / 1000,
        }),
      });
      if (unregisterRead !== undefined) yield unregisterRead;
    }, 'store/desk');
  },
};

export default definePack({
  schemaVersion: '2.0.0',
  plugins: true,
  packageId: PACKAGE_IDS.desk,
  build: () => ok({
    [DESK_PLUGIN_KEY]: {
      kind: 'plugin',
      module: { specifier: './desk.pack.ts', export: 'desk' },
    },
  }),
});
