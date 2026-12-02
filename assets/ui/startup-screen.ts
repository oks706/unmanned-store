import type { DevKitAppOptions, StartupUiOptions } from '@forgeax/engine/devkit/plugin-build';

/**
 * Korean text for the Host's own messages (failure titles, diagnostics, no-script notice), which
 * otherwise default to English and name the engine. Labels left out keep the English defaults.
 */
export const STARTUP_LABELS: NonNullable<DevKitAppOptions['loadingLabels']> = {
  lang: 'ko',
  loading: '불러오는 중',
  elapsed: '{seconds}초',
  slow: '연결이 느립니다',
  reload: '다시 불러오기',
  host: {
    startupFailed: '게임을 시작하지 못했습니다.',
    runtimeFailed: '실행 중 문제가 생겨 게임이 멈췄습니다.',
    startupFailureTitle: '게임을 시작하지 못했습니다.',
    runtimeFailureTitle: '게임이 멈췄습니다.',
    diagnostics: '진단 정보',
    copyDiagnostics: '진단 정보 복사',
    diagnosticsCopied: '진단 정보를 복사했습니다.',
    diagnosticsCopyFailed: '진단 정보를 복사하지 못했습니다.',
    javascriptRequired: '이 게임을 하려면 JavaScript가 필요합니다. JavaScript를 켜고 새로고침해 주세요.',
    rendererDiagnosis: '렌더러 진단: 이 게임은 브라우저 WebGPU와 WebGL2 대체 경로를 지원합니다. '
      + '이 오류만으로 WebGPU를 지원하지 않는다고 볼 수는 없으니, 위의 오류 코드와 원인을 확인해 주세요.',
    cacheRefreshing: '저장된 시작 파일을 새로 받아 한 번 더 시도하는 중…',
    cacheRetried: '시작 파일 캐시를 자동으로 한 번 복구해 보았습니다.',
    firstFailure: '첫 번째 오류:',
    cacheRecoveryFailed: '시작 파일 캐시를 복구하지 못했습니다:',
  },
};

/**
 * Firefox has no AudioParam fields on AudioListener (positionX … upZ), only setPosition() and
 * setOrientation(). The Engine's Web Audio host writes `listener.positionX.value` without checking,
 * which throws there and stops the game at startup (docs/feedback.md). This gives such browsers
 * value-only fields that write through to the old methods; browsers with the real fields are left
 * alone. It runs at the top of the loading screen script, the first project code on the page, so it
 * is in place before any Engine module loads.
 */
export const AUDIO_LISTENER_SHIM = `if (typeof AudioListener === 'function' && !('positionX' in AudioListener.prototype)) {
  const poses = new WeakMap();
  ['positionX', 'positionY', 'positionZ', 'forwardX', 'forwardY', 'forwardZ', 'upX', 'upY', 'upZ'].forEach((name, index) => {
    Object.defineProperty(AudioListener.prototype, name, {
      configurable: true,
      get() {
        const listener = this;
        if (!poses.has(listener)) poses.set(listener, [0, 0, 0, 0, 0, -1, 0, 1, 0]);
        const pose = poses.get(listener);
        return {
          get value() { return pose[index]; },
          set value(next) {
            // The Engine writes the whole pose every frame; a listener that did not move needs no call.
            if (pose[index] === next) return;
            pose[index] = next;
            if (index < 3) listener.setPosition(pose[0], pose[1], pose[2]);
            else listener.setOrientation(pose[3], pose[4], pose[5], pose[6], pose[7], pose[8]);
          },
        };
      },
    });
  });
}
`;

/**
 * Project-owned loading and failure screens. They are inlined into the page and shown before Engine
 * modules or Pack assets load, so they use only inline markup, CSS and script (no Engine branding).
 */
