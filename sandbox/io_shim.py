"""
VeriModern Virtual File I/O Record-and-Replay Shim (sandbox/io_shim.py).

Separates strictly unsafe side effects (sockets, system, exec, EXEC SQL -> MANUAL_STUB_REQUIRED)
from deterministic local file I/O (fopen, fread, fwrite, fscanf, fprintf -> Safe to Simulate)
by running C and Python against isolated temporary virtual files and comparing both
return values and exact output file bytes.
"""

from __future__ import annotations

import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Any

UNSAFE_CALLS = {
    "socket", "connect", "bind", "listen", "accept", "send", "recv",
    "system", "popen", "exec", "execl", "execlp", "execle", "execv", "execvp", "execve",
    "fork", "vfork", "dlopen", "EXEC SQL", "sqlite3_open", "sqlite3_exec", "PQexec", "mysql_query",
}

SIMULATABLE_FILE_CALLS = {"fopen", "fclose", "fread", "fwrite", "fscanf", "fprintf", "fputs", "fgets"}


def classify_side_effects(calls: list[str]) -> str:
    """
    Return:
      - 'MANUAL_STUB_REQUIRED' if any unsafe network/OS/DB call is present
      - 'SIMULATABLE_FILE_IO' if only deterministic local file I/O calls are present
      - 'PURE' if no side-effecting calls are present
    """
    call_set = set(calls)
    if call_set & UNSAFE_CALLS:
        return "MANUAL_STUB_REQUIRED"
    if call_set & SIMULATABLE_FILE_CALLS:
        return "SIMULATABLE_FILE_IO"
    return "PURE"


def replay_virtual_file_io(
    *,
    c_binary: Path,
    python_fn: Any,
    virtual_inputs: dict[str, bytes],
    output_filename: str,
    args: tuple[Any, ...] = (),
) -> dict[str, Any]:
    """
    Run compiled C binary and Python callable in separate isolated temp directories
    seeded with identical virtual input files, then compare return values and output bytes.
    """
    with tempfile.TemporaryDirectory(prefix="vm_io_c_") as c_dir_s, tempfile.TemporaryDirectory(prefix="vm_io_py_") as py_dir_s:
        c_dir = Path(c_dir_s)
        py_dir = Path(py_dir_s)
        for fname, content in virtual_inputs.items():
            (c_dir / fname).write_bytes(content)
            (py_dir / fname).write_bytes(content)

        proc = subprocess.run(
            [str(c_binary), *(str(a) for a in args)],
            cwd=str(c_dir),
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
        c_ret = proc.stdout.strip()
        c_out_path = c_dir / output_filename
        c_bytes = c_out_path.read_bytes() if c_out_path.exists() else b""

        py_ret = str(python_fn(py_dir, *args))
        py_out_path = py_dir / output_filename
        py_bytes = py_out_path.read_bytes() if py_out_path.exists() else b""

        ret_match = c_ret == py_ret
        bytes_match = c_bytes == py_bytes
        return {
            "status": "MATCH" if (ret_match and bytes_match) else "MISMATCH",
            "return_match": ret_match,
            "output_bytes_match": bytes_match,
            "c_return": c_ret,
            "py_return": py_ret,
            "c_output_bytes_len": len(c_bytes),
            "py_output_bytes_len": len(py_bytes),
            "c_output_preview": c_bytes[:200].decode("utf-8", errors="replace"),
            "py_output_preview": py_bytes[:200].decode("utf-8", errors="replace"),
        }
