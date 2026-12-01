"""Shrink generated GLB models for the web build with the project's gltf-transform.

Steps: textures resized to at most --size pixels, then the base colour texture re-encoded as JPEG.
Metallic/roughness stays PNG, and no compression extension (Draco, meshopt, KTX2) is added, so the
output remains a plain glTF 2.0 file for the engine importer.

Usage: python tools/assetgen/optimize_glb.py <input.glb> <output.glb> [--size 1024] [--quality 85]
"""

import argparse
import shutil
import subprocess
import tempfile
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[2]


def gltf_transform(*args: str) -> None:
    pnpm = shutil.which("pnpm")
    if pnpm is None:
        raise SystemExit("pnpm is not on PATH")
    subprocess.run([pnpm, "exec", "gltf-transform", *args], cwd=PROJECT, check=True)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--size", type=int, default=1024)
    parser.add_argument("--quality", type=int, default=85)
    args = parser.parse_args()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as scratch:
        resized = Path(scratch) / "resized.glb"
        gltf_transform("resize", str(args.input.resolve()), str(resized),
                       "--width", str(args.size), "--height", str(args.size))
        gltf_transform("jpeg", str(resized), str(args.output.resolve()),
                       "--formats", "*", "--slots", "baseColorTexture", "--quality", str(args.quality))


if __name__ == "__main__":
    main()
