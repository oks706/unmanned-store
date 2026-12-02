# Credits

## Engine

- [ForgeAX Engine](https://github.com/ForgeAX/forgeax-engine) — Apache-2.0

## Generated assets

Generated locally with [WanGP](https://github.com/deepbeepmeep/Wan2GP). The prompts and settings for
every generation are in `tools/assetgen/batches/`.

| Asset type | Model | License |
|:--|:--|:--|
| Concept images | Z-Image Turbo (Tongyi-MAI) | Apache-2.0 |
| 3D models | TRELLIS.2 (Microsoft) | MIT |
| Voice lines | Qwen3-TTS VoiceDesign and Base (Qwen) | Apache-2.0 |
| Sound effects | Stable Audio 3 (Stability AI) — Powered by Stability AI | Stability AI Community License |

## Fonts

The Korean text on the in-store signs and posters is drawn into `assets/textures/signs.png` by
`tools/assetgen/sign_atlas.py` with [Noto Sans KR](https://fonts.google.com/noto/specimen/Noto+Sans+KR)
(SIL Open Font License 1.1). Only the rendered image ships; the font file is not included.

## Third-party assets

None. No external asset packs are used; every model, voice and sound was generated as described above,
and the store props are built in code (`assets/shared/props.ts`).
Engine and library licenses are in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
