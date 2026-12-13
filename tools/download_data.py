"""Download one immutable local snapshot of the rolling coastline archive."""

from datetime import datetime, timezone
import fcntl
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

from tools.safe_files import atomic_json, checked_path, publish_new, regular_file, sync_directory

ARCHIVE = "land-polygons-split-4326.zip"
SOURCE_URL = f"https://osmdata.openstreetmap.de/download/{ARCHIVE}"
# The first reviewed download predates the automatic retrieval record.
ORIGINAL_SHA256 = "43587830123e64eec8d4b5ac9259fdeb335b27e951fd36c3cc44eaa318e63e01"


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with regular_file(path).open("rb") as source:
        for block in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def retrieval_time(path: Path, checksum: str) -> str | None:
    record = checked_path(path.with_suffix(".zip.download.json"))
    if record.exists():
        info = json.loads(regular_file(record).read_text(encoding="utf-8"))
        if info["sha256"] != checksum or info["bytes"] != path.stat().st_size:
            raise ValueError("download record does not match the archive")
        timestamp = datetime.fromisoformat(info["retrieved_at"])
        if timestamp.tzinfo is None:
            raise ValueError("download timestamp must include a time zone")
        return timestamp.astimezone(timezone.utc).isoformat(timespec="seconds")
    if checksum == ORIGINAL_SHA256:
        return "2026-08-22T16:44:25+00:00"
    return None


def download(raw: Path) -> None:
    raw = checked_path(raw)
    raw.mkdir(parents=True, exist_ok=True)
    descriptor = os.open(raw, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        fcntl.flock(descriptor, fcntl.LOCK_EX | fcntl.LOCK_NB)
        destination = checked_path(raw / ARCHIVE)
        if destination.exists():
            checksum = sha256_file(destination)
            print(f"Existing archive: {destination}  SHA-256 {checksum}")
            print("Retrieved:", retrieval_time(destination, checksum) or "unknown")
            return
        record = checked_path(raw / f"{ARCHIVE}.download.json")
        if record.exists():
            raise ValueError("download record without archive, review data/raw before retrying")
        with tempfile.TemporaryDirectory(dir=raw, prefix=".download-") as directory:
            partial = Path(directory) / ARCHIVE
            subprocess.run([
                "curl", "--disable", "--proto", "=https", "--fail", "--location",
                "--show-error", "--retry", "3", "--connect-timeout", "30",
                "--output", str(partial), SOURCE_URL,
            ], check=True)
            retrieved = datetime.now(timezone.utc).isoformat(timespec="seconds")
            with regular_file(partial).open("rb") as stream, zipfile.ZipFile(stream) as archive:
                if len([name for name in archive.namelist()
                        if name.lower().endswith(".shp") and "land_polygon" in name.lower()]) != 1:
                    raise ValueError("expected one land polygon shapefile")
                os.fsync(stream.fileno())
            checksum = sha256_file(partial)
            print(f"Retrieved {retrieved}  SHA-256 {checksum}", flush=True)
            publish_new(partial, destination)
            sync_directory(raw)
            atomic_json(record, {"url": SOURCE_URL, "retrieved_at": retrieved,
                                 "sha256": checksum, "bytes": destination.stat().st_size})
    finally:
        os.close(descriptor)


if __name__ == "__main__":
    try:
        download(Path(__file__).resolve().parent.parent / "data/raw")
    except (OSError, ValueError, KeyError, zipfile.BadZipFile, subprocess.CalledProcessError) as error:
        sys.exit(f"Download stopped: {error}")
