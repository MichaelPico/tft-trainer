"""Download champion icons from TFT Academy for every champion in data/champions.json.

Usage (from repo root):
    python scripts/download_champion_icons.py [--force]

Icons are saved to assets/champions/<apiName>.webp. Existing files are skipped
unless --force is passed.
"""

import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHAMPIONS_FILE = ROOT / "data" / "champions.json"
OUT_DIR = ROOT / "assets" / "champions"
URL_TEMPLATE = "https://assets.tftacademy.com/champions/champion_icons/{api_name}.webp"
HEADERS = {"User-Agent": "Mozilla/5.0 (champion-icon-downloader)"}


def main() -> int:
    force = "--force" in sys.argv[1:]

    with CHAMPIONS_FILE.open(encoding="utf-8") as f:
        data = json.load(f)
    champions = data["champions"] if isinstance(data, dict) else data

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    downloaded, skipped, failed, missing = 0, 0, [], []
    for champ in champions:
        api_name = champ.get("apiName")
        if not api_name:
            continue

        dest = OUT_DIR / f"{api_name}.webp"
        if dest.exists() and not force:
            skipped += 1
            continue

        url = URL_TEMPLATE.format(api_name=api_name)
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=30) as resp:
                dest.write_bytes(resp.read())
            downloaded += 1
            print(f"OK    {api_name}")
        except urllib.error.HTTPError as e:
            if e.code == 404:
                missing.append(api_name)
                print(f"404   {api_name} (no icon on tftacademy)")
            else:
                failed.append(api_name)
                print(f"FAIL  {api_name}: {e}")
        except (urllib.error.URLError, TimeoutError) as e:
            failed.append(api_name)
            print(f"FAIL  {api_name}: {e}")
        time.sleep(0.1)  # be polite to the CDN

    print(
        f"\nDownloaded: {downloaded}  Skipped: {skipped}  "
        f"Not available: {len(missing)}  Failed: {len(failed)}"
    )
    if missing:
        print("Not available:", ", ".join(missing))
    if failed:
        print("Failed:", ", ".join(failed))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
