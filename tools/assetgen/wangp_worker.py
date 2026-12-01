"""One WanGP worker pinned to one GPU, driven by run_batch.py.

Protocol: JSON lines. The worker reads {"type": "task", ...} or {"type": "exit"} on stdin and
writes {"type": "ready", ...} once, then one {"type": "result", ...} per task, on stdout.
Everything else (WanGP output, progress) goes to stderr, prefixed with the GPU index.

Environment: WANGP_ROOT (WanGP folder), ASSETGEN_GPU (nvidia-smi index, PCI bus order),
ASSETGEN_OUT (output folder).
"""

import json
import os
import sys
import time
from pathlib import Path

gpu = os.environ.get("ASSETGEN_GPU", "1")
# Select the GPU before torch is imported anywhere.
os.environ["CUDA_DEVICE_ORDER"] = "PCI_BUS_ID"
os.environ["CUDA_VISIBLE_DEVICES"] = gpu

# Keep a private handle on stdout for the protocol, and send every other write (WanGP, tqdm,
# native extensions) to stderr so it cannot corrupt the JSON stream.
protocol = os.fdopen(os.dup(sys.stdout.fileno()), "w", encoding="utf-8", buffering=1)
os.dup2(sys.stderr.fileno(), sys.stdout.fileno())
sys.stdout = sys.stderr


def send(message: dict) -> None:
    protocol.write(json.dumps(message, ensure_ascii=True) + "\n")
    protocol.flush()


def log(text: str) -> None:
    print(f"[gpu{gpu}] {text}", file=sys.stderr, flush=True)


root = Path(os.environ["WANGP_ROOT"]).resolve()
out_dir = Path(os.environ["ASSETGEN_OUT"]).resolve()
out_dir.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(root))
os.chdir(root)

import torch  # noqa: E402

device_name = torch.cuda.get_device_name(0)
vram_gb = round(torch.cuda.get_device_properties(0).total_memory / 2**30, 1)

from shared.api import init  # noqa: E402

session = init(root=root, output_dir=out_dir, console_output=False)
send({"type": "ready", "gpu": gpu, "name": device_name, "vram_gb": vram_gb})

for line in sys.stdin:
    message = json.loads(line)
    if message.get("type") == "exit":
        break
    task_id = message["id"]
    started = time.time()
    try:
        settings = session.get_default_settings(message["model_type"])
        settings.update(message.get("settings", {}))
        job = session.submit_task(settings)
        last = ""
        for event in job.events.iter(timeout=0.5):
            if event.kind == "progress":
                progress = event.data
                text = f"{task_id}: {progress.phase} {progress.current_step}/{progress.total_steps}"
                if text != last:
                    log(text)
                    last = text
        result = job.result()
        send({
            "type": "result",
            "id": task_id,
            "success": bool(result.success),
            "files": [str(path) for path in result.generated_files],
            "errors": [error.message for error in result.errors],
            "seconds": round(time.time() - started, 1),
        })
    except Exception as error:  # report and keep serving the next task
        send({
            "type": "result",
            "id": task_id,
            "success": False,
            "files": [],
            "errors": [f"{type(error).__name__}: {error}"],
            "seconds": round(time.time() - started, 1),
        })

session.close()
