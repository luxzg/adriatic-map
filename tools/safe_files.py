"""Small, conservative file-writing primitives for maintainer GIS outputs."""

from __future__ import annotations

import ctypes
import json
import os
from pathlib import Path
import shutil
import stat
import tempfile


def checked_path(path: Path) -> Path:
    if ".." in path.parts:
        raise ValueError(f"parent traversal is not allowed in GIS paths: {path}")
    path = Path(os.path.abspath(path))
    for component in (*reversed(path.parents), path):
        if component.is_symlink():
            raise ValueError(f"symlinks are not allowed in GIS paths: {component}")
    return path


def regular_file(path: Path) -> Path:
    path = checked_path(path)
    info = path.stat()
    if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
        raise ValueError(f"expected a single-link regular file: {path}")
    return path


def require_space(path: Path, required_bytes: int) -> None:
    path = checked_path(path)
    while not path.exists():
        path = path.parent
    if shutil.disk_usage(path).free < required_bytes:
        raise ValueError(f"insufficient free space at {path}; need {required_bytes:,} bytes")


def preflight_outputs(source: Path, outputs: list[Path], *, replace=False) -> None:
    source = regular_file(source)
    selected = [checked_path(path) for path in outputs]
    if len(set(selected)) != len(selected) or source in selected:
        raise ValueError("source and output paths must be distinct")
    for path in selected:
        if path.exists():
            regular_file(path)
            if not replace:
                raise ValueError(f"refusing to overwrite existing output: {path}")
        require_space(path.parent, 16 * 1024 * 1024)


def sync_directory(path: Path) -> None:
    # Directory fsync is available on the POSIX GIS-maintainer workflow.
    if os.name == "posix":
        descriptor = os.open(path, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(descriptor)
        finally:
            os.close(descriptor)


def publish_new(temporary: Path, destination: Path) -> None:
    """Linux atomic no-clobber rename, with no second link left on interruption."""
    checked_path(temporary)
    checked_path(destination)
    try:
        rename = ctypes.CDLL(None, use_errno=True).renameat2
    except AttributeError as error:
        raise OSError("GIS publication requires Linux renameat2 support") from error
    rename.argtypes = (ctypes.c_int, ctypes.c_char_p, ctypes.c_int, ctypes.c_char_p, ctypes.c_uint)
    at_fdcwd, rename_noreplace = -100, 1
    if rename(at_fdcwd, os.fsencode(temporary), at_fdcwd, os.fsencode(destination), rename_noreplace):
        code = ctypes.get_errno()
        raise OSError(code, os.strerror(code), destination)


def atomic_json(path: Path, document: object, *, compact=False, replace=False) -> None:
    path = checked_path(path)
    if path.exists():
        regular_file(path)
        if not replace:
            raise ValueError(f"refusing to overwrite existing output: {path}")
    path.parent.mkdir(parents=True, exist_ok=True)
    descriptor, temporary_name = tempfile.mkstemp(prefix=".gis-write-", dir=path.parent)
    temporary = Path(temporary_name)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8", newline="\n") as output:
            json.dump(document, output, ensure_ascii=False,
                      separators=(",", ":") if compact else None,
                      indent=None if compact else 2, sort_keys=not compact)
            output.write("\n")
            output.flush()
            os.fsync(output.fileno())
        checked_path(path)
        if replace:
            regular_file(path)
            os.replace(temporary, path)
        else:
            publish_new(temporary, path)
        sync_directory(path.parent)
    finally:
        temporary.unlink(missing_ok=True)
