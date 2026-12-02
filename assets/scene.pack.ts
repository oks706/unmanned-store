import { AudioListener } from '@forgeax/engine/audio';
import { quat } from '@forgeax/engine/math';
import { definePack } from '@forgeax/engine/pack/source';
import {
  ANTIALIAS_FXAA,
  BLOOM_ENABLED,
  Camera,
  LensEffects,
  MeshFilter,
  MeshRenderer,
  perspective,
  PointLight,
  Skylight,
  TONEMAP_ACES_FILMIC,
  Visibility,
  VisibilityStateValue,
} from '@forgeax/engine/render';
import { ChildOf, Name, Transform } from '@forgeax/engine/scene';
import type { SceneAsset, SceneEntity } from '@forgeax/engine/types';
import { ok } from '@forgeax/engine/types';
import { guidText, meshGuid, PACKAGE_IDS, SCENE_SOURCE_KEY } from './shared/ids.ts';
import {
  BLOCKS,
  CCTV_CAMERAS,
  CCTV_LENS_REST,
  DOOR_LIGHT_COLOR,
  DOOR_LIGHTS,
  EMERGENCY_LIGHT,
  LAMPS,
  MONITOR_SCREEN_KEY,
  OFFICE_EYE,
  ROBOT_GLOW,
  SHUTTER_OPEN_Y,
  SHUTTER_SIZE,
  SHUTTER_Z,
  SHUTTERS,
  TUBE_LIT_INTENSITY,
  type Lamp,
  type MaterialKey,
  type Vec3,
} from './shared/layout.ts';
import { PROP_GROUPS } from './shared/props.ts';
import { ROBOTS, type RobotId } from './shared/robots.ts';

function spawn(id: RobotId): Vec3 {
  const start = ROBOTS.find((robot) => robot.id === id)!.routes[0]![0]!;
  return [start.x, 0, start.z];
}

type Entry = readonly [string, SceneEntity];
type Quat = readonly [number, number, number, number];

const IDENTITY: Quat = [0, 0, 0, 1];

function asQuat(value: ArrayLike<number>): Quat {
  return [value[0] ?? 0, value[1] ?? 0, value[2] ?? 0, value[3] ?? 1];
}

function mesh(key: string, mesh: string, pos: Vec3, scale: Vec3 = [1, 1, 1], extra: Record<string, unknown> = {}): Entry {
  return [key, {
    components: {
      Name: { value: key },
      Transform: { pos, scale, quat: IDENTITY },
      MeshFilter: { assetHandle: guidText(meshGuid(mesh)) },
      MeshRenderer: { materials: [] },
      ...extra,
    },
  }];
}

const cube = (key: string, material: MaterialKey, pos: Vec3, size: Vec3, extra: Record<string, unknown> = {}) =>
  mesh(key, `cube-${material}`, pos, size, extra);

const visible = (shown: boolean) => ({
  Visibility: { state: shown ? VisibilityStateValue.inherited : VisibilityStateValue.hidden },
});

/** A lit and a dark tube in the same place: stage.pack.ts shows the one that matches the lamp. */
function tubes(lamp: Lamp): Entry[] {
  if (!lamp.tube) return [];
  const lit = lamp.intensity >= TUBE_LIT_INTENSITY;
  const at: Vec3 = [lamp.position[0], 2.975, lamp.position[2]];
  return [
    cube(`${lamp.key}/tube`, 'light-tube', at, lamp.tube, visible(lit)),
    cube(`${lamp.key}/tube-off`, 'light-tube-off', at, lamp.tube, visible(!lit)),
  ];
}

/** Shared look for every camera; CCTV cameras add a gain boost and lens damage. */
function cameraData(fov: number, exposure: number) {
  return {
    ...perspective({ fov, aspect: 16 / 9, near: 0.05, far: 80, autoAspect: true }),
    tonemap: TONEMAP_ACES_FILMIC,
    antialias: ANTIALIAS_FXAA,
    exposure,
    bloom: BLOOM_ENABLED,
    bloomThreshold: 1,
    bloomIntensity: 0.35,
    clearColor: [0, 0, 0, 1],
  };
}

/**
 * Imported robot models (assets/models, made with tools/assetgen). TRELLIS.2 output is 1 m tall,
 * centred on the origin, Y up and facing +Z, so each model is scaled to its height and lifted by half.
 */
