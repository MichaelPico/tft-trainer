"""Download trait icons from TFT Academy for every trait in data/traits.json.

Usage (from repo root):
    python scripts/download_trait_icons.py [--force]

Icons are saved to assets/traits/<apiName>.webp. Existing files are skipped
unless --force is passed. Traits with no icon on TFT Academy (404) are reported
as "not available" rather than failures.
"""

import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TRAITS_FILE = ROOT / "data" / "traits.json"
OUT_DIR = ROOT / "assets" / "traits"
URL_TEMPLATE = "https://assets.tftacademy.com/traits/{api_name}.webp"
HEADERS = {"User-Agent": "Mozilla/5.0 (trait-icon-downloader)"}


def load_traits() -> list[dict]:
    text = TRAITS_FILE.read_text(encoding="utf-8-sig")
    if not text.strip():
        sys.exit(f"{TRAITS_FILE} is empty - save the file and try again.")
    data = json.loads(text)
    # Supports {"<id>": {...}}, {"traits": [...]}, or a bare list.
    if isinstance(data, dict) and isinstance(data.get("traits"), list):
        return data["traits"]
    if isinstance(data, dict):
        return list(data.values())
    return data


def main() -> int:
    force = "--force" in sys.argv[1:]
    traits = load_traits()

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    downloaded, skipped, failed, missing = 0, 0, [], []
    for trait in traits:
        api_name = trait.get("apiName")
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
