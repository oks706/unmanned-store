# Unmanned Store: Night Shift

[한국어](README.md) | English

[![In a power cut, a guide robot with a glowing face screen stands in the dark office doorway](docs/screenshots/power-cut.jpg)](https://oks706.github.io/unmanned-store/)

A short horror game set in the back office of a 24-hour unmanned convenience store, where you work
the night shift. At night the store's guide robots start moving strangely. Watch them on the CCTV,
hold them off with the shutters and door lights, and survive until 6 AM. This demo has Night 1 only
(about 7 minutes of real time). Voice and on-screen text are in Korean.

**Play now: <https://oks706.github.io/unmanned-store/>** (Chrome or Edge on a PC recommended)

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/phone-call.jpg" width="100%" alt="The office desk with a subtitle from the owner's phone call"></td>
    <td width="50%"><img src="docs/screenshots/cctv-counter.jpg" width="100%" alt="CCTV camera 2: the counter and the shelves"></td>
  </tr>
  <tr>
    <td align="center">Midnight: the owner's call starts the shift</td>
    <td align="center">Six CCTV cameras cover the store</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/cctv-cooler.jpg" width="100%" alt="CCTV camera 3: the drinks cooler and the snack aisle"></td>
    <td width="50%"><img src="docs/screenshots/door-light.jpg" width="100%" alt="A helper robot lit by the right door light"></td>
  </tr>
  <tr>
    <td align="center">The empty store at midnight</td>
    <td align="center">Whatever is at the door shows only in the light</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/power-out.jpg" width="100%" alt="The dark office after the power runs out"></td>
    <td width="50%"><img src="docs/screenshots/shift-report.jpg" width="100%" alt="The shift report at 6 AM"></td>
  </tr>
  <tr>
    <td align="center">When the power runs out, the lights go out</td>
    <td align="center">Hold out until 6 AM for the shift report</td>
  </tr>
</table>

## Controls

| Key | Action |
|:--|:--|
| `Enter` | Start the shift / play again |
| Mouse to the left or right edge | Look at the left or right door |
| `Space` | Raise or lower the CCTV monitor |
| `1`–`6` | Switch CCTV camera (with the monitor up) |
| `Q` / `E` | Left / right shutter (with the monitor down) |
| `A` / `D` | Left / right door light (also while watching the CCTV) |
| `C` | Answer / hang up the phone |

- When the shift starts, the store owner calls. Answer the phone to hear the rules.
- Robots seen on the CCTV do not move. The monitor, shutters and lights all use power.
- When something reaches a door, a "ding-dong" chime sounds. A robot says goodbye when it leaves.
- Works best in a browser with WebGPU (recent Chrome or Edge). Play with sound on.

## Updates

- **0.2.2** (2026-12-02): Fixed the game failing to start in Firefox.
- **0.2.1** (2026-12-02): Fixed the Korean wording of the game-over message.
- **0.2.0** (2026-12-02)
  - The store is now furnished: shelves full of goods, a drinks cooler, the counter with a cigarette
    display, an ATM, an ice cream freezer, floor and ceiling tiles, stock in the warehouse, and
    Korean signs and posters around the store.
  - Power cut: the lights die one by one, and something appears in a dark doorway.
  - 6 AM ending: the lights come back on, the store announces it is open, and a shift report shows
    the power left, robots sent back, shutters brought down and time spent on the CCTV.
- **0.1.0** (2026-12-02): night 1 released.

## Open source

This game is built with the open-source web game engine
**[ForgeAX Engine](https://github.com/ForgeAX/forgeax-engine)** (Apache License 2.0). 3D rendering
(WebGPU with a WebGL2 fallback), ECS game logic, audio, UI and the web build all use this engine.
Engine version: `@forgeax/engine` 0.8.0-dev.1.

The robot 3D models, voices and sound effects were generated on a local PC with open models
(Z-Image, TRELLIS.2, Qwen3-TTS and Stable Audio 3, run with WanGP). Store props such as the shelves and
goods are built in code, and the text on signs and posters is drawn with Noto Sans KR (SIL Open Font
License). Sources and licenses are in [CREDITS.md](CREDITS.md).

## License

The game's code and assets are **all rights reserved**. You are welcome to play it on the published
page, but you may not copy, modify, redistribute or reuse them in other projects without permission.
See [LICENSE](LICENSE). Third-party components such as the ForgeAX Engine keep their own licenses
([THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)).

## Development

Requires Node.js 22.13 or later and pnpm.

```bash
pnpm install
pnpm exec forgeax dev start          # dev server and game window
pnpm test                            # unit tests: rules, routes, CCTV visibility, call subtitles
pnpm exec forgeax project play scripts/playthrough.mjs --json   # browser playthrough test
pnpm exec forgeax project play scripts/cctv-tour.mjs --json     # screenshots of the office and all six CCTV feeds
pnpm exec forgeax project build --out-dir release --base ./      # static web build
```

| Path | Contents |
|:--|:--|
| `assets/shared/` | Store floor plan, props (shelves, goods, drinks cooler and more, built in code), robot routes and states, CCTV visibility, night rules, the owner's call script and subtitles |
| `assets/*.pack.ts` | Materials, geometry, scene, office (view and CCTV), night rules, sound, build settings (loading screen) |
| `assets/ui/` | HUD, phone, CCTV screen, loading screen |
| `assets/models/`, `assets/audio/` | Generated robot 3D models, voices and sound effects |
| `assets/textures/` | Sign and poster texture (made by `tools/assetgen/sign_atlas.py`) |
| `tools/assetgen/` | Prompts and scripts used to generate the assets with local models (WanGP), and the sign texture generator |
| `docs/` | Design, engine plan, models used and their licenses (in Korean); README screenshots in `docs/screenshots/` |

Asset sources and licenses are in [CREDITS.md](CREDITS.md).
