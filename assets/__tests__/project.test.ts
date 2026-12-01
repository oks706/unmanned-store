import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { assetGuid, BUILD_PLUGIN_KEY, guidText, PACKAGE_IDS, UI_PLUGIN_KEY, WORLD_PLUGIN_KEY } from '../shared/ids.ts';
import { BLOCKS, CCTV_CAMERAS, LAMPS } from '../shared/layout.ts';
import { ROBOTS } from '../shared/robots.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const insideBuilding = (x: number, z: number) => x >= -6 && x <= 8 && z >= -12 && z <= 6;

describe('project manifest', () => {
  it('roots the engine at the world plugin and the frontend at the HUD plugin', async () => {
    const manifest = JSON.parse(await readFile(resolve(root, 'forge.json'), 'utf8')) as {
      roots: { engine?: string; frontend?: string; build?: string };
    };
    expect(manifest.roots.engine).toBe(guidText(assetGuid(PACKAGE_IDS.world, WORLD_PLUGIN_KEY)));
    expect(manifest.roots.frontend).toBe(guidText(assetGuid(PACKAGE_IDS.ui, UI_PLUGIN_KEY)));
    expect(manifest.roots.build).toBe(guidText(assetGuid(PACKAGE_IDS.build, BUILD_PLUGIN_KEY)));
  });
});

describe('store layout', () => {
  it('uses unique scene keys', () => {
    const keys = [...BLOCKS.map((block) => block.key), ...LAMPS.map((lamp) => lamp.key), ...CCTV_CAMERAS.map((camera) => camera.key)];
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('gives every block a positive size', () => {
    for (const block of BLOCKS) for (const extent of block.size) expect(extent).toBeGreaterThan(0);
  });

  it('keeps every CCTV camera and robot waypoint inside the building', () => {
    for (const camera of CCTV_CAMERAS) expect(insideBuilding(camera.eye[0], camera.eye[2])).toBe(true);
    for (const robot of ROBOTS)
      for (const route of robot.routes) for (const point of route) expect(insideBuilding(point.x, point.z)).toBe(true);
  });
});
