# 생성 모델과 무료 에셋 (2026-12-01 조사)

공개 GitHub 저장소와 웹 배포를 전제로, 라이선스가 확인된 것만 쓴다. 출처는 문서 끝에 있다.

## 생성 모델 (로컬 WanGP로 실행)

WanGP 위치는 환경 변수 `WANGP_ROOT`로 지정한다. 생성은 `tools/assetgen/run_batch.py`와
`tools/assetgen/batches/*.json`으로 하며, 원본 결과는 `.assetgen/`(Git 제외)에 쌓이고 고른 것만
`assets/`로 옮긴다.

| 용도 | 모델 (WanGP `model_type`) | 라이선스 |
|:--|:--|:--|
| 컨셉 이미지, 3D 변환용 원본 이미지 | Z-Image Turbo (`z_image`) | Apache 2.0 |
| 이미지 → 3D 모델 | TRELLIS.2 Shape (`trellis2_shape`) + TRELLIS.2 Texture (`temporal_upsampling: trellis2_texture`) | MIT. 함께 받는 이미지 인코더 DINOv3는 DINOv3 License (전 세계 무료, 군사·무기·제재 대상 용도만 금지; 생성 결과물과 무관하고 가중치는 재배포하지 않음) |
| 이미지 → 형상만 | TripoSG (`triposg`) | MIT |
| 글 → 로우폴리 소품 | Qwen3.5 GLB 3D Coder 4B (`qwen35_glb_coder`) | Apache 2.0 (2차 출처) |
| 효과음 | Stable Audio 3 Small SFX (`stable_audio3_small_sfx`) | Stability AI Community License (연매출 100만 달러 미만 상업 이용 무료) |
| 배경음, 앰비언스 | Stable Audio 3 Small Music (`stable_audio3_small`), ACE-Step 1.5 (`ace_step_v1_5`) | Community License / MIT |
| 한국어 안내 음성 | Qwen3-TTS VoiceDesign (`qwen3_tts_voicedesign`, `model_mode: korean`) | Apache 2.0 |
| 목소리 복제 (사장님 통화 보충) | Qwen3-TTS Base (`qwen3_tts_base`, `audio_prompt_type: A`) | Apache 2.0 |

## 쓰지 않는 것

| 대상 | 이유 |
|:--|:--|
| Hunyuan3D 2.1 (Shape, Paint) | 라이선스 적용 지역에서 EU, 영국, 한국이 제외됨 |
| SUPRA-Tex 텍스처 | WanGP 문서: 재질 단계가 비상업 전용 |
| Pixal3D | 자체 라이선스, 상업·프로덕션 사용 조건이 불분명 |
| Fish Audio Drama 3 | 상업 사용은 매출 기준과 표기 조건이 붙음 (Qwen3-TTS로 대체) |
| Edge TTS | 공식 API가 아닌 온라인 서비스, 배포 조건 불명확 |
| Sonniss GDC 번들 | 원본 파일 재배포 금지 → 공개 저장소에 넣을 수 없음 |

## 무료 에셋 (CC0·OFL)

