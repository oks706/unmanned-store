import type { GameHost } from '@forgeax/engine/app';
import { mountUi, type UiAsset, type UiInstance } from '@forgeax/engine/ui';
import { CCTV_CAMERAS } from '../shared/layout.ts';
import {
  DESK_COMMAND_CHANNEL,
  DESK_STATE_CHANNEL,
  NIGHT_COMMAND_CHANNEL,
  NIGHT_STATE_CHANNEL,
  type DeskCommand,
  type DeskState,
  type NightCommand,
  type NightState,
} from '../shared/protocol.ts';
import { ROBOTS, type DoorSide } from '../shared/robots.ts';
import { CALL_LINES, callLineAt } from '../shared/call.ts';
import { cctvStamp, clockLabel } from '../shared/rules.ts';
import type { ShiftStats } from '../shared/protocol.ts';

/** Floor plan bounds (world X and Z) drawn into the camera map. */
const PLAN = { x0: -6, x1: 8, z0: -12, z1: 6 } as const;
const ROOMS = [
  { label: '매장', x: [-6, 6], z: [-12, 0] },
  { label: '복도', x: [-6, -2], z: [0, 6] },
  { label: '관리실', x: [-2, 2], z: [0, 6], office: true },
  { label: '창고', x: [2, 8], z: [0, 6] },
] as const;
const PHASES = ['intro', 'playing', 'power-out', 'jumpscare', 'gameover', 'cleared'] as const;

/** The shift report on the end card. */
function statRows(stats: ShiftStats, power?: number): [string, string][] {
  const minutes = Math.floor(stats.cctvSeconds / 60);
  const seconds = stats.cctvSeconds % 60;
  return [
    ...(power === undefined ? [] : [['남은 전력', `${Math.ceil(power)}%`] as [string, string]]),
    ['돌려보낸 로봇', `${stats.retreats}번`],
    ['셔터를 내린 횟수', `${stats.shutterCloses}번`],
    ['CCTV를 본 시간', minutes > 0 ? `${minutes}분 ${seconds}초` : `${seconds}초`],
  ];
}

const percentX = (x: number) => ((x - PLAN.x0) / (PLAN.x1 - PLAN.x0)) * 100;
const percentZ = (z: number) => ((z - PLAN.z0) / (PLAN.z1 - PLAN.z0)) * 100;

