# Game Feedback

记录开发期间确认的 Engine、SDK、模板、构建、资产、运行时或浏览器问题。该文件会和根
`README.md` 一起原样进入 Web ZIP；不要写入 token、密码、私有 URL 或其他敏感信息。

```markdown
### YYYY-MM-DD — Short issue title

- Scope: Engine | SDK | template | build | asset | runtime | browser
- Reproduction: exact command or smallest user-visible sequence
- Expected: what should happen
- Actual: what happened
- Evidence: log, screenshot, URL, or commit path
- Status: open | workaround | fixed | blocked
```

### 2026-12-01 — Windows: SDK seed build cache breaks `dev start` on a fresh `empty` project

- Scope: SDK (Engine 0.8.0-dev.1.ace3ac0f3602, Windows 11, Node 24.22.2, pnpm 12.15.0)
- Reproduction: `forgeax project new <dir> --template empty`, then `pnpm exec forgeax dev start --headless true --json` from the new project.
- Expected: the empty scene starts and reaches `phase: ready`.
- Actual: `live-not-ready` with `produce-failed <- pack-source-output-invalid: expected one terminal dynamic Pack product for every source subject`, detail `sourcePath: <project>\assets\scene-owner.pack.ts`.
- Cause (from `@forgeax/engine-import` dist): `project new` writes `.forgeax/sdk-build-cache.json`, pointing at the SDK's `authoring/build-cache` seed. A seed hit is relocated by `createProductRelocation`, which swaps only the root token, so a product built on a POSIX host comes back with `sourceKey` `<project>\` + `/assets/scene-owner.pack.ts` (mixed separators). `produceScriptablePackProducts` then looks products up by the native `source.sourcePath` (`<project>\assets\scene-owner.pack.ts`), misses, and reports the error.
- Workaround: rename `.forgeax/sdk-build-cache.json` (here to `sdk-build-cache.json.disabled`) and delete `.forgeax/ddc/build-cache`; `readSdkBuildCache` then returns no seed, products are cooked locally, and `dev start` reaches `ready` on the hardware backend.
- Suggested fix: normalise path separators of relocated strings (or of the `productsBySource` keys) to the host's native form, as `canonicalScriptableSourcePath` already does for identities.
- Status: workaround

### 2026-12-02 — Release build omits the render kernel WASM, so the page requests it and gets 404

- Scope: build (Engine 0.8.0-dev.1.ace3ac0f3602, Windows 11)
- Reproduction: `pnpm exec forgeax project build --out-dir release --base ./`, serve `release/` from a static host (GitHub Pages here) and open the page.
- Expected: every file the page requests is in `release/`.
- Actual: `GET assets/forgeax_render_kernel_wasm_bg.wasm` returns 404. No console error and the game runs, but the release then differs from `dev start`, where Vite serves the file from `@forgeax/engine-render-kernel/dist/`.
- Cause: `@forgeax/engine-render-kernel/dist/hot-path.mjs` resolves the default path through a variable (`const defaultWasmRel = "./forgeax_render_kernel_wasm_bg.wasm"; new URL(defaultWasmRel, import.meta.url)`), so Vite's `new URL('<literal>', import.meta.url)` asset detection never sees the file and does not emit it.
- Workaround: after the build, copy `@forgeax/engine-render-kernel/dist/forgeax_render_kernel_wasm_bg.wasm` into `release/assets/` (the glue resolves it relative to its chunk there).
- Suggested fix: write the literal inside the `new URL(...)` call, or have the build emit the file and pass its URL to the init function.
- Status: workaround