const ROBOT_MODELS: Readonly<Record<RobotId, { readonly name: string; readonly mesh: string; readonly height: number }>> = {
  a: { name: 'Robot A (guide)', mesh: '01a231f6-4710-7479-a93b-54a7fe74c9a9', height: 1.7 },
  b: { name: 'Robot B (helper)', mesh: '01a231f6-5c43-7e3e-96ac-9fe2ee6e3537', height: 1.1 },
  d: { name: 'Robot D (kiosk)', mesh: '01a231f6-7281-70ad-8712-9d79ed1fdcb9', height: 1.5 },
};

/** The robot root (moved by the night rules) and its model as a child. */
function robot(id: RobotId): Entry[] {
  const model = ROBOT_MODELS[id];
  return [
    [`robot/${id}`, { components: { Name: { value: model.name }, Transform: { pos: spawn(id), quat: IDENTITY } } }],
    [`robot/${id}/model`, {
      components: {
        Name: { value: `${model.name} model` },
        Transform: { pos: [0, model.height / 2, 0], scale: [model.height, model.height, model.height], quat: IDENTITY },
        MeshFilter: { assetHandle: model.mesh },
        MeshRenderer: { materials: [] },
        ChildOf: { parent: `robot/${id}` },
      },
    }],
  ];
}

function storeScene(): SceneAsset {
  const pointLight = (key: string, position: Vec3, color: Vec3, intensity: number, range: number): Entry => [key, {
    components: { Name: { value: key }, Transform: { pos: position }, PointLight: { color, intensity, range } },
  }];
  const entries: Entry[] = [
    // The monitor screen can be hidden when the power fails.
    ...BLOCKS.map((block) => cube(block.key, block.material, block.center, block.size,
      block.key === MONITOR_SCREEN_KEY ? visible(true) : {})),
    // Shelves, goods, the cooler and clutter: one merged mesh per material, authored in world space.
    ...PROP_GROUPS.map((group) => mesh(`props/${group}`, `props-${group}`, [0, 0, 0])),
    ...Object.values(SHUTTERS).map((shutter) =>
      cube(shutter.key, 'shutter-metal', [shutter.x, SHUTTER_OPEN_Y, SHUTTER_Z], SHUTTER_SIZE)),
    ...Object.values(DOOR_LIGHTS).map((light) => pointLight(light.key, light.position, DOOR_LIGHT_COLOR, 0, 3.5)),
    pointLight(EMERGENCY_LIGHT.key, EMERGENCY_LIGHT.position, EMERGENCY_LIGHT.color, 0, 5),
    pointLight(ROBOT_GLOW.key, [0, -5, 0], ROBOT_GLOW.color, 0, ROBOT_GLOW.range),
    ...LAMPS.flatMap((lamp): Entry[] => [
      [lamp.key, {
        components: {
          Name: { value: lamp.key },
          Transform: { pos: lamp.position },
          PointLight: { color: lamp.color, intensity: lamp.intensity, range: lamp.range },
        },
      }],
      ...tubes(lamp),
    ]),
    ['skylight', {
      components: {
        Name: { value: 'Night ambient' },
        Skylight: { color: [0.2, 0.22, 0.28], groundColor: [0.05, 0.05, 0.06], intensity: 0.06 },
      },
    }],
    ['camera/office', {
      components: {
        Name: { value: 'Office camera' },
        Transform: { pos: OFFICE_EYE, quat: IDENTITY },
        Camera: cameraData(1.13, 1.2),
        // The player's ears stay in the office, also while watching CCTV.
        AudioListener: {},
      },
    }],
    ...CCTV_CAMERAS.map((cctv): Entry => [cctv.key, {
      components: {
        Name: { value: `CCTV ${cctv.label}` },
        Transform: { pos: cctv.eye, quat: asQuat(quat.fromLookAt(quat.create(), cctv.eye, cctv.target, [0, 1, 0])) },
        Camera: cameraData(1.25, 1.3),
        LensEffects: CCTV_LENS_REST,
      },
    }]),
    ...robot('a'),
    ...robot('b'),
    ...robot('d'),
  ];
  return { kind: 'scene', entities: Object.fromEntries(entries) };
}

export default definePack({
  schemaVersion: '2.0.0',
  packageId: PACKAGE_IDS.scene,
  name: 'Unmanned Store / Scene',
  sceneComponents: [
    AudioListener, Camera, ChildOf, LensEffects, MeshFilter, MeshRenderer, Name, PointLight, Skylight, Transform, Visibility,
  ],
  build: () => ok({ [SCENE_SOURCE_KEY]: storeScene() }),
});
