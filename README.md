# 무인 매장 야간 관리

한국어 | [English](README.en.md)

[![정전으로 불이 꺼진 밤, 관리실 문간에 얼굴 화면만 빛나는 안내 로봇이 서 있다](docs/screenshots/power-cut.jpg)](https://oks706.github.io/unmanned-store/)

24시간 무인 편의점 뒤편 관리실에서 야간 관리자로 일하는 짧은 공포 게임입니다. 밤이 되면 매장 안내
로봇들이 이상하게 움직이기 시작합니다. CCTV로 지켜보고, 셔터와 문 앞 조명으로 버티며 아침 6시까지
살아남으세요. 1일차(실제 약 7분)만 있는 데모입니다.

**지금 플레이하기: <https://oks706.github.io/unmanned-store/>** (PC의 Chrome, Edge 권장)

## 스크린샷

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/phone-call.jpg" width="100%" alt="관리실 책상 앞, 사장님과의 통화 자막이 뜬 화면"></td>
    <td width="50%"><img src="docs/screenshots/cctv-counter.jpg" width="100%" alt="CCTV 2번 카메라로 본 계산대와 진열대"></td>
  </tr>
  <tr>
    <td align="center">자정, 사장님의 전화로 근무가 시작됩니다</td>
    <td align="center">CCTV 6대로 매장을 지켜봅니다</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/cctv-cooler.jpg" width="100%" alt="CCTV 3번 카메라로 본 음료 냉장고와 과자 진열대"></td>
    <td width="50%"><img src="docs/screenshots/door-light.jpg" width="100%" alt="오른쪽 문 앞 조명에 비친 도우미 로봇"></td>
  </tr>
  <tr>
    <td align="center">아무도 없는 한밤의 매장</td>
    <td align="center">문 앞에 온 무언가는 조명을 켜야 보입니다</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/power-out.jpg" width="100%" alt="전력이 바닥나 '전력 차단'이 뜬 어두운 관리실"></td>
    <td width="50%"><img src="docs/screenshots/shift-report.jpg" width="100%" alt="오전 6시 근무 종료와 근무 보고 화면"></td>
  </tr>
  <tr>
    <td align="center">전력이 바닥나면 불이 꺼집니다</td>
    <td align="center">오전 6시까지 버티면 근무 보고가 나옵니다</td>
  </tr>
</table>

## 조작

| 키 | 동작 |
|:--|:--|
| `Enter` | 근무 시작 / 다시 하기 |
| 마우스를 화면 좌우 끝으로 | 왼쪽·오른쪽 문 보기 |
| `Space` | CCTV 모니터 올리기·내리기 |
| `1`~`6` | CCTV 카메라 전환 (모니터를 올린 뒤) |
| `Q` / `E` | 왼쪽 / 오른쪽 셔터 (모니터를 내린 상태에서) |
| `A` / `D` | 왼쪽 / 오른쪽 문 앞 조명 (CCTV를 보면서도 가능) |
| `C` | 전화 받기 / 끊기 |

- 근무를 시작하면 사장님에게서 전화가 옵니다. 전화를 받으면 규칙을 설명해 줍니다.
- CCTV에 비친 로봇은 움직이지 않습니다. 대신 모니터, 셔터, 조명은 모두 전력을 씁니다.
- 문 앞에 무언가 오면 "딩동" 소리가 납니다. 로봇은 돌아갈 때 인사를 합니다.
- WebGPU를 지원하는 브라우저(최신 Chrome, Edge)에서 가장 잘 동작합니다. 소리를 켜고 플레이하세요.

## 업데이트

- **0.2.2** (2026-12-02): Firefox에서 게임이 시작되지 않던 문제를 고쳤습니다.
- **0.2.1** (2026-12-02): 근무 실패 화면의 문장을 고쳤습니다("안내봇이(가)" → "안내봇이").
- **0.2.0** (2026-12-02)
  - 매장을 소품으로 채웠습니다. 진열대와 상품, 음료 냉장고, 계산대와 담배 진열장, ATM, 아이스크림
    냉동고, 바닥과 천장 타일, 창고 짐이 들어갔고, 매장 곳곳에 한글 간판과 포스터를 붙였습니다.
  - 정전 연출: 조명이 하나씩 꺼지고, 어둠 속 문간에 무언가가 나타납니다.
  - 오전 6시 엔딩: 불이 켜지고 영업 시작 안내 방송이 나온 뒤 근무 보고(남은 전력, 돌려보낸 로봇
    수, 셔터를 내린 횟수, CCTV를 본 시간)가 뜹니다.
- **0.1.0** (2026-12-02): 1일차 공개.

## 사용한 오픈소스

이 게임은 오픈소스 웹 게임 엔진 **[ForgeAX Engine](https://github.com/ForgeAX/forgeax-engine)**
(Apache License 2.0)으로 만들었습니다. 3D 렌더링(WebGPU, WebGL2 대체 경로), ECS 게임 로직, 오디오,
UI, 웹 빌드를 모두 이 엔진으로 구현했습니다. 사용한 버전은 `@forgeax/engine` 0.8.0-dev.1입니다.

로봇 3D 모델, 음성, 효과음은 로컬 PC에서 오픈 모델(WanGP로 실행한 Z-Image, TRELLIS.2, Qwen3-TTS,
Stable Audio 3)로 생성했습니다. 진열대와 상품 같은 매장 소품은 코드로 만들었고, 간판과 포스터의
글자는 Noto Sans KR(SIL Open Font License)로 그렸습니다. 출처와 라이선스는 [CREDITS.md](CREDITS.md)에
있습니다.

## 라이선스

이 게임의 코드와 에셋은 **All rights reserved**입니다. 공개된 페이지에서 플레이하는 것은 자유지만,
저작권자의 허락 없이 복사, 수정, 재배포하거나 다른 프로젝트에 쓸 수 없습니다. 자세한 내용은
[LICENSE](LICENSE)에 있습니다. ForgeAX Engine 등 제3자 구성 요소는 각자의 라이선스를 따릅니다
([THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)).

## 개발

Node.js 22.13 이상과 pnpm이 필요합니다.

```bash
pnpm install
pnpm exec forgeax dev start          # 개발 서버와 게임 창
pnpm test                            # 규칙, 경로, CCTV 시야, 통화 자막 단위 테스트
pnpm exec forgeax project play scripts/playthrough.mjs --json   # 브라우저 플레이 테스트
pnpm exec forgeax project play scripts/cctv-tour.mjs --json     # 관리실과 CCTV 6대 화면 스크린샷
pnpm exec forgeax project build --out-dir release --base ./      # 정적 웹 빌드
```

| 경로 | 내용 |
|:--|:--|
| `assets/shared/` | 매장 평면도, 소품(진열대, 상품, 음료 냉장고 등을 코드로 생성), 로봇 경로와 상태 변화, CCTV 시야, 밤 규칙, 사장님 통화 대본과 자막 |
| `assets/*.pack.ts` | 재질, 도형, 씬, 관리실(시점·CCTV), 밤 규칙, 소리, 빌드 설정(로딩 화면) |
| `assets/ui/` | HUD, 전화, CCTV 화면, 로딩 화면 |
| `assets/models/`, `assets/audio/` | 생성한 로봇 3D 모델, 음성, 효과음 |
| `assets/textures/` | 간판과 포스터 텍스처 (`tools/assetgen/sign_atlas.py`로 생성) |
| `tools/assetgen/` | 로컬 생성 모델(WanGP)로 에셋을 만든 프롬프트와 스크립트, 간판 텍스처 생성기 |
| `docs/` | 설계, 엔진 사용 계획, 사용한 모델과 라이선스, README 스크린샷(`docs/screenshots/`) |

에셋 출처와 라이선스는 [CREDITS.md](CREDITS.md)에 있습니다.
