import { createBoxGeometry, createMeshBuilder } from '@forgeax/engine/geometry';
import { definePack } from '@forgeax/engine/pack/source';
import type { AssetGuid, MeshAsset } from '@forgeax/engine/types';
import { ok } from '@forgeax/engine/types';
import { materialGuid, PACKAGE_IDS } from './shared/ids.ts';
import { buildProps, PROP_GROUPS } from './shared/props.ts';
import { MATERIAL_KEYS, propMaterialKey } from './shared/surfaces.ts';

function withMaterial(mesh: MeshAsset, material: AssetGuid, sourceKey: string): MeshAsset {
  return { ...mesh, materialSlots: [{ slotName: 'surface', sourceKey, defaultMaterial: material }] };
}

/** A unit cube per block material, scaled by each entity's Transform, and one merged mesh per prop group. */
export default definePack({
  schemaVersion: '2.0.0',
  packageId: PACKAGE_IDS.geometry,
  name: 'Unmanned Store / Geometry',
  build: () => {
    const cube = createBoxGeometry(1, 1, 1);
    if (!cube.ok) return cube;
    const outputs: Record<string, MeshAsset> = {};
    for (const key of MATERIAL_KEYS)
      outputs[`mesh/cube-${key}`] = withMaterial(cube.value, materialGuid(key), `store:cube-${key}`);
    const props = buildProps();
    for (const group of PROP_GROUPS) {
      const { position, normal, uv, color, indices } = props[group];
      const mesh = createMeshBuilder({
        attributes: { position, normal, uv, color },
        indices,
        materialSlots: [{
          slotName: 'surface', sourceKey: `store:props-${group}`, defaultMaterial: materialGuid(propMaterialKey(group)),
        }],
        attributeStorage: 'interleaved',
      }).build();
      if (!mesh.ok) return mesh;
      outputs[`mesh/props-${group}`] = mesh.value;
    }
    return ok(outputs);
  },
});
