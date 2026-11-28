#!/usr/bin/env python3
import argparse
import json
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "extension"
DIST = ROOT / "dist"


def prepare_chrome(folder, manifest):
    chrome_files = ROOT / "browsers" / "chrome"
    shutil.copy2(chrome_files / "player-bridge.js", folder)
    icons = {}
    for size in (16, 32, 48, 128):
        icon = f"icon-{size}.png"
        shutil.copy2(chrome_files / icon, folder)
        icons[str(size)] = icon

    manifest.pop("browser_specific_settings")
    manifest["minimum_chrome_version"] = "111"
    manifest["background"] = {"service_worker": "background.js"}
    manifest["icons"] = icons
    manifest["action"]["default_icon"] = {size: icons[size] for size in ("16", "32")}

    content = manifest["content_scripts"][0]
    content["js"].remove("player-metadata.js")
    manifest["content_scripts"].insert(0, {
        "matches": content["matches"],
        "js": ["player-metadata.js", "player-bridge.js"],
        "run_at": "document_start",
        "world": "MAIN",
    })
    (folder / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def build(browser):
    DIST.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=DIST) as staging:
        staging = Path(staging)
        folder = staging / browser
        shutil.copytree(SOURCE, folder, ignore=shutil.ignore_patterns(".*"))
        manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
        if browser == "chrome":
            prepare_chrome(folder, manifest)

        archive = staging / f"youtube-tracker-{browser}-{manifest['version']}.zip"
        with ZipFile(archive, "w", ZIP_DEFLATED) as package:
            for file in sorted(folder.rglob("*")):
                if file.is_file():
                    package.write(file, file.relative_to(folder))

        output = DIST / browser
        if output.exists():
            shutil.rmtree(output)
        folder.rename(output)
        archive.replace(DIST / archive.name)
        print(f"dist/{browser}/  dist/{archive.name}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Prepara Tiempo en YouTube para cada navegador.")
    parser.add_argument("browser", nargs="?", choices=("chrome", "firefox", "all"), default="all")
    selected = parser.parse_args().browser
    for browser in ("chrome", "firefox") if selected == "all" else (selected,):
        build(browser)
