# Engine plan (1일차)

Engine 0.8.0-dev.1.ace3ac0f3602. 필요한 기능마다 엔진 기능과 진입점을 정한다. 직접 짜는 부분은
"게임 규칙"이거나 확인된 공백(gap)일 때만이다. 설계는 [DESIGN.md](DESIGN.md) 참고.

| 필요한 기능 | 엔진 기능 (skill / API) | 진입점 | 한계·메모 |
|:--|:--|:--|:--|
| 루트 조립 | Cordis 플러그인, `forge.json#roots` (`forgeax-engine-app`) | `roots.engine`: 게임 루트 플러그인이 `mountPluginAsset`으로 기능 플러그인을 붙임 (game-3d `game.pack.ts`, `world.pack.ts` 패턴) | `roots.frontend`를 추가해 UI를 붙인다 |
| 관리실 고정 시점, 좌우 둘러보기 | `Camera` + `Transform`, `InputSnapshot.mouse.position` | `Update` 시스템에서 `setTransformLookAt` | 커서로 버튼을 누르는 게임이라 시작 시 `gameHost.setPointerLockAllowed(false)` |
| CCTV 6대 전환 | 카메라 엔티티 여러 개 + `setActiveCamera(world, entity)` (`@forgeax/engine/render`) | 모니터를 올리면 선택한 CCTV 카메라, 내리면 관리실 카메라 | 꺼진 카메라는 렌더하지 않음 |
| CCTV 화질 (노이즈, 비네팅, 색수차) | `LensEffects` 컴포넌트 (opt-in) | CCTV 카메라 엔티티에 `grainIntensity`, `vignetteIntensity`, `chromaticAberration` | 전환 순간의 지직거림은 UI 오버레이로 처리 |
| 어두운 분위기 | `Camera` 노출(manual) / `tonemap: TONEMAP_ACES_FILMIC` / bloom, `Fog` | 씬 팩의 카메라·안개 엔티티 | 엔진 안개는 해석적이라 색을 어둡게 잡는다 |
| 매장·관리실 벽, 바닥, 문 | `@forgeax/engine/geometry` (`createBoxGeometry`) | `geometry.pack.ts`: 재질마다 단위 상자 하나, 씬에서 `Transform`으로 늘림 (`layout.ts`) | |
| 매장 소품 (진열대, 상품, 음료 냉장고, 계산대, 타일, 창고 짐) | 도형 팩토리 `createBoxGeometry`, `createCylinderGeometry`, `createRevolutionGeometry` + `createMeshBuilder`의 정점 색(`color`, Standard와 Unlit 모두 기본색에 곱함) | `shared/props.ts`가 재질별로 한 메시에 합치고(`shared/prop-kit.ts`) `geometry.pack.ts`가 출력, 씬에 소품 엔티티 7개 | `Instances`는 인스턴스별 색이 없어(엔진 경계) 색이 다른 상품 수백 개는 합친다. 배치는 `rng.create(seed).fork(label)`로 정해 빌드 캐시가 유지된다. 정점 수는 테스트가 상한을 검사 |
| 간판, 포스터, 스티커 (한글) | 이미지 임포터(PNG) + `baseColorTexture` (Standard는 종이, Unlit은 광고판) | `tools/assetgen/sign_atlas.py`가 `assets/textures/signs.png`와 `shared/sign-atlas.ts`(UV 영역)를 만든다 | 텍스처 압축 `auto`(ETC1S)는 작은 글씨를 뭉개지만 CCTV 거리에서는 보이지 않는다 |
| 재질 | `Materials.standard` / `Materials.unlit` (`forgeax-engine-material`) | `materials.pack.ts` | 툰·퐁 재질 없음, roughness/metallic으로 표현 |
| 형광등, 문 앞 조명, 냉장고 불빛, 비상등 | `PointLight`, `SpotLight`, 발광 재질 | 씬 팩 엔티티, 깜빡임은 `world.set(..., PointLight, { intensity })` | 방향광은 월드에 하나만, 실내라 쓰지 않음 |
| 시계, 전력, 셔터, 조명 상태 | ECS 리소스 (`defineResource`) + `Update` 시스템, `Time` | 게임 규칙 플러그인 | 게임 규칙 (직접 작성) |
| 로봇 이동과 "CCTV에 비치면 정지" 규칙 | ECS 컴포넌트 + 타이머 시스템, 방마다 정해 둔 위치로 이동 | 로봇 플러그인 | 게임 규칙. 방 연결이 단순해 내비게이션 패키지는 쓰지 않음 |
| 게임 단계 (타이틀, 플레이, 게임 오버, 클리어) | `defineState`, `setNextState`, `addOnEnter` (`forgeax-engine-state`) | 상태 플러그인 | |
| 키보드 단축키 | `InputSnapshot.keyboard.justPressed` | `Update` 시스템 | |
| HUD, 버튼, 카메라 지도, 사장님 전화와 자막 | UiAsset (`*.ui.html` + css) + `mountUi`, `gameHost.port` 메시지 (`forgeax-engine-app`) | frontend 루트 플러그인 (game-3d `ui.pack.ts`, `player-hud.ts` 패턴) | 엔진→UI 상태, UI→엔진 명령을 채널로 구분 |
| 효과음, 앰비언스, 안내 음성 | `AudioSource`, `AudioListener`, `audioPlugin` (`forgeax-engine-audio`) | 로봇 바퀴 소리는 `spatialBlend: 1`로 위치 음향 | 브라우저는 클릭 전에 소리를 내지 않음 → 시작 화면 클릭 |
| 통화 음성과 자막 맞추기 | `Time.unscaledDelta`, 오디오 `play({ paused: true })` + `setPaused` (`forgeax-engine-audio`) | 통화 시계는 `night.pack.ts`, 음성은 `sound.pack.ts`가 벨이 울릴 때 일시정지 상태로 준비했다가 받는 순간 재생 | 게임 시계 `Time.delta`는 프레임마다 최대 0.1초(`maxDeltaSeconds`)라 화면이 끊기면 음성보다 늦어진다. 처음 재생하는 클립은 디코딩이 끝나야 소리가 난다 |
| 로딩 화면, 엔진 안내 문구 | `devkitAppOptions.startupUi`, `loadingLabels` (`@forgeax/engine/devkit/plugin-build`) | `forge.json#roots.build` → `assets/build.pack.ts`, 화면은 `assets/ui/startup-screen.ts` | 엔진 모듈보다 먼저 뜨므로 인라인 HTML, CSS, 스크립트만 쓴다. 기본 화면의 엔진 표시 대신 게임 제목을 보여 준다 |
| 로봇 3D 모델 | glTF 임포트 (`forgeax-engine-assets`) | `assets/`에 GLB와 sidecar, GUID로 로드 | TRELLIS.2 결과는 면 수와 텍스처를 줄여서 넣는다 |
| 점프스케어 | 로봇 엔티티를 관리실 카메라 앞으로 옮기고 카메라 흔들기 + 효과음 | 게임 오버 상태 진입 시 | |
| 정전과 6시 연출 (조명이 하나씩 꺼지고 켜짐, 모니터 깜빡임, 문간 로봇의 얼굴 불빛) | `PointLight` 세기와 `Visibility`(켜진 형광등과 꺼진 형광등을 겹쳐 두고 하나만 보임)를 `world.set`으로 바꿈 | `stage.pack.ts`: 밤 규칙의 사건(`power-out`, `lurk`, `jumpscare`, `cleared`)을 받아 시간표대로 재생하는 연출 전용 플러그인. 규칙은 `night.pack.ts`에 그대로 | 연출 시간표는 게임 시간(`Time.delta`)으로 흐른다 |
| 6시 화면, 근무 보고 | UiAsset CSS 애니메이션 + 밤 상태의 `stats` | `ui/hud.ui.css`의 `.dawn`, 끝 카드 지연 표시, `hud-controller.ts`의 보고 표 | |
| 플레이 검증 | `forgeax project play` + `scripts/playthrough.mjs` (`api/play.md`) | 시간 진행, 상태 읽기, 스크린샷 | |
| 배포 | `forgeax project build --out-dir release --base ./` | GitHub Pages에 `release/` 게시 | Pages는 COOP/COEP 헤더가 없어 공유 메모리 실행 모드는 꺼지고, 엔진이 다른 실행 모드로 대체. 올리기 전에 `project play --release --dist release --headers none`으로 헤더 없는 경우를 확인 |

## 확인된 문제

- Windows에서 SDK 시드 빌드 캐시 때문에 새 프로젝트가 실행되지 않는 문제 → [feedback.md](feedback.md) (우회 적용됨)
