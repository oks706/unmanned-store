import type { DoorSide } from './robots.ts';

/** Night 1 runs from midnight to 6 AM; one game hour lasts SECONDS_PER_HOUR real seconds. */
export const NIGHT_HOURS = 6;
export const SECONDS_PER_HOUR = 70;
export const NIGHT_SECONDS = NIGHT_HOURS * SECONDS_PER_HOUR;

/** Power drain in percent per second for each device in use (the office itself counts as one). */
export const POWER_DRAIN_PER_DEVICE = 0.085;
/** Seconds between the power failing and a robot coming in, picked between the two values. */
export const POWER_OUT_GRACE: readonly [number, number] = [8, 14];
/** Seconds into a power cut when that robot shows up in a dark doorway, its face screen glowing. */
export const LURK_DELAY = 3.5;
export const JUMPSCARE_SECONDS = 1.6;

export interface DeviceUse {
  readonly monitorUp: boolean;
  readonly shutters: Readonly<Record<DoorSide, boolean>>;
  readonly lights: Readonly<Record<DoorSide, boolean>>;
}

/** Devices drawing power: the office, plus the monitor, each closed shutter and each door light. */
export function powerUsage(use: DeviceUse): number {
  return 1
    + (use.monitorUp ? 1 : 0)
    + (use.shutters.left ? 1 : 0) + (use.shutters.right ? 1 : 0)
    + (use.lights.left ? 1 : 0) + (use.lights.right ? 1 : 0);
}

/** "AM 12:00" .. "AM 6:00" for a night clock in real seconds. */
export function clockLabel(clockSeconds: number): string {
  const totalMinutes = Math.floor((Math.max(0, clockSeconds) / SECONDS_PER_HOUR) * 60);
  const hour = Math.min(NIGHT_HOURS, Math.floor(totalMinutes / 60));
  const minutes = hour >= NIGHT_HOURS ? 0 : totalMinutes % 60;
  return `AM ${hour === 0 ? 12 : hour}:${String(minutes - (minutes % 10)).padStart(2, '0')}`;
}

/** A Korean word with its subject particle: 이 after a final consonant (안내봇이), 가 after a vowel (로보가). */
export function withSubjectParticle(word: string): string {
  const syllable = word.charCodeAt(word.length - 1) - 0xac00;
  // Only Hangul syllables tell whether the word ends in a consonant.
  if (!(syllable >= 0 && syllable < 11172)) return `${word}이(가)`;
  return `${word}${syllable % 28 === 0 ? '가' : '이'}`;
}

/** The game-over line: when and who came into the office ("무언가가" when nobody is named). */
export function intruderLine(clockSeconds: number, robotName?: string): string {
  const who = robotName === undefined ? '무언가가' : withSubjectParticle(robotName);
  return `${clockLabel(clockSeconds)}, ${who} 관리실에 들어왔습니다.`;
}

/** CCTV timestamp for a night clock: game time on the first night's date. */
export function cctvStamp(clockSeconds: number): string {
  const gameSeconds = Math.floor((Math.max(0, clockSeconds) / SECONDS_PER_HOUR) * 3600);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `2026-12-01 ${pad(Math.floor(gameSeconds / 3600))}:${pad(Math.floor(gameSeconds / 60) % 60)}:${pad(gameSeconds % 60)}`;
}
