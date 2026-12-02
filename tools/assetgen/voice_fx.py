"""Turn TTS voice lines into the store PA versions heard through the night.

Levels:
  natural  normalised only (the shift-start announcement)
  phone    telephone line (the store owner's call)
  mech1    robotised blend, PA speaker band, light bit crush, short room echo (midnight to 3 AM)
  mech2    sagging pitch, fully robotised, warble and flicker, heavy crush, long echo (after 3 AM)
  dying    a robot on its last power in the dark: slowed and pitched far down, wobbling, crushed,
           a long echo and a fade (the power cut)

Needs ffmpeg and ffprobe on PATH. Any Python 3.10+ works.
Usage:
    python tools/assetgen/voice_fx.py <input.wav> [...] [--out .assetgen/out/voice-fx] [--levels natural,mech1,mech2]
"""

import argparse
import json
import subprocess
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[2]
# Phase vocoder with every phase zeroed: a flat buzzing pitch set by the hop size.
ROBOTIZE = "afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size={win}:overlap=0.75"
LOUDNESS = "loudnorm=I=-18:TP=-2:LRA=7"
# Cut leading and trailing silence so a cue starts the moment it is triggered.
TRIM = ("silenceremove=start_periods=1:start_silence=0.04:start_threshold=-50dB,areverse,"
        "silenceremove=start_periods=1:start_silence=0.04:start_threshold=-50dB,areverse")


def sample_rate(path: Path) -> int:
    probe = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=sample_rate", "-of", "json", str(path)],
        capture_output=True, text=True, check=True)
    return int(json.loads(probe.stdout)["streams"][0]["sample_rate"])


def graph(level: str, rate: int) -> str:
    if level == "natural":
        return f"[0:a]{TRIM},highpass=f=90,{LOUDNESS}[out]"
    if level == "phone":
        # Telephone line: narrow band and a little compression.
        return (f"[0:a]{TRIM},highpass=f=320,lowpass=f=3400,"
                f"acompressor=threshold=-22dB:ratio=3:attack=5:release=80,{LOUDNESS}[out]")
    if level == "mech1":
        return (f"[0:a]{TRIM},asplit=2[dry][wet];[wet]{ROBOTIZE.format(win=512)}[robot];"
                f"[dry][robot]amix=inputs=2:weights='0.45 1':normalize=0,"
                f"highpass=f=220,lowpass=f=4200,acrusher=bits=10:mode=log:aa=1:mix=0.4,"
                f"aecho=0.8:0.55:40|85:0.22|0.12,{LOUDNESS}[out]")
    if level == "mech2":
        return (f"[0:a]{TRIM},asetrate={int(rate * 0.9)},aresample={rate},{ROBOTIZE.format(win=768)},"
                f"vibrato=f=5:d=0.4,tremolo=f=11:d=0.4,acrusher=bits=6:mode=log:aa=1:samples=2:mix=0.65,"
                f"highpass=f=300,lowpass=f=3300,aecho=0.8:0.7:70|140:0.3|0.18,{LOUDNESS}[out]")
    if level == "dying":
        # Slower and lower like a battery running flat, half robotised so the words still come through.
        return (f"[0:a]{TRIM},asetrate={int(rate * 0.84)},aresample={rate},atempo=0.72,asplit=2[dry][wet];"
                f"[wet]{ROBOTIZE.format(win=768)}[robot];[dry][robot]amix=inputs=2:weights='0.6 1':normalize=0,"
                f"vibrato=f=2.5:d=0.3,tremolo=f=5:d=0.35,acrusher=bits=8:mode=log:aa=1:mix=0.35,"
                f"highpass=f=160,lowpass=f=3200,apad=pad_dur=1.5,aecho=0.8:0.7:120|260:0.35|0.2,"
                f"{LOUDNESS},afade=t=out:st=2.2:d=1.2[out]")
    raise ValueError(f"unknown level {level}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("inputs", nargs="+", type=Path)
    parser.add_argument("--out", type=Path, default=PROJECT / ".assetgen" / "out" / "voice-fx")
    parser.add_argument("--levels", default="natural,mech1,mech2")
    parser.add_argument("--name", help="output base name when one input is given")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    for source in args.inputs:
        rate = sample_rate(source)
        base = args.name if args.name and len(args.inputs) == 1 else source.stem
        for level in args.levels.split(","):
            target = args.out / f"{base}.{level}.wav"
            subprocess.run(
                ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(source),
                 "-filter_complex", graph(level, rate), "-map", "[out]", "-ar", str(rate), "-ac", "1", str(target)],
                check=True)
            print(target)


if __name__ == "__main__":
    main()
