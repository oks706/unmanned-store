import { definePack } from '@forgeax/engine/pack/source';
import { Materials } from '@forgeax/engine/render';
import { ok } from '@forgeax/engine/types';
import { PACKAGE_IDS, SIGN_TEXTURE_GUID } from './shared/ids.ts';
import { PROP_GROUPS } from './shared/props.ts';
import { MATERIAL_KEYS, PROP_SURFACES, propMaterialKey, SURFACES } from './shared/surfaces.ts';

export default definePack({
  schemaVersion: '2.0.0',
  packageId: PACKAGE_IDS.materials,
  name: 'Unmanned Store / Materials',
  build: () =>
    ok({
      ...Object.fromEntries(MATERIAL_KEYS.map((key) => {
        const surface = SURFACES[key];
        return [`material/${key}`, Materials.standard({
          baseColor: [surface.color[0], surface.color[1], surface.color[2], 1],
          metallic: surface.metallic ?? 0,
          roughness: surface.roughness,
          ...(surface.emissive
            ? { emissive: [surface.emissive[0], surface.emissive[1], surface.emissive[2]], emissiveIntensity: surface.emissiveIntensity ?? 1 }
            : {}),
        })];
      })),
      // Props carry their colour per vertex (times the sign atlas for signs); the material sets the finish.
      ...Object.fromEntries(PROP_GROUPS.map((group) => {
        const surface = PROP_SURFACES[group];
        const texture = surface.signs ? { baseColorTexture: { texture: SIGN_TEXTURE_GUID } } : {};
        return [`material/${propMaterialKey(group)}`, surface.unlit
          ? Materials.unlit([1, 1, 1, 1], texture)
          : Materials.standard({ baseColor: [1, 1, 1, 1], metallic: surface.metallic ?? 0, roughness: surface.roughness, ...texture })];
      })),
    }),
});
