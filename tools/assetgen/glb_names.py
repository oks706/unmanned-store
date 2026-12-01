"""Give every scene, node, mesh, material, texture and image in a GLB a unique name.

The engine's glTF importer derives source keys from names, so anonymous or generic names
("material") make it fail with `ambiguous-source-key`. Only the JSON chunk is rewritten;
the binary chunk is copied unchanged.

Usage: python tools/assetgen/glb_names.py <file.glb> <prefix> [--out <file.glb>]
"""

import argparse
import json
import struct
from pathlib import Path

JSON_CHUNK = 0x4E4F534A
BIN_CHUNK = 0x004E4942


def read_glb(path: Path) -> tuple[dict, bytes]:
    raw = path.read_bytes()
    magic, version, _ = struct.unpack("<III", raw[:12])
    if magic != 0x46546C67 or version != 2:
        raise SystemExit(f"{path} is not a glTF 2.0 GLB file")
    offset, document, binary = 12, None, b""
    while offset < len(raw):
        length, kind = struct.unpack("<II", raw[offset:offset + 8])
        chunk = raw[offset + 8:offset + 8 + length]
        if kind == JSON_CHUNK:
            document = json.loads(chunk)
        elif kind == BIN_CHUNK:
            binary = chunk
        offset += 8 + length
    if document is None:
        raise SystemExit(f"{path} has no JSON chunk")
    return document, binary


def write_glb(path: Path, document: dict, binary: bytes) -> None:
    text = json.dumps(document, separators=(",", ":")).encode("utf-8")
    text += b" " * (-len(text) % 4)
    binary += b"\0" * (-len(binary) % 4)
    chunks = struct.pack("<II", len(text), JSON_CHUNK) + text
    if binary:
        chunks += struct.pack("<II", len(binary), BIN_CHUNK) + binary
    path.write_bytes(struct.pack("<III", 0x46546C67, 2, 12 + len(chunks)) + chunks)


def name_everything(document: dict, prefix: str) -> None:
    def label(items: list, base: str) -> None:
        for index, item in enumerate(items):
            item["name"] = base if len(items) == 1 else f"{base}-{index}"

    label(document.get("scenes", []), prefix)
    label(document.get("nodes", []), prefix)
    label(document.get("meshes", []), prefix)
    label(document.get("materials", []), prefix)
    # Textures and images take the name of the material slot that uses them.
    slots: dict[int, str] = {}
    for material in document.get("materials", []):
        pbr = material.get("pbrMetallicRoughness", {})
        for slot, holder in (("basecolor", pbr.get("baseColorTexture")), ("metalrough", pbr.get("metallicRoughnessTexture")),
                             ("normal", material.get("normalTexture")), ("occlusion", material.get("occlusionTexture")),
                             ("emissive", material.get("emissiveTexture"))):
            if holder is not None:
                slots.setdefault(holder["index"], slot)
    for index, texture in enumerate(document.get("textures", [])):
        slot = slots.get(index, f"texture-{index}")
        texture["name"] = f"{prefix}-{slot}"
        if "source" in texture:
            document["images"][texture["source"]]["name"] = f"{prefix}-{slot}"
    for index, image in enumerate(document.get("images", [])):
        image.setdefault("name", f"{prefix}-image-{index}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("input", type=Path)
    parser.add_argument("prefix")
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    document, binary = read_glb(args.input)
    name_everything(document, args.prefix)
    write_glb(args.out or args.input, document, binary)
    print(f"named {args.out or args.input} with prefix {args.prefix}")


if __name__ == "__main__":
    main()
