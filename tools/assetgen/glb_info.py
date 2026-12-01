"""Print a short summary of GLB files: triangles, vertices, materials and embedded images.

Usage: python tools/assetgen/glb_info.py <file.glb> [...]
"""

import json
import struct
import sys
from pathlib import Path


def png_or_jpeg_size(data: bytes) -> tuple[int, int] | None:
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return struct.unpack(">II", data[16:24])
    if data[:2] == b"\xff\xd8":
        index = 2
        while index < len(data) - 9:
            if data[index] != 0xFF:
                index += 1
                continue
            marker = data[index + 1]
            length = struct.unpack(">H", data[index + 2:index + 4])[0]
            if marker in (0xC0, 0xC1, 0xC2):
                height, width = struct.unpack(">HH", data[index + 5:index + 9])
                return width, height
            index += 2 + length
    return None


def summarize(path: Path) -> None:
    raw = path.read_bytes()
    magic, version, _length = struct.unpack("<III", raw[:12])
    if magic != 0x46546C67:
        print(f"{path.name}: not a GLB file")
        return
    offset, document, binary = 12, None, b""
    while offset < len(raw):
        chunk_length, chunk_type = struct.unpack("<II", raw[offset:offset + 8])
        chunk = raw[offset + 8:offset + 8 + chunk_length]
        if chunk_type == 0x4E4F534A:
            document = json.loads(chunk)
        elif chunk_type == 0x004E4942:
            binary = chunk
        offset += 8 + chunk_length
    accessors = document.get("accessors", [])
    triangles = vertices = 0
    for mesh in document.get("meshes", []):
        for primitive in mesh.get("primitives", []):
            vertices += accessors[primitive["attributes"]["POSITION"]]["count"]
            if "indices" in primitive:
                triangles += accessors[primitive["indices"]]["count"] // 3
            else:
                triangles += accessors[primitive["attributes"]["POSITION"]]["count"] // 3
    print(f"{path.name}: {len(raw) / 2**20:.1f} MB, glTF {version}, "
          f"{len(document.get('meshes', []))} mesh(es), {triangles:,} triangles, {vertices:,} vertices")
    attributes = sorted({name for mesh in document.get("meshes", []) for primitive in mesh.get("primitives", [])
                         for name in primitive["attributes"]})
    print(f"  attributes: {', '.join(attributes)}")
    bounds_min = [float("inf")] * 3
    bounds_max = [float("-inf")] * 3
    for mesh in document.get("meshes", []):
        for primitive in mesh.get("primitives", []):
            accessor = accessors[primitive["attributes"]["POSITION"]]
            for axis in range(3):
                bounds_min[axis] = min(bounds_min[axis], accessor.get("min", [0, 0, 0])[axis])
                bounds_max[axis] = max(bounds_max[axis], accessor.get("max", [0, 0, 0])[axis])
    size = [bounds_max[axis] - bounds_min[axis] for axis in range(3)]
    print(f"  bounds min {[round(v, 4) for v in bounds_min]} max {[round(v, 4) for v in bounds_max]} size {[round(v, 4) for v in size]}")
    nodes = document.get("nodes", [])
    transformed = [node for node in nodes if any(key in node for key in ("matrix", "rotation", "scale", "translation"))]
    if transformed:
        print(f"  node transforms: {json.dumps(transformed)[:300]}")
    for material in document.get("materials", []):
        pbr = material.get("pbrMetallicRoughness", {})
        maps = [key for key in ("baseColorTexture", "metallicRoughnessTexture") if key in pbr]
        maps += [key for key in ("normalTexture", "occlusionTexture", "emissiveTexture") if key in material]
        print(f"  material '{material.get('name', '')}': maps {maps}, alphaMode {material.get('alphaMode', 'OPAQUE')}")
    views = document.get("bufferViews", [])
    for image in document.get("images", []):
        view = views[image["bufferView"]] if "bufferView" in image else None
        data = binary[view.get("byteOffset", 0):view.get("byteOffset", 0) + view["byteLength"]] if view else b""
        size = png_or_jpeg_size(data)
        dims = f"{size[0]}x{size[1]}" if size else "?"
        print(f"  image {image.get('mimeType', '?')} {dims}, {len(data) / 2**20:.2f} MB")
    extensions = document.get("extensionsUsed", [])
    if extensions:
        print(f"  extensions: {', '.join(extensions)}")


for argument in sys.argv[1:]:
    summarize(Path(argument))
