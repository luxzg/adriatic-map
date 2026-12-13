"""Publication regressions use only tiny, disposable synthetic project roots."""

from contextlib import redirect_stderr, redirect_stdout
import fcntl
import io
import json
import multiprocessing
import os
from pathlib import Path
import shutil
import tempfile
import signal
import subprocess
import unittest
from unittest.mock import patch
import zipfile

from osgeo import ogr

from tools import build_coastal_buffer as coastal
from tools import download_data
from tools import generate_data as generation
from tools import safe_files


def killed_publisher(output, pending, work):
    rename = generation.rename_directory
    def kill_after_rename(source, destination):
        rename(source, destination)
        os.kill(os.getpid(), signal.SIGKILL)
    with generation.publication_lock(work):
        with patch.object(generation, "rename_directory", side_effect=kill_after_rename):
            generation.publish(output, pending)


def kill_after_journal_rename(pending, hashes):
    with patch.object(safe_files, "sync_directory", side_effect=lambda _: os.kill(os.getpid(), signal.SIGKILL)):
        safe_files.atomic_json(pending / "ready.json", hashes)


class PublicationTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.output = self.root / "data/generated"
        self.work = self.root / "data/work"
        self.source = self.root / "data/raw/land-polygons-split-4326.zip"
        self.output.mkdir(parents=True)
        self.source.parent.mkdir()
        self.source.write_bytes(b"synthetic source")
        for name in generation.EXPECTED_FILES:
            (self.output / name).write_text(f"original {name}\n", encoding="utf-8")
        self.before = generation.snapshot(self.output)
        self.messages = io.StringIO()

    def build(self, argv):
        args = coastal.parse_arguments(argv)
        geometry = coastal.rectangle_geometry((15, 43, 15.01, 43.01), coastal.spatial_reference_epsg(4326))
        coastal.write_geojson(args.output, geometry, args.buffer_nm, args.buffer_nm * 1852)
        safe_files.atomic_json(args.metadata, {
            "buffer_nautical_miles": args.buffer_nm,
            "buffer_metres": args.buffer_nm * 1852,
            "source_sha256": generation.digest(self.source),
            "source_date": "synthetic snapshot",
        })

    def validate(self, argv):
        metadata_path = Path(argv[argv.index("--metadata") + 1])
        metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
        metadata["validation"] = {"grid_mismatches": 0, "grid_points_checked": 1}
        metadata["validated_at"] = "synthetic validation"
        safe_files.atomic_json(metadata_path, metadata, replace=True)

    def generate(self, **kwargs):
        with redirect_stdout(self.messages), redirect_stderr(self.messages):
            generation.run_generation(self.root, "synthetic snapshot", build=kwargs.get("build", self.build),
                                      validate=kwargs.get("validate", self.validate))

    def ready(self):
        self.work.mkdir()
        pending = self.work / "generation-pending"
        staged = pending / "next"
        staged.mkdir(parents=True)
        for name in generation.EXPECTED_FILES:
            (staged / name).write_text(f"next {name}\n", encoding="utf-8")
        self.after = generation.snapshot(staged)
        safe_files.atomic_json(pending / "ready.json", {"previous": self.before, "next": self.after})
        return pending

    def test_success_publishes_complete_set_and_retains_previous(self):
        self.generate()
        self.assertNotEqual(generation.snapshot(self.output), self.before)
        archives = list(self.work.glob("generation-complete-*"))
        self.assertEqual(len(archives), 1)
        self.assertEqual(generation.snapshot(archives[0] / "previous"), self.before)
        self.assertEqual(self.source.read_bytes(), b"synthetic source")
        self.assertEqual((self.output / "assets.go").read_text(), "original assets.go\n")
        self.assertFalse((self.work / "generation-pending").exists())
        self.assertEqual(json.loads((self.output / "overlays.json").read_text()), generation.catalog())
        for index, distance in enumerate(generation.DISTANCES, 1):
            self.assertIn(f"\n[{index}/5] {distance} NM: generation started.", self.messages.getvalue())
            self.assertIn(f"[{index}/5] {distance} NM: complete in", self.messages.getvalue())
        self.assertIn("All 5 overlays generated and validated in", self.messages.getvalue())

    def test_actual_builder_and_validator_publish_tiny_synthetic_land_archive(self):
        shapefiles = self.root / "synthetic-land"
        shapefiles.mkdir()
        dataset = ogr.GetDriverByName("ESRI Shapefile").CreateDataSource(str(shapefiles))
        reference = coastal.spatial_reference_epsg(4326)
        layer = dataset.CreateLayer("land_polygons", reference, ogr.wkbPolygon)
        # Synthetic rectangles cover the validator's two fixed land samples only.
        for bounds in ((16.435, 43.505, 16.445, 43.515),
                       (15.298, 43.794, 15.301, 43.797)):
            feature = ogr.Feature(layer.GetLayerDefn())
            feature.SetGeometry(coastal.rectangle_geometry(bounds, reference))
            layer.CreateFeature(feature)
        feature = layer = dataset = None
        with zipfile.ZipFile(self.source, "w") as archive:
            for path in sorted(shapefiles.iterdir()):
                archive.write(path, path.name)
        original_source = self.source.read_bytes()
        with redirect_stdout(self.messages), redirect_stderr(self.messages):
            generation.run_generation(self.root, "synthetic snapshot")
        self.assertEqual(self.source.read_bytes(), original_source)
        for distance in generation.DISTANCES:
            metadata = json.loads((self.output / generation.metadata_name(distance)).read_text())
            self.assertEqual(metadata["source_features"], 2)
            self.assertEqual(metadata["validation"]["grid_mismatches"], 0)
            self.assertEqual(metadata["validation"]["land_samples"], 2)
            self.assertGreater(metadata["validation"]["grid_points_checked"], 250)
            self.assertEqual(metadata["buffer_metres"], distance * 1852)
        archive = next(self.work.glob("generation-complete-*"))
        self.assertEqual(generation.snapshot(archive / "previous"), self.before)

    def test_generation_failure_and_keyboard_interrupt_preserve_published_set(self):
        for failure in (OSError("synthetic disk failure"), KeyboardInterrupt()):
            with self.subTest(failure=type(failure).__name__):
                pending = self.work / "generation-pending"
                if pending.exists():
                    pending.rename(self.work / "earlier-failure")
                with self.assertRaises(type(failure)):
                    self.generate(build=lambda _argv: (_ for _ in ()).throw(failure))
                self.assertEqual(generation.snapshot(self.output), self.before)
                self.assertFalse((pending / "ready.json").exists())
                with self.assertRaises(FileNotFoundError):
                    generation.publish(self.output, pending)

    def test_validation_failure_never_publishes_even_one_band(self):
        with self.assertRaisesRegex(ValueError, "synthetic validation"):
            self.generate(validate=lambda _argv: (_ for _ in ()).throw(ValueError("synthetic validation")))
        self.assertEqual(generation.snapshot(self.output), self.before)

    def test_set_validation_rejects_missing_source_validation(self):
        with self.assertRaises(KeyError):
            self.generate(validate=lambda _argv: None)
        self.assertEqual(generation.snapshot(self.output), self.before)

    def test_source_mutation_prevents_publication(self):
        def changed(argv):
            self.validate(argv)
            self.source.write_bytes(b"changed synthetic source")
        with self.assertRaisesRegex(ValueError, "source changed"):
            self.generate(validate=changed)
        self.assertEqual(generation.snapshot(self.output), self.before)

    def test_publish_resumes_every_directory_rename_interruption(self):
        for failed_call in (1, 2, 3):
            with self.subTest(failed_call=failed_call), tempfile.TemporaryDirectory() as temporary:
                root = Path(temporary)
                output, pending = root / "generated", root / "pending"
                output.mkdir()
                (pending / "next").mkdir(parents=True)
                for name in generation.EXPECTED_FILES:
                    (output / name).write_text("old")
                    (pending / "next" / name).write_text("new")
                before, after = generation.snapshot(output), generation.snapshot(pending / "next")
                safe_files.atomic_json(pending / "ready.json", {"previous": before, "next": after})
                real_rename = generation.rename_directory
                count = 0
                def interrupted(source, destination):
                    nonlocal count
                    count += 1
                    if count == failed_call:
                        raise KeyboardInterrupt()
                    real_rename(source, destination)
                with patch.object(generation, "rename_directory", side_effect=interrupted):
                    with self.assertRaises(KeyboardInterrupt):
                        generation.publish(output, pending)
                if output.exists():
                    self.assertIn(generation.snapshot(output), (before, after))
                with redirect_stdout(self.messages):
                    archive = generation.publish(output, pending)
                self.assertEqual(generation.snapshot(output), after)
                self.assertEqual(generation.snapshot(archive / "previous"), before)

    def test_interruption_after_rename_before_sync_can_resume(self):
        pending = self.ready()
        with patch.object(generation, "sync_directory", side_effect=OSError("synthetic fsync failure")):
            with self.assertRaises(OSError):
                generation.publish(self.output, pending)
        self.assertFalse(self.output.exists())
        with redirect_stdout(self.messages):
            generation.publish(self.output, pending)
        self.assertEqual(generation.snapshot(self.output), self.after)

    def test_killed_publisher_releases_lock_and_explicit_resume_finishes(self):
        pending = self.ready()
        process = multiprocessing.get_context("fork").Process(
            target=killed_publisher, args=(self.output, pending, self.work))
        process.start()
        try:
            process.join(timeout=5)
            self.assertEqual(process.exitcode, -signal.SIGKILL)
            self.assertFalse(self.output.exists())
            with generation.publication_lock(self.work), redirect_stdout(self.messages):
                archive = generation.publish(self.output, pending)
            self.assertEqual(generation.snapshot(self.output), self.after)
            self.assertEqual(generation.snapshot(archive / "previous"), self.before)
        finally:
            if process.is_alive():
                process.kill()
                process.join(timeout=5)
            process.close()

    def test_changed_staged_or_published_files_block_publication(self):
        pending = self.ready()
        original = (pending / "next/metadata.json").read_bytes()
        (pending / "next/metadata.json").write_text("tampered")
        with self.assertRaisesRegex(ValueError, "staged dataset changed"):
            generation.publish(self.output, pending)
        (pending / "next/metadata.json").write_bytes(original)
        (self.output / "metadata.json").write_text("user edit")
        with self.assertRaisesRegex(ValueError, "published dataset changed"):
            generation.publish(self.output, pending)
        self.assertEqual((self.output / "metadata.json").read_text(), "user edit")

    def test_journal_has_one_link_even_if_killed_before_directory_sync(self):
        pending = self.ready()
        journal = pending / "ready.json"
        hashes = json.loads(journal.read_text())
        journal.unlink()
        process = multiprocessing.get_context("fork").Process(
            target=kill_after_journal_rename, args=(pending, hashes))
        process.start()
        try:
            process.join(timeout=5)
            self.assertEqual(process.exitcode, -signal.SIGKILL)
            self.assertEqual(journal.stat().st_nlink, 1)
            with redirect_stdout(self.messages):
                generation.publish(self.output, pending)
            self.assertEqual(generation.snapshot(self.output), self.after)
        finally:
            if process.is_alive():
                process.kill()
                process.join()
            process.close()

    def test_download_preserves_source_and_records_verified_retrieval(self):
        raw = self.source.parent
        self.source.unlink()
        def fake_curl(command, check):
            self.assertTrue(check)
            self.assertIn("=https", command)
            partial = Path(command[command.index("--output") + 1])
            self.assertEqual(partial.parent.parent, raw)
            with zipfile.ZipFile(partial, "w") as archive:
                archive.writestr("land_polygons.shp", "fixture")
        with patch.object(download_data.subprocess, "run", side_effect=fake_curl) as curl, redirect_stdout(self.messages):
            download_data.download(raw)
            checksum = generation.digest(self.source)
            timestamp = download_data.retrieval_time(self.source, checksum)
            self.assertTrue(timestamp)
            os.utime(self.source, (1, 1))
            download_data.download(raw)
            curl.assert_called_once()
            self.assertEqual(download_data.retrieval_time(self.source, checksum), timestamp)
            self.source.write_bytes(b"changed")
            with self.assertRaisesRegex(ValueError, "does not match"):
                download_data.download(raw)

    def test_download_rejects_alias_lock_bad_archive_and_racing_destination(self):
        raw = self.source.parent
        self.assertIsNone(download_data.retrieval_time(self.source, generation.digest(self.source)))
        self.source.unlink()
        self.source.symlink_to(raw / "missing")
        with patch.object(download_data.subprocess, "run") as curl:
            with self.assertRaisesRegex(ValueError, "symlinks"):
                download_data.download(raw)
            self.source.unlink()
            descriptor = os.open(raw, os.O_RDONLY)
            try:
                fcntl.flock(descriptor, fcntl.LOCK_EX)
                with self.assertRaises(BlockingIOError):
                    download_data.download(raw)
            finally:
                os.close(descriptor)
            curl.assert_not_called()
            curl.side_effect = lambda cmd, check: Path(cmd[-2]).write_bytes(b"bad")
            with self.assertRaises(zipfile.BadZipFile):
                download_data.download(raw)
        self.assertFalse(list(raw.iterdir()))
        partial = raw / "partial"
        partial.write_bytes(b"new")
        self.source.write_bytes(b"existing")
        with self.assertRaises(FileExistsError):
            safe_files.publish_new(partial, self.source)
        self.assertEqual(self.source.read_bytes(), b"existing")

    def test_validation_helper_rejects_argument_overrides(self):
        scripts = self.root / "scripts"
        scripts.mkdir()
        helper = shutil.copy("./scripts/validate-data.sh", scripts)
        for args in (["--update-metadata"], ["6", "--update-metadata"], ["1", "--source", "other"], ["2"]):
            result = subprocess.run([helper, *args], cwd=self.root, capture_output=True, timeout=5)
            self.assertEqual(result.returncode, 2)

    def test_symlinked_output_and_extra_files_are_rejected(self):
        target = self.output / "metadata.json"
        target.unlink()
        target.symlink_to(self.source)
        with self.assertRaisesRegex(ValueError, "symlinks"):
            self.generate()
        self.assertEqual(self.source.read_bytes(), b"synthetic source")
        target.unlink()
        target.write_text("original metadata.json\n")
        (self.output / "unexpected.txt").write_text("user file")
        with self.assertRaisesRegex(ValueError, "exactly"):
            self.generate()

    def test_free_space_gate_prevents_staging(self):
        with patch.object(safe_files.shutil, "disk_usage", return_value=type("Usage", (), {"free": 0})()):
            with self.assertRaisesRegex(ValueError, "insufficient free space"):
                self.generate()
        self.assertFalse(self.work.exists())
        self.assertEqual(generation.snapshot(self.output), self.before)

    def test_unfinished_job_and_concurrent_writer_are_rejected(self):
        self.ready()
        with self.assertRaisesRegex(ValueError, "unfinished generation"):
            self.generate()
        with generation.publication_lock(self.work):
            with self.assertRaisesRegex(ValueError, "another GIS"):
                self.generate()

    def test_direct_builder_rejects_source_output_collision_before_loading(self):
        with patch.object(coastal, "load_land_geometry") as loader:
            with self.assertRaisesRegex(ValueError, "distinct"):
                coastal.main(["--source", str(self.source), "--output", str(self.source),
                              "--metadata", str(self.root / "metadata.json"), "--source-date", "synthetic"])
            loader.assert_not_called()
        self.assertEqual(self.source.read_bytes(), b"synthetic source")

    def test_atomic_write_failure_preserves_existing_metadata(self):
        path = self.output / "metadata.json"
        original = path.read_bytes()
        with patch.object(safe_files.json, "dump", side_effect=OSError("synthetic write failure")):
            with self.assertRaises(OSError):
                safe_files.atomic_json(path, {"new": True}, replace=True)
        self.assertEqual(path.read_bytes(), original)
        self.assertFalse(list(self.output.glob(".gis-write-*")))

    def test_standalone_writer_refuses_existing_destination_and_hardlink(self):
        with self.assertRaisesRegex(ValueError, "overwrite"):
            safe_files.atomic_json(self.output / "metadata.json", {})
        linked = self.root / "linked.json"
        os.link(self.source, linked)
        with self.assertRaisesRegex(ValueError, "regular file"):
            safe_files.preflight_outputs(self.source, [linked], replace=True)

    def test_symlinked_parent_and_parent_traversal_are_rejected(self):
        alias = self.root / "alias"
        alias.symlink_to(self.output, target_is_directory=True)
        with self.assertRaisesRegex(ValueError, "symlinks"):
            safe_files.atomic_json(alias / "new.json", {})
        with self.assertRaisesRegex(ValueError, "parent traversal"):
            safe_files.checked_path(alias / ".." / "new.json")


if __name__ == "__main__":
    unittest.main()
