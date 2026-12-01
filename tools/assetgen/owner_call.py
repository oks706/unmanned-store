"""Rebuild assets/audio/voice/owner-call.wav and print the subtitle cue times for assets/shared/call.ts.

The owner's call take (batch 005-call) skipped two sentences and fades out over the call. This script:
1. cuts the missing sentences out of the chosen 006-call-fix clone take (the Qwen3-TTS Base model reads
   the reference sentences first, then the new ones),
2. splices them into the pause after "바로 셔터 내려요." behind a little of the take's own room tone,
3. evens out the speech level one subtitle line at a time (one gain per line, ramped in the pause before it),
4. applies the phone voice (voice_fx.py) and measures where each subtitle line starts: Whisper finds each
   line's first word, ffmpeg silencedetect the exact end of the pause before it.

Needs WanGP's Python (whisper with the 'small' weights cached, numpy, soundfile) and ffmpeg on PATH.
Usage:
    %WANGP_ROOT%\\env_uv\\Scripts\\python.exe tools/assetgen/owner_call.py [--out assets/audio/voice/owner-call.wav]
"""

import argparse
import difflib
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
import whisper

PROJECT = Path(__file__).resolve().parents[2]
TAKE = '.assetgen/out/005-call/*seed5001*.wav'
CLONE = '.assetgen/out/006-call-fix/*seed6002*.wav'
CLONE_FIRST_WORDS = ('셔터', '내리고')
SPLICE_AT = 52.45  # inside the take's pause after "바로 셔터 내려요."
ROOM_TONE = (51.85, 52.20)  # a stretch of that pause, played before the inserted sentences
REFERENCE_SPEECH = (42.6, 51.8)  # the clone's reference sentences in the take, for level matching
SUBTITLE_LEAD = 0.2
MAX_GAIN_DB = 12

sys.stdout.reconfigure(encoding='utf-8')
FRAME_SECONDS = 0.02


def norm(text: str) -> str:
    return re.sub(r"[^0-9A-Za-z가-힣]", "", text)


def frame_db(x: np.ndarray, rate: int) -> np.ndarray:
    frame = int(rate * FRAME_SECONDS)
    n = len(x) // frame
    return 20 * np.log10(np.sqrt((x[:n * frame].reshape(n, frame) ** 2).mean(axis=1)) + 1e-9)


def speech_db(x: np.ndarray, rate: int) -> float:
    """Level of the speech frames: those within 12 dB of the loud end (95th percentile) of the clip."""
    db = frame_db(x, rate)
    loud = db[db > np.percentile(db, 95) - 12]
    return float(10 * np.log10(np.mean(10 ** (loud / 10))))


def silences(path: Path, min_seconds: float) -> tuple[list[float], list[float]]:
    log = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-af',
                          f'silencedetect=noise=-38dB:d={min_seconds}', '-f', 'null', '-'],
                         capture_output=True, text=True, encoding='utf-8', errors='replace').stderr
    starts = [float(value) for value in re.findall(r'silence_start: ([0-9.]+)', log)]
    ends = [float(value) for value in re.findall(r'silence_end: ([0-9.]+)', log)]
    return starts, ends


def words_of(model, path: Path) -> list[dict]:
    result = model.transcribe(str(path), language='ko', word_timestamps=True, temperature=0,
                              condition_on_previous_text=False)
    return [word for segment in result['segments'] for word in segment['words']]


def onset_of(word: dict, pause_ends: list[float]) -> float | None:
    """Whisper often starts a word at the start of the pause before it; the pause end is the real onset."""
    inside = [end for end in pause_ends if word['start'] - 0.3 <= end <= word['end'] - 0.05]
    return max(inside) if inside else None


def clone_tail(model, path: Path) -> np.ndarray:
    words = words_of(model, path)
    index = next(i for i, word in enumerate(words)
                 if word['word'].strip().startswith(CLONE_FIRST_WORDS[1])
                 and words[i - 1]['word'].strip().startswith(CLONE_FIRST_WORDS[0]))
    first = words[index - 1]
    onset = onset_of(first, silences(path, 0.2)[1]) or first['start']
    audio, rate = sf.read(path, dtype='float32')
    tail = audio[int((onset - 0.08) * rate):]
    # Trim to the audible part, keeping one 20 ms frame before it and two after.
    active = np.nonzero(frame_db(tail, rate) > -50)[0]
    frame = int(rate * FRAME_SECONDS)
    return tail[max(0, (active[0] - 1) * frame):min(len(tail), (active[-1] + 2) * frame)].copy()


