"""List the WanGP models this project uses, with their ids, availability and default settings.

Run with WanGP's own Python, for example:
    set WANGP_ROOT=G:\\AI\\Wan2GP_movie
    %WANGP_ROOT%\\env_uv\\Scripts\\python.exe tools/assetgen/wangp_discover.py
"""

import json
import os
import sys
from pathlib import Path

root = Path(os.environ.get("WANGP_ROOT", "")).resolve()
if not (root / "wgp.py").is_file():
    sys.exit("Set WANGP_ROOT to the WanGP installation folder (the one containing wgp.py).")

sys.path.insert(0, str(root))
os.chdir(root)

from shared.api import init  # noqa: E402

QUERIES = ["z_image", "z-image", "trellis", "glb", "qwen3 tts", "qwen3_tts", "stable audio", "stable_audio", "ace"]

session = init(root=root, console_output=False)

seen = {}
for query in QUERIES:
    for record in session.list_model_metadata(query=query, include_availability=True):
        model_type = record.get("model_type")
        if model_type and model_type not in seen:
            seen[model_type] = record

for model_type, record in sorted(seen.items()):
    availability = record.get("availability") or {}
    status = availability.get("status") if isinstance(availability, dict) else availability
    print(f"{model_type:45} | {record.get('name', '')[:50]:50} | out={record.get('main_output')} | {status}")

wanted = [m for m in seen if any(k in m.lower() for k in ("z_image", "trellis2_shape", "qwen3_tts", "stable_audio"))]
for model_type in wanted:
    defaults = session.get_default_settings(model_type)
    compact = {k: v for k, v in defaults.items() if not isinstance(v, (list, dict)) or len(json.dumps(v)) < 200}
    print(f"\n=== defaults: {model_type}")
    print(json.dumps(compact, ensure_ascii=False, indent=None)[:2500])
