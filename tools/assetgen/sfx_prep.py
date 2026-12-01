"""Turn generated sound effects into game-ready clips in assets/audio/sfx.

Each clip is made mono 32 kHz, normalised to a per-sound loudness, trimmed of leading silence
(one-shots) or crossfaded end-to-start so it loops without a click (loops).
Needs ffmpeg and ffprobe on PATH.

Usage: python tools/assetgen/sfx_prep.py [batch name, default 004-sfx]
"""

import json
import subprocess
import sys
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[2]
OUT = PROJECT / "assets" / "audio" / "sfx"
RATE = 32000
LOOP_FADE = 1.5

# batch -> task id -> (file name, integrated loudness target in LUFS, crossfaded loop)
BATCHES = {
    "004-sfx": {
    "sfx_shutter_close": ("shutter-close", -16, False),
    "sfx_shutter_open": ("shutter-open", -18, False),
    "sfx_button": ("button", -22, False),
    "sfx_power_down": ("power-down", -16, False),
    "sfx_jumpscare": ("jumpscare", -12, False),
    "sfx_six_am": ("six-am", -18, False),
    "sfx_printer": ("printer", -20, False),
    "sfx_cctv_switch": ("cctv-switch", -24, False),
    "sfx_monitor_up": ("monitor-up", -24, False),
    "amb_store_hum": ("store-hum", -30, True),
    "sfx_robot_motor": ("robot-motor", -22, True),
    },
    "005-call": {
        # The ring keeps its gaps and repeats as is, so it is not crossfaded.
        "sfx_phone_ring": ("phone-ring", -20, False),
        "sfx_phone_pickup": ("phone-pickup", -22, False),
        "sfx_phone_hangup": ("phone-hangup", -22, False),
        "sfx_door_chime": ("door-chime", -18, False),
        "sfx_shutter_bang": ("shutter-bang", -16, False),
    },
}


def duration(path: Path) -> float:
    probe = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)],
                           capture_output=True, text=True, check=True)
    return float(json.loads(probe.stdout)["format"]["duration"])


def main() -> None:
    batch = sys.argv[1] if len(sys.argv) > 1 else "004-sfx"
    manifest = json.loads((PROJECT / ".assetgen" / "out" / batch / "manifest.json").read_text(encoding="utf-8"))
    OUT.mkdir(parents=True, exist_ok=True)
    for task_id, (name, loudness, loops) in BATCHES[batch].items():
        entry = manifest.get(task_id)
        if not entry or not entry.get("success"):
            print(f"{task_id}: no output, skipped")
            continue
        source = Path(entry["files"][0])
        level = f"loudnorm=I={loudness}:TP=-1.5:LRA=11"
        if loops:
            length = duration(source)
            fade = min(LOOP_FADE, length / 4)
            graph = (f"[0:a]aformat=channel_layouts=mono,asplit=3[a][b][c];"
                     f"[a]atrim=0:{fade},asetpts=PTS-STARTPTS[head];"
                     f"[b]atrim={fade}:{length - fade},asetpts=PTS-STARTPTS[body];"
                     f"[c]atrim={length - fade}:{length},asetpts=PTS-STARTPTS[tail];"
                     f"[tail][head]acrossfade=d={fade}:c1=tri:c2=tri[seam];"
                     f"[seam][body]concat=n=2:v=0:a=1,{level}[out]")
        else:
            graph = (f"[0:a]aformat=channel_layouts=mono,"
                     f"silenceremove=start_periods=1:start_silence=0.02:start_threshold=-55dB,{level}[out]")
        target = OUT / f"{name}.wav"
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(source),
                        "-filter_complex", graph, "-map", "[out]", "-ac", "1", "-ar", str(RATE), str(target)], check=True)
        print(f"{name}.wav  {duration(target):5.2f}s  {target.stat().st_size // 1024} KB{'  (loop)' if loops else ''}")


if __name__ == "__main__":
    main()
