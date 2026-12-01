import type { AssetRegistry } from '@forgeax/engine/assets-runtime';
import { definePack } from '@forgeax/engine/pack/source';
import type { Plugin } from '@forgeax/engine/plugin';
import { ok } from '@forgeax/engine/types';
import { uiAssetContribution } from '@forgeax/engine/ui';
import type {} from '@forgeax/engine/app';
import { PACKAGE_IDS, UI_PLUGIN_KEY } from '../shared/ids.ts';
import { createHud } from './hud-controller.ts';

/** GUID from hud.ui.html.meta.json. */
const HUD_UI_GUID = '01a231e0-fbb8-7081-9c0e-b426a63791c7';

/** Frontend root: mounts the HUD in the presentation realm. */
export const ui: Plugin.Object<{ readonly hud: string }> = {
  name: 'store/ui',
  inject: ['assets', 'gameHost'],
  async apply(ctx, config) {
    const assets = ctx.get('assets') as unknown as AssetRegistry;
    await ctx.effect(async function* () {
      const lease = assets.installDecoder(uiAssetContribution.kind, uiAssetContribution.decoder);
      yield () => lease.dispose();
      const loaded = await assets.load(config.hud, uiAssetContribution.kind);
      if (!loaded.ok) throw loaded.error;
      yield () => assets.release(loaded.value).unwrap();
      const hud = await createHud(assets.read(loaded.value).unwrap(), ctx.gameHost!);
      yield () => hud.dispose();
    });
  },
};

export default definePack({
  schemaVersion: '2.0.0',
  plugins: true,
  packageId: PACKAGE_IDS.ui,
  build: () => ok({
    [UI_PLUGIN_KEY]: {
      kind: 'plugin',
      module: { specifier: './ui.pack.ts', export: 'ui' },
      config: { hud: { $asset: HUD_UI_GUID } },
    },
  }),
});
