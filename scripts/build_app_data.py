"""Build slim copies of the data files with only the fields the app uses.

Usage (from repo root):
    python scripts/build_app_data.py

Reads data/{items,champions,traits,unlocks}.json (left untouched) and writes
data/app/{items,champions,traits}.json, which is what the app imports.
Unlock conditions are joined into each champion as "unlocks" (list of strings).
Re-run it whenever the source data changes.
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data"
OUT = SRC / "app"

FIELDS = {
    "items": ["apiName", "name", "type", "description", "composition", "stats"],
    "champions": ["apiName", "name", "cost", "role", "abilityName", "ability", "traits"],
    "traits": ["apiName", "id", "name", "type", "description", "effects", "breakpoints"],
}


def clean_trait(t: dict) -> None:
    """Drop source-data placeholders: breakpoints <= 0 (e.g. Beach Pop's [0]) and effect
    lines that are empty or say "Placeholder" (Beach Pop's "Placeholder so validation...")."""
    t["breakpoints"] = [b for b in t["breakpoints"] if b > 0]
    t["effects"] = [e for e in t["effects"] if e.strip() and "placeholder" not in e.lower()]


def read(key: str) -> list[dict]:
    return json.loads((SRC / f"{key}.json").read_text(encoding="utf-8-sig"))[key]


def main() -> None:
    OUT.mkdir(exist_ok=True)

    # unlocks.json rows point at a champion by its id: join them as champion.unlocks.
    unlocks: dict[str, list[str]] = {}
    for u in read("unlocks"):
        unlocks.setdefault(u["champion"], []).append(u["description"])

    for key, fields in FIELDS.items():
        src = SRC / f"{key}.json"
        rows = read(key)
        slim = [{f: row.get(f) for f in fields} for row in rows]
        if key == "champions":
            for row, s in zip(rows, slim):
                s["unlocks"] = unlocks.get(row["id"], [])
        if key == "traits":
            for s in slim:
                clean_trait(s)
        dest = OUT / f"{key}.json"
        dest.write_text(
            json.dumps({key: slim}, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
        print(f"{key}: {len(slim)} rows, {src.stat().st_size // 1024} KB -> {dest.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
