import { AUDIO_ENGINE_RESOURCE_KEY, audioPlugin } from '@forgeax/engine/audio';
import { defineSystem, Time, Update, type EntityHandle } from '@forgeax/engine/ecs';
import { definePack } from '@forgeax/engine/pack/source';
import type { Plugin } from '@forgeax/engine/plugin';
import { ok } from '@forgeax/engine/types';
import { PACKAGE_IDS, SOUND_PLUGIN_KEY } from './shared/ids.ts';
import { DOOR_LIGHTS, SHUTTERS } from './shared/layout.ts';
import { resolveStoreEntity, type NightEvent } from './shared/protocol.ts';
import { ROBOTS, type RobotId } from './shared/robots.ts';
import { SOUND_GUIDS, SOUND_NAMES, type SoundName } from './shared/sounds.ts';

/** 0 plays straight to the bus; higher values place the sound at its entity (panning and distance). */
const NEAR_SPATIAL = 0.7;
const VOICE_SPATIAL = 0.5;
/** The robot in a dark doorway keeps greeting, from its side, until it comes in. */
const LURK_VOICE_EVERY = 3.6;
/** Seconds after the 6 AM chime when the store announces it is open. */
const MORNING_ANNOUNCE_DELAY = 1.8;

/** Presentation only: plays the store's sounds for what the desk and the night rules report. */
export const sound: Plugin.Object<{ readonly clips: Readonly<Record<SoundName, string>> }> = {
  name: 'store/sound',
  inject: ['world', 'gameHost', 'storeScene', 'storeDesk', 'storeNight'],
  async apply(ctx, config) {
    const world = ctx.world;
    const host = ctx.gameHost;
    if (host === undefined) throw new Error('store/sound requires the App-owned GameHost');
    if (!world.hasResource(AUDIO_ENGINE_RESOURCE_KEY)) await ctx.plugin(audioPlugin());
    const audio = world.getResource(AUDIO_ENGINE_RESOURCE_KEY);
    const { assets } = host;
    const desk = ctx.storeDesk;
    const night = ctx.storeNight;
    const entity = (key: string) => resolveStoreEntity(world, ctx.storeScene, key);
    const robotRoot = new Map(ROBOTS.map((def) => [def.id, entity(`robot/${def.id}`)] as const));
    const robotModel = new Map(ROBOTS.map((def) => [def.id, entity(`robot/${def.id}/model`)] as const));
    const shutter = { left: entity(SHUTTERS.left.key), right: entity(SHUTTERS.right.key) };
    // The lights just outside each door carry the door chime, the banging and the goodbye.
    const doorVoice = { left: entity(DOOR_LIGHTS.left.key), right: entity(DOOR_LIGHTS.right.key) };

    await ctx.effect(async function* () {
      const loaded = (await assets.loadMany(SOUND_NAMES.map((name) => config.clips[name]), 'audio')).unwrap();
      yield () => {
        for (const handle of loaded) assets.release(handle).unwrap();
      };
      const clip = new Map(SOUND_NAMES.map((name, index) => [name, loaded[index]!] as const));

      // Voices that are not attached to a scene object: a small round-robin pool plus the PA and ambience.
      const pool = Array.from({ length: 4 }, () => world.spawn().unwrap());
      const pa = world.spawn().unwrap();
      const ambience = world.spawn().unwrap();
      const phone = world.spawn().unwrap();
      const callVoice = world.spawn().unwrap();
      const motorsOn = new Set<RobotId>();
      const nextBang = new Map<RobotId, number>();
      let lurkVoice: { robot: RobotId; due: number } | undefined;
      let morningDue: number | undefined;
      const clock = () => world.getResource(Time).elapsed;
      yield () => {
        for (const voice of [...pool, pa, ambience, phone, callVoice, ...robotRoot.values(), ...robotModel.values(),
          ...Object.values(doorVoice), ...Object.values(shutter)]) audio.stop(voice);
        for (const voice of [...pool, pa, ambience, phone, callVoice]) world.despawn(voice).unwrap();
      };

      let nextVoice = 0;
      const play = (voice: EntityHandle, name: SoundName, volume: number, spatialBlend = 0, loop = false, bus = 'sfx') => {
        audio.stop(voice);
        audio.play(voice, assets, clip.get(name)!, { loop, volume, spatialBlend, bus });
      };
      const flat = (name: SoundName, volume: number) => play(pool[nextVoice++ % pool.length]!, name, volume);
      const announce = (name: SoundName) => play(pa, name, 0.9);
      const stopMotors = () => {
        for (const id of motorsOn) audio.stop(robotRoot.get(id)!);
        motorsOn.clear();
      };

      const onEvent = (event: NightEvent) => {
        switch (event.kind) {
          case 'shift-start':
            lurkVoice = undefined;
            morningDue = undefined;
            announce('welcome-natural');
            play(ambience, 'store-hum', 0.6, 0, true, 'music');
            break;
          case 'hour':
            if (event.hour === 2) announce('welcome-mech1');
            if (event.hour === 4) announce('welcome-mech2');
            break;
          case 'robot': {
            const happened = event.event;
            const late = night.hours() >= 3;
            if (happened.kind === 'departed') {
              if (event.robot === 'a') play(robotModel.get('a')!, late ? 'hello-mech2' : 'hello-mech1', 1, VOICE_SPATIAL);
              if (event.robot === 'd') play(robotModel.get('d')!, 'printer', 0.9, VOICE_SPATIAL);
            } else if (happened.kind === 'arrived-door') {
              // The office door sensor chimes, so the player knows to check that side.
              play(doorVoice[happened.side], 'door-chime', 0.9, NEAR_SPATIAL);
            } else if (happened.kind === 'retreated') {
              // A robot that gives up says goodbye: safe to raise that shutter again.
              nextBang.delete(event.robot);
              play(doorVoice[happened.side], late ? 'goodbye-mech2' : 'goodbye-mech1', 1, NEAR_SPATIAL);
            }
            break;
          }
          case 'call-ring':
            play(phone, 'phone-ring', 0.8, 0, true);
            // Queue the owner's voice paused while it rings: the clip decodes now, so answering starts
            // the voice at once, in step with the subtitles that count from the same moment.
            audio.stop(callVoice);
            audio.play(callVoice, assets, clip.get('owner-call')!, { loop: false, volume: 1, spatialBlend: 0, bus: 'sfx', paused: true });
            break;
          case 'call-answer':
            audio.stop(phone);
            flat('phone-pickup', 0.8);
            audio.setPaused(callVoice, false);
            break;
          case 'call-end':
            audio.stop(phone);
            audio.stop(callVoice);
            flat('phone-hangup', 0.7);
            break;
          case 'shutter':
            play(shutter[event.side], event.closed ? 'shutter-close' : 'shutter-open', 1, NEAR_SPATIAL);
            break;
          case 'light':
            flat('button', 0.7);
            break;
          case 'power-out':
            audio.stop(ambience);
            audio.stop(pa);
            stopMotors();
            flat('power-down', 1);
            break;
          case 'lurk':
            play(robotModel.get(event.robot)!, 'hello-dying', 1, NEAR_SPATIAL);
            lurkVoice = { robot: event.robot, due: clock() + LURK_VOICE_EVERY };
            break;
          case 'jumpscare':
            lurkVoice = undefined;
            audio.stop(ambience);
            stopMotors();
            flat('jumpscare', 1);
            break;
          case 'cleared':
            lurkVoice = undefined;
            audio.stop(ambience);
            audio.stop(pa);
            stopMotors();
            flat('six-am', 0.9);
            morningDue = clock() + MORNING_ANNOUNCE_DELAY;
            break;
        }
      };
      yield night.onEvent(onEvent);

      let monitorUp = false;
      let cameraIndex = 0;
      const system = defineSystem({
        name: 'store-sound',
        queries: [],
        fn: () => {
          const view = desk.view();
          if (view.monitorUp && !monitorUp) flat('monitor-up', 0.6);
          else if (view.monitorUp && view.cameraIndex !== cameraIndex) flat('cctv-switch', 0.6);
          monitorUp = view.monitorUp;
          cameraIndex = view.cameraIndex;
          // Each moving robot hums from where it is; one held at a closed shutter bangs on it.
          const playing = night.phase() === 'playing';
          const now = clock();
          if (lurkVoice && night.phase() === 'power-out' && now >= lurkVoice.due) {
            play(robotModel.get(lurkVoice.robot)!, 'hello-dying', 1, NEAR_SPATIAL);
            lurkVoice.due = now + LURK_VOICE_EVERY;
          }
          if (morningDue !== undefined && now >= morningDue) {
            morningDue = undefined;
            if (night.phase() === 'cleared') announce('morning-natural');
          }
          for (const robot of night.robots()) {
            if (playing && robot.phase === 'at-door' && night.shutterClosed(robot.door)) {
              const due = nextBang.get(robot.id);
              if (due === undefined) nextBang.set(robot.id, now + 1.2);
              else if (now >= due) {
                play(doorVoice[robot.door], 'shutter-bang', 0.9, NEAR_SPATIAL);
                nextBang.set(robot.id, now + 3 + 2 * Math.random());
              }
            } else nextBang.delete(robot.id);
            const moving = playing && robot.phase === 'moving';
            if (moving && !motorsOn.has(robot.id)) {
              motorsOn.add(robot.id);
              play(robotRoot.get(robot.id)!, 'robot-motor', 1, NEAR_SPATIAL, true);
            } else if (!moving && motorsOn.has(robot.id)) {
              motorsOn.delete(robot.id);
              audio.stop(robotRoot.get(robot.id)!);
            }
          }
        },
      });
      world.addSystem(Update, system).unwrap();
      yield () => world.removeSystem(Update, system).unwrap();
    }, 'store/sound');
  },
};

export default definePack({
  schemaVersion: '2.0.0',
  plugins: true,
  packageId: PACKAGE_IDS.sound,
  build: () => ok({
    [SOUND_PLUGIN_KEY]: {
      kind: 'plugin',
      module: { specifier: './sound.pack.ts', export: 'sound' },
      // Referencing every clip here keeps them in the build closure.
      config: { clips: Object.fromEntries(SOUND_NAMES.map((name) => [name, { $asset: SOUND_GUIDS[name] }])) },
    },
  }),
});
