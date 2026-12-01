/**
 * The store owner's phone call at the start of the shift. The recording is one clip
 * (assets/audio/voice/owner-call.wav); subtitles follow it sentence by sentence.
 */

/** Seconds after the shift starts before the desk phone rings. */
export const CALL_RING_DELAY = 2;
/** Seconds of ringing before the speakerphone picks up by itself. */
export const CALL_AUTO_ANSWER = 12;
/** Length of owner-call.wav (78.2 s) plus a moment for the last words to finish. */
export const CALL_SECONDS = 78.5;

export interface CallLine {
  /**
   * Seconds into owner-call.wav where this subtitle appears: 0.2 s before its first word. Measured with
   * tools/assetgen/call_cues.py (Whisper for the word order, ffmpeg silencedetect for the exact onset).
   */
  readonly at: number;
  /** What the owner says, as spoken in the recording. */
  readonly text: string;
  /** Controls shown under the subtitle; the owner does not name keys. */
  readonly hint?: string;
}

export const CALL_LINES: readonly CallLine[] = [
  { at: 0, text: '아, 여보세요? 오늘 처음 오신 야간 근무자분 맞죠?' },
  { at: 5.73, text: '나 사장이에요. 첫날이라 신경 쓰여서 전화했어요.' },
  { at: 10.78, text: '우리 가게가 무인 매장이라 밤에는 손님이 거의 없어요.' },
  { at: 16.33, text: '대신 안내 로봇들이 있는데, 얘네가 밤만 되면 좀 이상하게 돌아다녀요.' },
  { at: 22.45, text: '수리 기사도 원인을 모르겠대요.' },
  { at: 25.46, text: '책상에 모니터 있죠? 그거 켜면 CCTV 볼 수 있어요.', hint: 'Space 모니터 · 1~6 카메라' },
  { at: 31.64, text: '희한하게 카메라로 비추고 있으면 걔네가 꼼짝을 안 해요.', hint: 'Space 모니터 · 1~6 카메라' },
  { at: 36.71, text: '근데 모니터가 전기를 엄청 먹으니까, 계속 켜 두진 말고요.' },
  { at: 42.02, text: '문 앞에 뭐가 오면 딩동 소리가 날 거예요.', hint: 'A / D 조명 · Q / E 셔터' },
  { at: 46.84, text: '그러면 문 앞 조명 켜서 확인하고, 로봇이 서 있으면 바로 셔터 내려요.', hint: 'A / D 조명 · Q / E 셔터' },
  { at: 51.85, text: '셔터 내리고 좀 기다리면 걔들이 알아서 돌아가요.' },
  { at: 55.67, text: '갈 때 인사하고 가니까, 인사 들리면 셔터 다시 올려도 돼요. 셔터도 전기 먹거든요.', hint: 'Q / E 셔터 올리기' },
  { at: 63.75, text: '아, 전기 다 떨어지면… 음, 그건 안 생기게 해요.' },
  { at: 70.68, text: '여섯 시 되면 퇴근이에요. 첫날이니까 금방 지나갈 거예요. 그럼 수고해요.' },
];

/** Index of the subtitle line being spoken `elapsed` seconds into the call. */
export function callLineAt(elapsed: number): number {
  let index = 0;
  while (index + 1 < CALL_LINES.length && elapsed >= CALL_LINES[index + 1]!.at) index += 1;
  return index;
}
