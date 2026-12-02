import { AssetGuid } from '@forgeax/engine/pack/guid';
import { definePackageId, type PackageId } from '@forgeax/engine/pack/source';
import type { AssetGuid as AssetGuidValue } from '@forgeax/engine/types';

/** One package id per Pack; asset GUIDs derive from (package id, source key). */
export const PACKAGE_IDS = Object.freeze({
  materials: definePackageId('01a23200-1000-7000-8000-000000000000'),
  geometry: definePackageId('01a23200-2000-7000-8000-000000000000'),
  scene: definePackageId('01a23200-3000-7000-8000-000000000000'),
  world: definePackageId('01a23200-4000-7000-8000-000000000000'),
  desk: definePackageId('01a23200-5000-7000-8000-000000000000'),
  night: definePackageId('01a23200-6000-7000-8000-000000000000'),
  sound: definePackageId('01a23200-8000-7000-8000-000000000000'),
  build: definePackageId('01a23200-9000-7000-8000-000000000000'),
  ui: definePackageId('01a23200-7000-7000-8000-000000000000'),
  stage: definePackageId('01a23200-a000-7000-8000-000000000000'),
});

export function assetGuid(packageId: PackageId, sourceKey: string): AssetGuidValue {
  return AssetGuid.derive(packageId, sourceKey);
}

export function guidText(value: AssetGuidValue): string {
  return AssetGuid.format(value);
}

export const materialGuid = (key: string) => assetGuid(PACKAGE_IDS.materials, `material/${key}`);
export const meshGuid = (key: string) => assetGuid(PACKAGE_IDS.geometry, `mesh/${key}`);

/** assets/textures/signs.png (GUID from its .meta.json sidecar), drawn by tools/assetgen/sign_atlas.py. */
export const SIGN_TEXTURE_GUID = '01a234d3-1057-7fc5-918e-a59bf5ebc4dc';

export const SCENE_SOURCE_KEY = 'scene/store';
export const WORLD_PLUGIN_KEY = 'plugin/world';
export const DESK_PLUGIN_KEY = 'plugin/desk';
export const NIGHT_PLUGIN_KEY = 'plugin/night';
export const SOUND_PLUGIN_KEY = 'plugin/sound';
export const STAGE_PLUGIN_KEY = 'plugin/stage';
export const UI_PLUGIN_KEY = 'plugin/host';
export const BUILD_PLUGIN_KEY = 'plugin/build';