def splice(take: np.ndarray, tail: np.ndarray, rate: int) -> np.ndarray:
    reference = take[int(REFERENCE_SPEECH[0] * rate):int(REFERENCE_SPEECH[1] * rate)]
    tail = tail * 10 ** ((speech_db(reference, rate) - speech_db(tail, rate)) / 20)
    fade = int(rate * 0.01)
    tail[:fade] *= np.linspace(0, 1, fade)
    tail[-fade:] *= np.linspace(1, 0, fade)
    cut = int(SPLICE_AT * rate)
    tone = take[int(ROOM_TONE[0] * rate):int(ROOM_TONE[1] * rate)]
    return np.concatenate([take[:cut], tone, tail, take[cut:]])


def phone(source: Path, work: Path) -> Path:
    out = work / 'fx'
    subprocess.run([sys.executable, str(PROJECT / 'tools' / 'assetgen' / 'voice_fx.py'), str(source),
                    '--levels', 'phone', '--name', 'owner-call', '--out', str(out)], check=True, capture_output=True)
    return out / 'owner-call.phone.wav'


def cues(model, path: Path, lines: list[str]) -> list[float]:
    words = words_of(model, path)
    heard, owner = '', []
    for index, word in enumerate(words):
        text = norm(word['word'])
        heard += text
        owner += [index] * len(text)
    script, starts = '', []
    for line in lines:
        starts.append(len(script))
        script += norm(line)
    blocks = difflib.SequenceMatcher(None, script, heard, autojunk=False).get_matching_blocks()

    def heard_index(position: int) -> int:
        for a, b, size in blocks:
            if size and a + size > position:
                return b + max(0, position - a)
        return len(heard) - 1

    pause_ends = silences(path, 0.25)[1]
    times = [0.0]
    for position in starts[1:]:
        index = owner[min(heard_index(position), len(owner) - 1)]
        word = words[index]
        onset = onset_of(word, pause_ends) or max(word['start'], words[index - 1]['end'])
        times.append(round(max(times[-1] + 0.5, onset - SUBTITLE_LEAD), 2))
    return times


def level(audio: np.ndarray, rate: int, line_starts: list[float]) -> np.ndarray:
    # voice_fx trims leading audio below -50 dBFS and keeps 40 ms of it, so the phone version starts later.
    offset = int(np.argmax(np.abs(audio) > 10 ** (-50 / 20))) / rate - 0.04
    bounds = [start + offset for start in line_starts] + [len(audio) / rate]
    levels = [speech_db(audio[int(a * rate):int(b * rate)], rate) for a, b in zip(bounds, bounds[1:])]
    target = float(np.median(levels))
    gains = [float(np.clip(target - value, -MAX_GAIN_DB, MAX_GAIN_DB)) for value in levels]
    curve = np.full(len(audio), gains[0], dtype=np.float32)
    for k in range(1, len(gains)):
        onset = bounds[k] + SUBTITLE_LEAD
        a, b = int((onset - 0.45) * rate), int((onset - 0.05) * rate)
        curve[a:b] = np.linspace(gains[k - 1], gains[k], b - a)
        curve[b:] = gains[k]
    print('line gains (dB):', ' '.join(f'{gain:+.1f}' for gain in gains))
    out = audio * 10 ** (curve / 20)
    peak = float(np.abs(out).max())
    return out * (0.99 / peak) if peak > 0.99 else out


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', type=Path, default=PROJECT / 'assets' / 'audio' / 'voice' / 'owner-call.wav')
    args = parser.parse_args()
    take_path = next(PROJECT.glob(TAKE))
    clone_path = next(PROJECT.glob(CLONE))
    call_ts = (PROJECT / 'assets' / 'shared' / 'call.ts').read_text(encoding='utf-8')
    lines = re.findall(r"text: '([^']*)'", call_ts)

    model = whisper.load_model('small', device='cuda' if whisper.torch.cuda.is_available() else 'cpu')
    take, rate = sf.read(take_path, dtype='float32')
    spliced = splice(take, clone_tail(model, clone_path), rate)
    with tempfile.TemporaryDirectory() as temp:
        work = Path(temp)
        sf.write(work / 'spliced.wav', spliced, rate, subtype='PCM_16')
        first = cues(model, phone(work / 'spliced.wav', work), lines)
        sf.write(work / 'leveled.wav', level(spliced, rate, first), rate, subtype='PCM_16')
        final = phone(work / 'leveled.wav', work)
        shutil.copyfile(final, args.out)
    times = cues(model, args.out, lines)
    seconds = sf.info(args.out).duration
    print(f'wrote {args.out} ({seconds:.2f} s); CALL_SECONDS ~ {seconds + 0.33:.1f}')
    for time, line in zip(times, lines):
        print(f'  {{ at: {time}, text: {line!r} }}')


if __name__ == '__main__':
    main()
