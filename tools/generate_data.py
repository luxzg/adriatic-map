"""Stage, validate, and publish the complete five-band GIS dataset on POSIX."""

from __future__ import annotations

import argparse
from contextlib import contextmanager
import fcntl
import hashlib
import json
import os
from pathlib import Path
import shutil
import signal
import sys
import time
import uuid

from tools.safe_files import atomic_json, checked_path, regular_file, require_space, sync_directory

DISTANCES = (1, 3, 6, 12, 20)
STATIC_FILES = ("NOTICE.md", "assets.go")
RESERVE_BYTES = 64 * 1024 * 1024


def overlay_name(distance: int) -> str:
    return f"adriatic_{distance}nm.geojson"


def metadata_name(distance: int) -> str:
    return "metadata.json" if distance == 6 else f"adriatic_{distance}nm.metadata.json"


def catalog() -> dict:
    return {
        "default_nautical_miles": 6,
        "overlays": [
            {"nautical_miles": distance, "metres": distance * 1852,
             "geojson": f"/data/{overlay_name(distance)}",
             "metadata": f"/data/{metadata_name(distance)}"}
            for distance in DISTANCES
        ],
    }


EXPECTED_FILES = set(STATIC_FILES) | {"overlays.json"} | {
    name for distance in DISTANCES
    for name in (overlay_name(distance), metadata_name(distance))
}


def digest(path: Path) -> str:
    checksum = hashlib.sha256()
    with regular_file(path).open("rb") as source:
        for block in iter(lambda: source.read(1024 * 1024), b""):
            checksum.update(block)
    return checksum.hexdigest()


def snapshot(directory: Path) -> dict[str, str]:
    checked_path(directory)
    if not directory.is_dir() or {path.name for path in directory.iterdir()} != EXPECTED_FILES:
        raise ValueError(f"expected exactly the reviewed dataset files in {directory}")
    return {name: digest(directory / name) for name in sorted(EXPECTED_FILES)}


def elapsed(seconds: float) -> str:
    seconds = int(seconds)
    return f"{seconds // 60}m {seconds % 60:02d}s" if seconds >= 60 else f"{seconds}s"


