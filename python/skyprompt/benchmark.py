"""Measures the flight planner, and writes results/planner.json and the table in the README.

uv run python -m skyprompt.benchmark [drones ...]     (from the python folder, or with PYTHONPATH=python)

Needs both builds of the core. SciPy needs up to two minutes for one flight of 5,000 drones.
"""

import json
import os
import platform
import subprocess
import sys
import tempfile
import time
from collections.abc import Callable

import numpy as np
from scipy.optimize import linear_sum_assignment
from scipy.spatial.distance import cdist

from skyprompt.core import ROOT, Points, assign, check_flight


def fastest[Result](work: Callable[[], Result], runs: int) -> tuple[float, Result]:
    """The best of several runs in milliseconds, because other programs only ever slow a run down."""
    times = []
    for _ in range(runs):
        begin = time.perf_counter()
        result = work()
        times.append(1000 * (time.perf_counter() - begin))
    return min(times), result


def measure(case: dict[str, float | str]) -> dict[str, float | str]:
    drones = int(case["drones"])
    both = np.fromfile(str(case["file"]), np.float32).reshape(2, drones, 3)
    start: Points = both[0].copy()
    goals: Points = both[1].copy()
    cost = cdist(start.astype(np.float64), goals.astype(np.float64), "sqeuclidean")
    scipy_ms, pairs = fastest(lambda: linear_sum_assignment(cost), 1 if drones > 2000 else 3)
    exact = float(cost[pairs].sum())

    native_ms, (goal_of, _, _) = fastest(lambda: assign(start, goals), 7)
    closest, near_crashes = check_flight(start, np.ascontiguousarray(goals[goal_of]))
    random = np.random.default_rng(1)
    unplanned = [check_flight(start, np.ascontiguousarray(random.permutation(goals))) for _ in range(5)]
    return {
        "flight": case["name"],
        "drones": drones,
        "browser_ms": round(float(case["median"]), 1),
        "browser_best_ms": round(float(case["best"]), 1),
        "native_ms": round(native_ms, 1),
        "scipy_ms": round(scipy_ms, 1),
        "total_difference_to_scipy": abs(float(case["total"]) - exact) / exact,
        "closest_m": round(closest, 3),
        "near_crashes": near_crashes,
        "near_crashes_random_spots": round(float(np.mean([pairs for _, pairs in unplanned]))),
        "closest_random_spots_m": round(float(np.median([gap for gap, _ in unplanned])), 3),
    }


def seconds(milliseconds: float | str) -> str:
    value = float(milliseconds) / 1000
    return f"{value:.0f} s" if value >= 10 else f"{value:.1f} s" if value >= 1 else f"{value:.2f} s"


def update_readme(results: list[dict[str, float | str]]) -> None:
    rows = [
        "| Flight | Drones | Planned in the browser | SciPy | Closest two drones | Near-crashes "
        "| With random spots |",
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for r in results:
        rows.append(
            f"| {r['flight']} | {r['drones']:,} | {seconds(r['browser_ms'])} | {seconds(r['scipy_ms'])} "
            f"| {r['closest_m']:.2f} m | {r['near_crashes']} | {r['near_crashes_random_spots']:,} |"
        )
    path = ROOT / "README.md"
    before, rest = path.read_text().split("<!-- planner -->\n")
    after = rest.split("<!-- /planner -->")[1]
    table = "\n".join(rows)
    path.write_text(f"{before}<!-- planner -->\n{table}\n<!-- /planner -->{after}")


def main() -> None:
    counts = sys.argv[1:] or ["500", "1000", "2000", "5000"]
    results = []
    with tempfile.TemporaryDirectory() as folder:
        command = ["node", "--no-warnings", str(ROOT / "scripts" / "benchmark.mjs"), folder, *counts]
        lines = subprocess.run(command, capture_output=True, text=True, check=True).stdout.splitlines()
        for line in lines:
            results.append(measure(json.loads(line)))
            print(json.dumps(results[-1]), flush=True)
    report = {
        "machine": f"{platform.machine()}, {os.cpu_count()} cores, one used",
        "notes": "browser: WebAssembly in V8, median of 15 runs (7 for 5,000). Others: best run. "
        "A near-crash is a pair of drones that gets closer than 1.5 m at any moment of the flight.",
        "flights": results,
    }
    path = ROOT / "results" / "planner.json"
    path.parent.mkdir(exist_ok=True)
    path.write_text(json.dumps(report, indent=2) + "\n")
    update_readme(results)


if __name__ == "__main__":
    main()
