"""Run a batch of WanGP generations described in a JSON file, on one GPU or on several at once.

Each task names a WanGP `model_type` and the settings it overrides; everything else comes from
WanGP's defaults for that model. A task can take its input image from another task's output with
`"image_refs_from": "<task id>"`, or from an earlier batch with `"<batch name>:<task id>"`.
Results are written to `.assetgen/out/<batch name>/manifest.json`; tasks already marked successful
there are skipped on the next run, so an interrupted batch resumes where it stopped.

One WanGP worker (tools/assetgen/wangp_worker.py) runs per GPU. Heavy tasks (`"vram": "high"`,
or a 3D model type) go to the GPU with the most memory; lighter tasks prefer the others. A second
heavy task starts on a smaller GPU only when no light task is waiting and enough RAM is free.

Usage, with WanGP's own Python:
    set WANGP_ROOT=G:\\AI\\Wan2GP_movie
    %WANGP_ROOT%\\env_uv\\Scripts\\python.exe tools/assetgen/run_batch.py <batch.json> [--gpus 1] [task ids...]

--gpus takes nvidia-smi indices in PCI bus order. On this PC 1 = RTX 3080 (default, keeps the
display GPU free) and 0 = RTX 5060 Ti; `--gpus 1,0` uses both. Passing task ids runs only those
tasks, even if they already succeeded.
"""

import argparse
import ctypes
import json
import os
import queue
import subprocess
import sys
import threading
import time
from collections import deque
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
OUT_ROOT = PROJECT / ".assetgen" / "out"
HEAVY_MODEL_TYPES = {"trellis2_shape", "trellis2_texture", "triposg", "hunyuan3d_21_shape", "pixal3d", "partcrafter"}
MIN_FREE_RAM_GB_FOR_SECOND_HEAVY = 20.0


def free_ram_gb() -> float | None:
    if os.name != "nt":
        return None

    class MemoryStatus(ctypes.Structure):
        _fields_ = [("dwLength", ctypes.c_ulong), ("dwMemoryLoad", ctypes.c_ulong),
                    ("ullTotalPhys", ctypes.c_ulonglong), ("ullAvailPhys", ctypes.c_ulonglong),
                    ("ullTotalPageFile", ctypes.c_ulonglong), ("ullAvailPageFile", ctypes.c_ulonglong),
                    ("ullTotalVirtual", ctypes.c_ulonglong), ("ullAvailVirtual", ctypes.c_ulonglong),
                    ("ullAvailExtendedVirtual", ctypes.c_ulonglong)]

    status = MemoryStatus()
    status.dwLength = ctypes.sizeof(MemoryStatus)
    if not ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(status)):
        return None
    return status.ullAvailPhys / 2**30


def load_manifest(batch_name: str) -> dict:
    path = OUT_ROOT / batch_name / "manifest.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def is_heavy(task: dict) -> bool:
    return task.get("vram") == "high" or task["model_type"] in HEAVY_MODEL_TYPES


