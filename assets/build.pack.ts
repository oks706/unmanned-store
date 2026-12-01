import type {} from '@forgeax/engine/devkit/plugin-build';
import { definePack } from '@forgeax/engine/pack/source';
import type { Plugin } from '@forgeax/engine/plugin';
import { ok } from '@forgeax/engine/types';
import { BUILD_PLUGIN_KEY, PACKAGE_IDS } from './shared/ids.ts';
import { STARTUP_LABELS, STARTUP_UI } from './ui/startup-screen.ts';

/** Build root: project policy for the generated Host, here the game's own loading and failure screens. */
export const build: Plugin = {
  name: 'store/build',
  provide: ['devkitAppOptions'],
  apply(ctx) {
    ctx.provide('devkitAppOptions', { startupUi: STARTUP_UI, loadingLabels: STARTUP_LABELS });
  },
};

export default definePack({
  schemaVersion: '2.0.0',
  plugins: true,
  packageId: PACKAGE_IDS.build,
  build: () => ok({
    [BUILD_PLUGIN_KEY]: {
      kind: 'plugin',
      module: { specifier: './build.pack.ts', export: 'build' },
    },
  }),
});