export const STARTUP_UI: StartupUiOptions = {
  loading: {
    html: `<main class="store-boot">
  <p class="store-rec">● REC</p>
  <h1>무인 매장 야간 관리</h1>
  <p class="store-status">관리실 CCTV 연결 중…</p>
  <div class="store-bar"><i></i></div>
  <p class="store-tip">소리를 켜고 플레이하세요</p>
</main>`,
    css: `#forgeax-loading { background: #040706; color: #d9eadc; font: 500 15px "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif; }
#forgeax-loading .store-boot { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 14px;
  background: repeating-linear-gradient(to bottom, rgb(255 255 255 / 3%) 0 1px, transparent 1px 4px); }
#forgeax-loading h1 { margin: 0; font-size: 34px; letter-spacing: 0.06em; color: #eef6ef; }
#forgeax-loading .store-rec { position: absolute; top: 18px; left: 22px; margin: 0; color: #ff4a4a; letter-spacing: 0.1em;
  animation: store-blink 1.2s steps(2) infinite; }
#forgeax-loading .store-status { margin: 0; color: #9fc0a8; font-variant-numeric: tabular-nums; }
#forgeax-loading .store-bar { width: 260px; height: 3px; background: rgb(255 255 255 / 12%); }
#forgeax-loading .store-bar i { display: block; width: 0; height: 100%; background: #9ef0b4; transition: width 200ms linear; }
#forgeax-loading .store-tip { margin: 18px 0 0; color: rgb(217 234 220 / 45%); font-size: 12px; }
@keyframes store-blink { 50% { opacity: 0.2; } }`,
    script: AUDIO_LISTENER_SHIM + `const status = screen.root.querySelector('.store-status');
const bar = screen.root.querySelector('.store-bar i');
screen.subscribe((state) => {
  const percent = Math.max(0, Math.min(100, Math.round(state.progress.percent)));
  bar.style.width = percent + '%';
  status.textContent = (state.slow ? '연결이 느립니다… ' : '관리실 CCTV 연결 중… ') + percent + '%';
});`,
  },
  failure: {
    html: `<main class="store-fail">
  <h1>CCTV 연결이 끊겼습니다</h1>
  <p>게임을 불러오는 중 문제가 생겼습니다.</p>
  <pre class="store-detail"></pre>
  <div class="store-actions">
    <button type="button" class="store-retry">다시 시도</button>
    <button type="button" class="store-copy">진단 정보 복사</button>
  </div>
</main>`,
    css: `#forgeax-fatal { background: #0b0606; color: #f2dede; font: 500 15px "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif; }
#forgeax-fatal .store-fail { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 12px; padding: 24px; }
#forgeax-fatal h1 { margin: 0; color: #ff6a5c; font-size: 28px; }
#forgeax-fatal p { margin: 0; color: #d9b4b4; }
#forgeax-fatal .store-detail { max-width: min(720px, 90vw); max-height: 30vh; overflow: auto; margin: 0; padding: 10px; color: #c9a9a9;
  font-size: 12px; white-space: pre-wrap; background: rgb(255 255 255 / 5%); }
#forgeax-fatal .store-actions { display: flex; gap: 10px; }
#forgeax-fatal button { padding: 9px 18px; color: inherit; font: inherit; background: rgb(60 20 20 / 90%);
  border: 1px solid rgb(255 120 110 / 50%); border-radius: 8px; cursor: pointer; }`,
    script: `const detail = screen.root.querySelector('.store-detail');
const copy = screen.root.querySelector('.store-copy');
const retry = screen.root.querySelector('.store-retry');
screen.subscribe((state) => {
  detail.textContent = state.message + (state.diagnostics ? '\\n' + state.diagnostics : '');
  copy.textContent = state.copyStatus === 'copied' ? '복사했습니다' : state.copyStatus === 'failed' ? '복사하지 못했습니다' : '진단 정보 복사';
});
const onCopy = () => { void screen.copyDiagnostics(); };
retry.addEventListener('click', screen.reload);
copy.addEventListener('click', onCopy);
return () => {
  retry.removeEventListener('click', screen.reload);
  copy.removeEventListener('click', onCopy);
};`,
  },
};
