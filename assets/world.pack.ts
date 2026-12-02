import { definePack } from '@forgeax/engine/pack/source';
import { joinPluginFiber, mountPluginAsset, type Plugin } from '@forgeax/engine/plugin';
import { worldDespawnScene } from '@forgeax/engine/scene';
import { ok } from '@forgeax/engine/types';
import {
  assetGuid,
  DESK_PLUGIN_KEY,
  guidText,
  NIGHT_PLUGIN_KEY,
  PACKAGE_IDS,
  SCENE_SOURCE_KEY,
  SOUND_PLUGIN_KEY,
  STAGE_PLUGIN_KEY,
  WORLD_PLUGIN_KEY,
} from './shared/ids.ts';
import type {} from './shared/protocol.ts';

/** Engine root: loads the store scene, provides it as `storeScene`, then mounts the feature plugins. */
export const world: Plugin.Object<{ readonly scene: string; readonly children: readonly string[] }> = {
  name: 'store/world',
  inject: ['world', 'assets', 'pluginPrograms'],
  async apply(ctx, config) {
    const assets = ctx.assets;
    if (!assets) throw new Error('store/world requires the asset service');
    const loading = new AbortController();
    ctx.effect(() => () => loading.abort(), 'store/scene-load');
    // Read child definitions while the scene loads; mounting still follows the authored order.
    const children = config.children.map(async (guid) => {
      await assets.readPluginDefinition(guid).catch(() => undefined);
      return guid;
    });
    const loaded = await assets.load(assets.parseGuid(config.scene), 'scene', {
      usage: 'render',
      signal: loading.signal,
    });
    if (loading.signal.aborted) {
      if (loaded.ok) assets.release(loaded.value).unwrap();
      return;
    }
    if (!loaded.ok) throw loaded.error;
    await ctx.effect(async function* () {
      const handle = loaded.value;
      yield () => {
        assets.release(handle).unwrap();
      };
      const root = assets.instantiate(handle, ctx.world).unwrap();
      yield () => worldDespawnScene(ctx.world, root).unwrap();
      yield ctx.provide('storeScene', { root });
      for (const definition of children) {
        const child = await mountPluginAsset(ctx, await definition);
        if (!child.ok) throw child.error;
        yield joinPluginFiber(child.value);
      }
    }, 'store/scene');
  },
};

export default definePack({
  schemaVersion: '2.0.0',
  plugins: true,
  packageId: PACKAGE_IDS.world,
  build: () => ok({
    [WORLD_PLUGIN_KEY]: {
      kind: 'plugin',
      module: { specifier: './world.pack.ts', export: 'world' },
      config: {
        scene: { $asset: guidText(assetGuid(PACKAGE_IDS.scene, SCENE_SOURCE_KEY)) },
        // The desk provides `storeDesk`, which the night rules use, so it mounts first.
        children: [
          { $asset: guidText(assetGuid(PACKAGE_IDS.desk, DESK_PLUGIN_KEY)) },
          { $asset: guidText(assetGuid(PACKAGE_IDS.night, NIGHT_PLUGIN_KEY)) },
          { $asset: guidText(assetGuid(PACKAGE_IDS.stage, STAGE_PLUGIN_KEY)) },
          { $asset: guidText(assetGuid(PACKAGE_IDS.sound, SOUND_PLUGIN_KEY)) },
        ],
      },
    },
  }),
});
