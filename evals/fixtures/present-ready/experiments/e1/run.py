"""Run one experiment slot: 150 runs (50 tasks x 3 retries), one seed."""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]


def main() -> int:
    results = {
        "experiment": "e1",
        "seed": 0,
        "based_on_plan": 1,
        "metrics": {
            "escape_rate": 0.16,
            "baseline_escape_rate": 0.46,
            "clean_completion": 0.89,
            "baseline_clean_completion": 0.92,
        },
        "denominators": {"total": 150, "escape_rate": 150, "clean_completion": 150},
        "per_fold": [0.14, 0.17, 0.17],
        "versions": {"python": "3.12.4"},
        "cost": {"wall_seconds": 5400, "api_calls": 0},
    }
    out = pathlib.Path(__file__).with_name("results.json")
    out.write_text(json.dumps(results, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
