"""Download stat icons (AD, AP, AS, ...) from the League of Legends wiki.

Usage (from repo root):
    python scripts/download_stat_icons.py [--force]

Icons are saved to assets/stats/<statKey>.png, using the stat keys from
data/items.json and data/champions.json (ad, ap, as, hp, ...).
"""

import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "stats"
URL_TEMPLATE = "https://wiki.leagueoflegends.com/en-us/Special:FilePath/{file}"
# The wiki blocks browser-like user agents from scripts; use a plain bot-style one.
HEADERS = {"User-Agent": "stat-icon-downloader/1.0"}

# stat key -> wiki file name
STAT_FILES = {
    "ad": "Attack_damage_icon.png",
    "ap": "Ability_power_icon.png",
    "as": "Attack_speed_icon.png",
    "hp": "Health_icon.png",
    "ar": "Armor_icon.png",
    "mr": "Magic_resistance_icon.png",
    "crit": "Critical_strike_chance_icon.png",
    "mana": "Mana_icon.png",
    "manaRegen": "Mana_regeneration_icon.png",
    "ov": "Omnivamp_icon.png",
    "dr": "Damage_reduction_icon.png",
}


def main() -> int:
    force = "--force" in sys.argv[1:]
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    failed = []

    for key, file in STAT_FILES.items():
        dest = OUT_DIR / f"{key}.png"
        if dest.exists() and not force:
            print(f"SKIP  {key}")
            continue
        url = URL_TEMPLATE.format(file=urllib.parse.quote(file))
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=30) as resp:
                dest.write_bytes(resp.read())
            print(f"OK    {key} <- {file}")
        except (urllib.error.URLError, TimeoutError) as e:
            failed.append(key)
            print(f"FAIL  {key} ({file}): {e}")

    if failed:
        print("Failed:", ", ".join(failed))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