class Worker:
    def __init__(self, gpu: str, python: str, root: Path, out_dir: Path, events: "queue.Queue"):
        env = dict(os.environ, WANGP_ROOT=str(root), ASSETGEN_GPU=gpu, ASSETGEN_OUT=str(out_dir),
                   PYTHONIOENCODING="utf-8", PYTHONUNBUFFERED="1")
        self.gpu = gpu
        self.name = f"gpu{gpu}"
        self.vram_gb = 0.0
        self.ready = False
        self.alive = True
        self.task: dict | None = None
        self.task_started = 0.0
        self.device: str | None = None
        self.exiting = False
        self.stderr_tail: deque = deque(maxlen=25)
        self.last_model: str | None = None
        self.process = subprocess.Popen(
            [python, str(HERE / "wangp_worker.py")], env=env, cwd=str(root),
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            text=True, encoding="utf-8", errors="replace", bufsize=1)
        threading.Thread(target=self._read_stdout, args=(events,), daemon=True).start()
        threading.Thread(target=self._forward_stderr, daemon=True).start()

    def _read_stdout(self, events: "queue.Queue") -> None:
        for line in self.process.stdout:
            line = line.strip()
            if line:
                try:
                    events.put((self, json.loads(line)))
                except json.JSONDecodeError:
                    print(f"[{self.name}] (non-protocol) {line}", flush=True)
        events.put((self, {"type": "exited"}))

    def _forward_stderr(self) -> None:
        for line in self.process.stderr:
            line = line.rstrip()
            if not line:
                continue
            self.stderr_tail.append(line)
            if line.startswith("[gpu"):
                print(line, flush=True)

    def send(self, message: dict) -> None:
        self.process.stdin.write(json.dumps(message, ensure_ascii=True) + "\n")
        self.process.stdin.flush()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("batch")
    parser.add_argument("task_ids", nargs="*")
    parser.add_argument("--gpus", default=os.environ.get("ASSETGEN_GPU", "1"))
    args = parser.parse_args()

    root = Path(os.environ.get("WANGP_ROOT", "")).resolve()
    if not (root / "wgp.py").is_file():
        sys.exit("Set WANGP_ROOT to the WanGP installation folder (the one containing wgp.py).")
    candidate = root / "env_uv" / "Scripts" / "python.exe"
    python = os.environ.get("WANGP_PYTHON") or (str(candidate) if candidate.is_file() else sys.executable)

    batch_path = Path(args.batch).resolve()
    batch_name = batch_path.stem
    batch = json.loads(batch_path.read_text(encoding="utf-8"))
    out_dir = OUT_ROOT / batch_name
    out_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = out_dir / "manifest.json"
    manifest = load_manifest(batch_name)
    only = set(args.task_ids)

    pending = []
    for task in batch["tasks"]:
        if only and task["id"] not in only:
            continue
        if not only and manifest.get(task["id"], {}).get("success"):
            print(f"{task['id']}: already done, skipped", flush=True)
            continue
        pending.append(task)
    if not pending:
        print("nothing to run", flush=True)
        return

    def source_entry(reference: str) -> dict | None:
        if ":" in reference:
            other_batch, task_id = reference.split(":", 1)
            return load_manifest(other_batch).get(task_id)
        return manifest.get(reference)

    def in_flight(task_id: str) -> bool:
        return any(task["id"] == task_id for task in pending) or any(
            worker.task and worker.task["id"] == task_id for worker in workers)

    events: queue.Queue = queue.Queue()
    gpus = [gpu.strip() for gpu in args.gpus.split(",") if gpu.strip()]
    workers = [Worker(gpu, python, root, out_dir, events) for gpu in gpus]
    started = time.time()

    def record(task: dict, worker: Worker | None, success: bool, files: list, errors: list, seconds: float) -> None:
        manifest[task["id"]] = {
            "model_type": task["model_type"],
            "success": success,
            "files": files,
            "seconds": seconds,
            "errors": errors,
            "gpu": worker.name if worker else None,
            "device": worker.device if worker else None,
            "image_refs_from": task.get("image_refs_from"),
            "settings": task.get("settings", {}),
        }
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    def pick(worker: Worker) -> dict | None:
        """The next task this idle worker should run, or None to leave it idle for now."""
        live = [w for w in workers if w.alive and w.ready]
        biggest = max(live, key=lambda w: w.vram_gb)
        ready_tasks = []
        for task in list(pending):
            reference = task.get("image_refs_from")
            if reference:
                entry = source_entry(reference)
                if entry is None or (not entry.get("success") and in_flight(reference)):
                    if ":" in reference or not in_flight(reference):
                        pending.remove(task)
                        print(f"{task['id']}: skipped, no output from '{reference}'", flush=True)
                    continue
                if not entry.get("success") or not entry.get("files"):
                    pending.remove(task)
                    print(f"{task['id']}: skipped, '{reference}' failed", flush=True)
                    continue
            ready_tasks.append(task)
        if not ready_tasks:
            return None
        # Reuse the model already loaded on this worker when possible.
        ready_tasks.sort(key=lambda task: task["model_type"] != worker.last_model)
        light = [task for task in ready_tasks if not is_heavy(task)]
        heavy = [task for task in ready_tasks if is_heavy(task)]
        if worker is biggest or len(live) == 1:
            return heavy[0] if heavy else light[0]
        if light:
            return light[0]
        # Only heavy work is left. Leave it to the biggest GPU while that one is free.
        if biggest.task is None:
            return None
        # The biggest GPU is busy: run a second heavy task here if RAM allows it.
        heavy_running = any(w.task is not None and is_heavy(w.task) for w in workers)
        ram = free_ram_gb()
        if heavy_running and ram is not None and ram < MIN_FREE_RAM_GB_FOR_SECOND_HEAVY:
            return None
        return heavy[0]

    def dispatch() -> None:
        for worker in workers:
            if not (worker.alive and worker.ready) or worker.task is not None:
                continue
            task = pick(worker)
            if task is None:
                continue
            pending.remove(task)
            settings = dict(task.get("settings", {}))
            reference = task.get("image_refs_from")
            if reference:
                settings["image_refs"] = [source_entry(reference)["files"][0]]
            worker.task = task
            worker.task_started = time.time()
            print(f"[{worker.name}] {task['id']}: start ({task['model_type']})", flush=True)
            worker.send({"type": "task", "id": task["id"], "model_type": task["model_type"], "settings": settings})

    while True:
        live = [w for w in workers if w.alive]
        if not live:
            for task in pending:
                print(f"{task['id']}: not run, no worker left", flush=True)
            break
        if all(w.ready for w in live):
            dispatch()
            busy = [w for w in live if w.task is not None]
            if not busy and not pending:
                break
            if not busy and pending:
                for task in pending:
                    print(f"{task['id']}: not run, its input never became available", flush=True)
                break
        worker, message = events.get()
        kind = message.get("type")
        if kind == "ready":
            worker.ready = True
            worker.vram_gb = float(message.get("vram_gb") or 0)
            worker.device = message.get("name")
            print(f"[{worker.name}] ready: {worker.device} ({worker.vram_gb} GB)", flush=True)
        elif kind == "result":
            task = worker.task
            worker.task = None
            if task is None:
                continue
            worker.last_model = task["model_type"]
            record(task, worker, bool(message["success"]), message.get("files", []), message.get("errors", []),
                   message.get("seconds", 0))
            state = "OK" if message["success"] else "FAILED"
            print(f"[{worker.name}] {task['id']}: {state} in {message.get('seconds')}s -> "
                  f"{message.get('files')} {message.get('errors')}", flush=True)
        elif kind == "exited":
            worker.alive = False
            if not worker.exiting:
                time.sleep(0.5)  # let the stderr reader catch the last lines
                print(f"[{worker.name}] worker stopped unexpectedly; last output:", flush=True)
                for line in worker.stderr_tail:
                    print(f"    {line}", flush=True)
            if worker.task is not None:
                task = worker.task
                worker.task = None
                record(task, worker, False, [], ["worker exited"], round(time.time() - worker.task_started, 1))
                print(f"[{worker.name}] {task['id']}: FAILED, worker exited", flush=True)
            elif not worker.ready:
                print(f"[{worker.name}] worker exited before it was ready", flush=True)

    for worker in workers:
        if worker.alive:
            worker.exiting = True
            try:
                worker.send({"type": "exit"})
            except OSError:
                pass
    for worker in workers:
        try:
            worker.process.wait(timeout=60)
        except subprocess.TimeoutExpired:
            worker.process.kill()
    print(f"batch finished in {time.time() - started:.0f}s", flush=True)


if __name__ == "__main__":
    main()