@contextmanager
def publication_lock(work: Path):
    checked_path(work)
    work.mkdir(parents=True, exist_ok=True)
    lock = checked_path(work / "generation.lock")
    if lock.exists():
        regular_file(lock)
    descriptor = os.open(lock, os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK, 0o600)
    try:
        regular_file(lock)
        try:
            fcntl.flock(descriptor, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as error:
            raise ValueError("another GIS generation/publication is running") from error
        yield
    finally:
        os.close(descriptor)


def sync_tree(directory: Path) -> None:
    for name in EXPECTED_FILES:
        with regular_file(directory / name).open("rb") as source:
            os.fsync(source.fileno())
    sync_directory(directory)


def rename_directory(source: Path, destination: Path) -> None:
    checked_path(source)
    checked_path(destination)
    if destination.exists():
        raise ValueError(f"refusing to overwrite directory: {destination}")
    os.rename(source, destination)
    sync_directory(source.parent)
    sync_directory(destination.parent)


def publish(output: Path, pending: Path) -> Path:
    """Finish only a validated transaction; never restore prior data automatically."""
    checked_path(output)
    checked_path(pending)
    journal = json.loads(regular_file(pending / "ready.json").read_text(encoding="utf-8"))
    if set(journal) != {"previous", "next"} or any(
        set(journal[key]) != EXPECTED_FILES for key in ("previous", "next")
    ):
        raise ValueError("invalid publication journal")
    staged, previous = pending / "next", pending / "previous"
    checked_path(staged)
    checked_path(previous)
    if staged.exists():
        if snapshot(staged) != journal["next"]:
            raise ValueError("staged dataset changed after validation")
        if previous.exists():
            if output.exists() or snapshot(previous) != journal["previous"]:
                raise ValueError("publication destinations changed; manual review required")
        else:
            if snapshot(output) != journal["previous"]:
                raise ValueError("published dataset changed during generation")
            rename_directory(output, previous)
        rename_directory(staged, output)
    elif snapshot(output) != journal["next"] or snapshot(previous) != journal["previous"]:
        raise ValueError("incomplete publication; manual review required")
    archived = pending.with_name(f"generation-complete-{uuid.uuid4().hex}")
    rename_directory(pending, archived)
    print(f"Published all five overlays together; previous dataset retained at {archived / 'previous'}.", flush=True)
    return archived


def validate_set(staged: Path, source_sha256: str) -> None:
    """Tie geometry, distance metadata, source validation, and catalog into one set."""
    from tools.validate_generated_overlay import load_overlay

    if json.loads((staged / "overlays.json").read_text(encoding="utf-8")) != catalog():
        raise ValueError("catalog does not match supported bands")
    common = None
    for distance in DISTANCES:
        metadata = json.loads((staged / metadata_name(distance)).read_text(encoding="utf-8"))
        document = json.loads((staged / overlay_name(distance)).read_text(encoding="utf-8"))
        properties = document["features"][0]["properties"]
        if (metadata["buffer_nautical_miles"] != distance
                or metadata["buffer_metres"] != distance * 1852
                or properties["distance_nm"] != distance
                or properties["distance_m"] != distance * 1852
                or metadata["source_sha256"] != source_sha256
                or metadata["validation"]["grid_mismatches"] != 0
                or metadata["validation"]["grid_points_checked"] <= 0
                or not metadata.get("validated_at")):
            raise ValueError(f"inconsistent or unvalidated {distance} NM dataset")
        identity = {key: value for key, value in metadata.items() if key.startswith("source_")}
        if common is not None and common != identity:
            raise ValueError("bands were generated from inconsistent source snapshots")
        common = identity
        load_overlay(staged / overlay_name(distance))


def run_generation(root: Path, source_date: str, *, build=None, validate=None) -> None:
    from tools import build_coastal_buffer, validate_generated_overlay

    build = build or build_coastal_buffer.main
    validate = validate or validate_generated_overlay.main
    root = checked_path(root)
    source = regular_file(root / "data/raw/land-polygons-split-4326.zip")
    output, work = root / "data/generated", root / "data/work"
    previous_hashes = snapshot(output)
    require_space(work, RESERVE_BYTES + 2 * sum((output / name).stat().st_size for name in EXPECTED_FILES))
    with publication_lock(work):
        pending = checked_path(work / "generation-pending")
        if pending.exists():
            raise ValueError("unfinished generation exists; see docs/DATA.md before retrying")
        if work.stat().st_dev != output.parent.stat().st_dev or work.stat().st_dev != output.stat().st_dev:
            raise ValueError("data/work and data/generated must share a filesystem")
        pending.mkdir()
        sync_directory(work)
        staged = pending / "next"
        staged.mkdir()
        started = time.monotonic()
        try:
            print("Checking source identity and preparing isolated generation...", flush=True)
            source_hash = digest(source)
            for name in STATIC_FILES:
                shutil.copyfile(regular_file(output / name), staged / name)
            atomic_json(staged / "overlays.json", catalog())
            print("Generating 5 coastal-distance overlays from the reviewed source snapshot.", flush=True)
            for index, distance in enumerate(DISTANCES, 1):
                require_space(staged, RESERVE_BYTES)
                print(f"\n[{index}/5] {distance} NM: generation started.", flush=True)
                band_started = time.monotonic()
                build(["--source", str(source), "--output", str(staged / overlay_name(distance)),
                       "--metadata", str(staged / metadata_name(distance)),
                       "--source-date", source_date, "--buffer-nm", str(distance),
                       "--simplify-metres", "50"])
                generated = time.monotonic()
                print(f"[{index}/5] {distance} NM: generation finished in {elapsed(generated - band_started)}; validation started.", flush=True)
                validate(["--source", str(source), "--overlay", str(staged / overlay_name(distance)),
                          "--metadata", str(staged / metadata_name(distance)), "--update-metadata"])
                finished = time.monotonic()
                print(f"[{index}/5] {distance} NM: complete in {elapsed(finished - band_started)} "
                      f"(generation {elapsed(generated - band_started)}, validation {elapsed(finished - generated)}).", flush=True)
            if digest(source) != source_hash:
                raise ValueError("source changed during generation; nothing will be published")
            validate_set(staged, source_hash)
            new_hashes = snapshot(staged)
            sync_tree(staged)
            atomic_json(pending / "ready.json", {"previous": previous_hashes, "next": new_hashes})
            publish(output, pending)
        except BaseException:
            print(f"Generation/publication incomplete. Retained work: {pending}. See docs/DATA.md; no automatic restore or cleanup.", file=sys.stderr, flush=True)
            raise
        print(f"\nAll 5 overlays generated and validated in {elapsed(time.monotonic() - started)}.", flush=True)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source_date", nargs="?")
    parser.add_argument("--resume-publication", action="store_true")
    arguments = parser.parse_args(argv)
    if bool(arguments.source_date) == arguments.resume_publication:
        parser.error("provide a source timestamp OR --resume-publication")
    root = Path(__file__).resolve().parent.parent

    def interrupted(signum, _frame):
        raise KeyboardInterrupt(f"signal {signum}")

    signal.signal(signal.SIGTERM, interrupted)
    try:
        if arguments.resume_publication:
            work = root / "data/work"
            with publication_lock(work):
                publish(root / "data/generated", work / "generation-pending")
        else:
            run_generation(root, arguments.source_date)
    except (OSError, ValueError, KeyboardInterrupt) as error:
        print(f"GIS generation stopped: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