/** Mounts the HUD: desk and night state arrive from the engine over the port; buttons send commands back. */
export async function createHud(
  asset: UiAsset,
  host: Pick<GameHost, 'uiRoot' | 'port' | 'presentationPort'>,
): Promise<UiInstance> {
  const root = host.uiRoot;
  if (!root) throw new Error('store HUD requires GameHost.uiRoot in the presentation realm');
  const mounted = mountUi(asset, { root, layer: 50 });
  if (!mounted.ok) throw mounted.error;
  const ui = mounted.value;
  const shadow = ui.host.shadowRoot;
  const port = host.presentationPort ?? host.port;
  const releases: (() => void)[] = [() => ui.dispose()];
  const part = (name: string) => shadow?.querySelector<HTMLElement>(`[data-ui-part="${name}"]`) ?? null;
  const sendDesk = (command: DeskCommand) => port?.postMessage({ channel: DESK_COMMAND_CHANNEL, command });
  const sendNight = (command: NightCommand) => port?.postMessage({ channel: NIGHT_COMMAND_CHANNEL, command });
  const listen = (element: HTMLElement | null, handler: () => void) => {
    if (!element) return;
    element.addEventListener('click', handler);
    releases.push(() => element.removeEventListener('click', handler));
  };

  listen(part('start'), () => sendNight({ kind: 'start' }));
  listen(part('phone-button'), () => sendNight({ kind: 'call' }));
  listen(part('restart'), () => sendNight({ kind: 'restart' }));
  listen(part('open-cctv'), () => sendDesk({ kind: 'toggle-monitor' }));
  listen(part('close-cctv'), () => sendDesk({ kind: 'toggle-monitor' }));
  for (const side of ['left', 'right'] as const satisfies readonly DoorSide[]) {
    listen(part(`shutter-${side}`), () => sendNight({ kind: 'toggle-shutter', side }));
    listen(part(`light-${side}`), () => sendNight({ kind: 'toggle-light', side }));
    listen(part(`cctv-light-${side}`), () => sendNight({ kind: 'toggle-light', side }));
  }

  // Floor plan with one button per CCTV camera at its position.
  const map = part('map');
  const cameraButtons: HTMLButtonElement[] = [];
  if (map) {
    for (const room of ROOMS) {
      const element = document.createElement('div');
      element.className = 'office' in room ? 'room office' : 'room';
      element.textContent = room.label;
      element.style.left = `${percentX(room.x[0])}%`;
      element.style.top = `${percentZ(room.z[0])}%`;
      element.style.width = `${percentX(room.x[1]) - percentX(room.x[0])}%`;
      element.style.height = `${percentZ(room.z[1]) - percentZ(room.z[0])}%`;
      map.append(element);
    }
    CCTV_CAMERAS.forEach((camera, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'cam';
      button.textContent = `CAM ${index + 1}`;
      button.title = camera.label;
      button.style.left = `${percentX(camera.eye[0])}%`;
      button.style.top = `${percentZ(camera.eye[2])}%`;
      map.append(button);
      cameraButtons.push(button);
      listen(button, () => sendDesk({ kind: 'select-camera', index }));
    });
  }

  let desk: DeskState = { monitorUp: false, cameraIndex: 0 };
  let night: NightState | undefined;
  let lastCamera = -1;
  let callClock = { talking: false, elapsed: 0, at: 0 };
  let shownLine = -1;
  /** Shows the line being spoken now, counting on locally between engine updates. */
  const renderSubtitle = () => {
    if (!callClock.talking) {
      shownLine = -1;
      return;
    }
    const index = callLineAt(callClock.elapsed + (performance.now() - callClock.at) / 1000);
    if (index === shownLine) return;
    shownLine = index;
    const line = CALL_LINES[index]!;
    const subtitle = part('subtitle');
    if (subtitle) subtitle.textContent = line.text;
    const hint = part('subtitle-hint');
    if (hint) hint.textContent = line.hint ?? '';
  };
  const subtitleTicker = setInterval(renderSubtitle, 100);
  releases.push(() => clearInterval(subtitleTicker));
  let switchTimer: ReturnType<typeof setTimeout> | undefined;

  const renderDesk = () => {
    ui.host.classList.toggle('monitor-up', desk.monitorUp);
    cameraButtons.forEach((button, index) => button.classList.toggle('active', index === desk.cameraIndex));
    const camera = CCTV_CAMERAS[desk.cameraIndex];
    const label = part('cam-label');
    if (label && camera) label.textContent = `CAM ${desk.cameraIndex + 1} · ${camera.label}`;
    if (desk.monitorUp && desk.cameraIndex !== lastCamera) {
      // Restart the static flash on every camera change.
      ui.host.classList.remove('switching');
      void ui.host.offsetWidth;
      ui.host.classList.add('switching');
      clearTimeout(switchTimer);
      switchTimer = setTimeout(() => ui.host.classList.remove('switching'), 300);
    }
    lastCamera = desk.monitorUp ? desk.cameraIndex : -1;
  };

  const renderNight = (state: NightState) => {
    for (const phase of PHASES) ui.host.classList.toggle(`phase-${phase}`, state.phase === phase);
    const clock = part('clock');
    if (clock) clock.textContent = clockLabel(state.clock);
    const stamp = part('stamp');
    if (stamp) stamp.textContent = cctvStamp(state.clock);
    const power = part('power');
    if (power) power.textContent = `${Math.ceil(state.power)}%`;
    part('usage')?.querySelectorAll('i').forEach((bar, index) => {
      bar.className = index < state.usage ? (state.usage >= 5 ? 'on high' : state.usage >= 3 ? 'on mid' : 'on') : '';
    });
    for (const side of ['left', 'right'] as const) {
      part(`shutter-${side}`)?.classList.toggle('active', state.shutters[side]);
      part(`light-${side}`)?.classList.toggle('active', state.lights[side]);
      part(`cctv-light-${side}`)?.classList.toggle('active', state.lights[side]);
    }
    // The owner's call: a ringing card, then subtitles that follow the recording.
    const call = state.call;
    ui.host.classList.toggle('call-ringing', call.status === 'ringing');
    ui.host.classList.toggle('call-talking', call.status === 'talking');
    const status = part('phone-status');
    const button = part('phone-button');
    if (call.status === 'ringing') {
      if (status) status.textContent = '사장님에게서 전화가 왔습니다';
      if (button) button.innerHTML = '전화 받기 <kbd>C</kbd>';
    } else if (call.status === 'talking') {
      if (status) status.textContent = '통화 중 · 사장님';
      if (button) button.innerHTML = '끊기 <kbd>C</kbd>';
    }
    // The engine reports the call time every half second; the subtitle ticker counts on from it.
    callClock = { talking: call.status === 'talking', elapsed: call.elapsed, at: performance.now() };
    renderSubtitle();
    const title = part('end-title');
    const detail = part('end-detail');
    const stats = part('stats');
    const report = (rows: [string, string][]) => {
      if (!stats) return;
      stats.replaceChildren(...rows.flatMap(([name, value]) => {
        const term = document.createElement('dt');
        term.textContent = name;
        const description = document.createElement('dd');
        description.textContent = value;
        return [term, description];
      }));
    };
    if (state.phase === 'cleared') {
      if (title) title.textContent = '오전 6시 · 근무 종료';
      if (detail) detail.textContent = '첫날 근무를 무사히 마쳤습니다.';
      report(statRows(state.stats, state.power));
    } else if (state.phase === 'gameover') {
      const robot = ROBOTS.find((def) => def.id === state.attacker);
      if (title) title.textContent = '근무 실패';
      if (detail) detail.textContent = `${clockLabel(state.clock)}, ${robot ? `${robot.name}이(가)` : '무언가가'} 관리실에 들어왔습니다.`;
      report(statRows(state.stats));
    }
  };

  const receive = (event: MessageEvent) => {
    const data = event.data as { channel?: unknown; state?: unknown } | undefined;
    if (data?.channel === DESK_STATE_CHANNEL) {
      desk = data.state as DeskState;
      renderDesk();
    } else if (data?.channel === NIGHT_STATE_CHANNEL) {
      night = data.state as NightState;
      renderNight(night);
    }
  };
  ui.host.classList.add('phase-intro');
  if (port) {
    port.addEventListener('message', receive);
    port.start();
    releases.push(() => port.removeEventListener('message', receive));
    sendDesk({ kind: 'sync' });
    sendNight({ kind: 'sync' });
  }
  releases.push(() => clearTimeout(switchTimer));

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    const failures: unknown[] = [];
    for (const release of releases.reverse()) {
      try {
        release();
      } catch (cause) {
        failures.push(cause);
      }
    }
    if (failures.length) throw new AggregateError(failures, 'Store HUD disposal failed');
  };
  return { host: ui.host, signal: ui.signal, resourceUrl: ui.resourceUrl, dispose };
}
