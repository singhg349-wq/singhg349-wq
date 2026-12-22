"""Build docs/globe.js from the TrendTrace annual temperature grid.

usage: python3 tools/build_globe.py path/to/earth-trend-detective

Each sample is one 1-degree cell. Rows are 2 degrees apart and the number of
samples in a row shrinks with cos(latitude), so dots are evenly spread.
Values are Sen's slopes in thousandths of a degree C per decade, 1980-2025.
"""
import json
import math
import sys
from pathlib import Path

grid = Path(sys.argv[1]) / "data/artifacts/grid"
STEP = 2
FILL = -32768


def load(var):
    cells = {}
    for f in (grid / var / "ANN").glob("*.json"):
        for key, cell in json.loads(f.read_text())["cells"].items():
            _, lat, lon = key.split("_")
            if cell["s"] != FILL:
                cells[(math.floor(float(lat)), math.floor(float(lon)))] = cell["s"]
    return cells


temp, soil = load("t2m"), load("sm")
rows, land = [], []
for lat in range(-89, 90, STEP):
    n = max(1, round(360 / STEP * math.cos(math.radians(lat + 0.5))))
    r, m = [], ""
    for i in range(n):
        lon = math.floor(-180 + (i + 0.5) * 360 / n)
        r.append(temp[(lat, lon)])
        m += "1" if (lat, lon) in soil or lat < -72 else "0"
    rows.append(r)
    land.append(m)

out = Path(__file__).parent.parent / "docs/globe.js"
data = {"lat0": -88.5, "step": STEP, "rows": rows, "land": land, "home": temp[(53, -114)]}
out.write_text("const GLOBE=" + json.dumps(data, separators=(",", ":")) + ";\n")
flat = sorted(v for r in rows for v in r)
print(len(flat), "points;", [flat[int(len(flat) * q)] for q in (0, .01, .1, .25, .5, .75, .9, .99)], flat[-1], "home", data["home"], out.stat().st_size, "bytes")