- 3D: [Kenney Mini Market](https://kenney.nl/assets/mini-market), [Kenney Food Kit](https://www.kenney.nl/assets/food-kit), [Kenney Furniture Kit](https://kenney.nl/assets/furniture-kit), [Quaternius Sci-Fi Essentials Kit](https://quaternius.com/packs/scifiessentialskit.html), [Quaternius Animated LowPoly Robot](https://opengameart.org/content/animated-lowpoly-robot)
- 텍스처: [ambientCG](https://ambientcg.com), [Poly Haven](https://polyhaven.com)
- 효과음: [Freesound](https://freesound.org) (CC0 필터 필수), Kenney 오디오 팩
- 폰트: [Galmuri](https://github.com/quiple/galmuri), [D2Coding](https://github.com/naver/d2codingfont), [Pretendard](https://github.com/orioncactus/pretendard)

## 이 컴퓨터에서의 GPU 사용

`run_batch.py --gpus`에 nvidia-smi 번호(PCI 순서)를 준다. GPU마다 WanGP 작업자가 하나씩 뜬다.

- 기본 `--gpus 1`: RTX 3080 10GB만 쓴다. 화면과 게임을 맡은 5060 Ti를 비워 둔다.
- 대량 작업 `--gpus 1,0`: 두 GPU를 동시에 쓴다.
  - 3D 같은 무거운 작업(`"vram": "high"` 또는 3D 모델)은 VRAM이 큰 RTX 5060 Ti 16GB로 간다.
  - 음성, 효과음, 이미지는 3080으로 간다. 가벼운 작업이 없을 때만 3080도 무거운 작업을 맡는다.
  - 이미지가 있어야 하는 3D 작업은 그 이미지가 끝날 때까지 기다린다.
- 주의: 5060 Ti로 생성하는 동안에는 게임이나 화면이 끊길 수 있다. WanGP 작업자 하나가 RAM을 약
  12GB 쓰므로, 무거운 작업 두 개는 여유 RAM이 20GB 이상일 때만 동시에 돈다.
- 측정: TRELLIS.2 3D 변환 1개가 3080에서 약 6분 (첫 실행, 모델 다운로드 포함).

## 음성 효과

`tools/assetgen/voice_fx.py`가 TTS 음성을 밤 시간대별 안내 방송으로 바꾼다 (ffmpeg 필요).
`natural`(근무 시작 1회), `mech1`(밤 12시~3시, 기계음), `mech2`(3시 이후, 고장 난 기계음),
`phone`(사장님 통화).

### 사장님 통화 녹음

`005-call`의 통화 녹음은 TTS가 다섯째 문단의 두 문장("셔터 내리고 … 올려도 돼요.")을 빠뜨렸고, 뒤로 갈수록
소리가 작아졌다(처음보다 약 24 dB). `tools/assetgen/owner_call.py`가 다음 순서로 고친다.

1. `batches/006-call-fix.json`: 같은 녹음의 앞 문장(42.45~51.95초)을 참조 음성으로 Qwen3-TTS Base가
   빠진 두 문장을 다시 읽는다. 시드 3개 중 6002가 원래 목소리의 음높이 범위(약 106~148 Hz)에 들었다.
   참조 음성은 `ffmpeg -i <005 원본 wav> -ss 42.45 -to 51.95 -af "afade=t=in:d=0.03,afade=t=out:st=9.4:d=0.1"
   .assetgen/ref/owner-call-ref.wav`로 자른다.
2. Base 모델은 참조 문장을 먼저 읽고 이어서 새 문장을 읽으므로, 새 문장만 잘라 원본의
   "바로 셔터 내려요." 뒤 쉼(52.45초)에 끼워 넣는다. 그 앞에는 원본의 쉼 소리를 0.35초 붙인다.
3. 자막 줄마다 말소리 크기를 맞추고(±12 dB, 쉼에서만 바꿈) `voice_fx.py`의 `phone`을 입힌다.
4. 자막 시작 시각을 잰다. 로컬 Whisper small(MIT)로 각 줄의 첫 단어를 찾고, ffmpeg silencedetect로
   쉼이 끝나는 시점을 잡아 0.2초 앞에 자막을 띄운다. Whisper는 단어 시작에 앞 쉼을 붙이는 일이 많아서
   시작 시각만으로는 쓰지 않는다. 결과는 `assets/shared/call.ts`의 `CALL_LINES`에 옮긴다.

## 3D 모델 다듬기

- `tools/assetgen/optimize_glb.py`: 프로젝트에 설치된 [gltf-transform](https://gltf-transform.dev)(MIT,
  개발 의존성)으로 텍스처를 1024로 줄이고 색상 텍스처를 JPEG로 바꾼다. 로봇 1개 8~11MB → 2~3MB.
  압축 확장(Draco, meshopt, KTX2)은 엔진 지원을 확인하기 전까지 쓰지 않는다.
- 가는 철망처럼 얇은 구조는 TRELLIS.2 기본 해상도(1024)에서 뾰족한 잡티가 생긴다. `model_mode: 3`
  (1536)과 넉넉한 면 수로 다시 만든다.
- 글자나 무늬가 중요한 물체(상품 라벨)는 TRELLIS.2 Texture가 재현하지 못한다. Kenney 에셋이나
  코드로 만든 텍스처를 쓴다.

## 출처

- [Hunyuan3D 2.1 README](https://www.huggingface.co/tencent/Hunyuan3D-2.1/blob/main/README.md), [Hunyuan3D 2.0 LICENSE](https://huggingface.co/tencent/Hunyuan3D-2/blob/main/LICENSE)
- [TRELLIS.2-4B 모델 카드](https://huggingface.co/microsoft/TRELLIS.2-4B/blob/main/README.md)
- [TripoSG GitHub](https://github.com/VAST-AI-Research/TripoSG)
- [Qwen3.5-4B 3D Coder 소개](https://aiweekly.co/alerts/ccore-open-sources-qwen35-4b-3d-coder-for-threejs-scenes)
- [Z-Image-Turbo 모델 카드](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo/blame/main/README.md)
- [Stable Audio 3 발표](https://stability.ai/news-updates/meet-stable-audio-3-the-model-family-built-for-artistic-experimentation-with-open-weight-models), [Stable Audio 3 Medium 모델 카드](https://huggingface.co/stabilityai/stable-audio-3-medium)
- [Qwen3-TTS GitHub](https://github.com/QwenLM/Qwen3-TTS)
- [ACE-Step 1.5 GitHub](https://github.com/ACE-Step/ACE-Step-1.5)
- [Fish Audio Drama 3 (MarkTechPost)](https://www.marktechpost.com/2026/10/14/fish-audio-drama-3-open-weight-tts-model/)
- [Pixal3D 모델 카드](https://huggingface.co/TencentARC/Pixal3D)
- [Sonniss 라이선스 요약](https://licenseorg.com/guide/music-audio/sonniss)
