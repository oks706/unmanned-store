@echo off
rem Starts WanGP as an MCP server over stdio, for Claude Code or another MCP client.
rem WANGP_ROOT: the WanGP folder (the one containing wgp.py).
rem ASSETGEN_GPU: nvidia-smi GPU index in PCI bus order (default 1).
if not defined WANGP_ROOT (
  echo WANGP_ROOT is not set 1>&2
  exit /b 1
)
if not defined ASSETGEN_GPU set ASSETGEN_GPU=1
set CUDA_DEVICE_ORDER=PCI_BUS_ID
set CUDA_VISIBLE_DEVICES=%ASSETGEN_GPU%
set PYTHONIOENCODING=utf-8
set "ASSETGEN_OUT=%~dp0..\..\.assetgen\mcp"
if not exist "%ASSETGEN_OUT%" mkdir "%ASSETGEN_OUT%"
cd /d "%WANGP_ROOT%"
"%WANGP_ROOT%\env_uv\Scripts\python.exe" wgp.py --mcp --output-dir "%ASSETGEN_OUT%"
