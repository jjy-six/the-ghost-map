"""Check all dates and counts against the Phase 5E.1 Table I audit reference."""
import csv
import json
from datetime import date, timedelta
from itertools import accumulate
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "data/temporal"
DATES = [(date(1854, 8, 19) + timedelta(days=i)).isoformat() for i in range(43)]
FATAL = (1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 8, 56, 143, 116, 54, 46, 36, 20, 28, 12, 11, 5, 5, 1, 3, 0, 1, 4, 2, 3, 0, 0, 2, 1, 1, 1, 1, 1, 1, 0, 0, 0)
DEATHS = (1, 0, 2, 0, 0, 2, 0, 0, 1, 0, 1, 2, 3, 70, 127, 76, 71, 45, 37, 32, 30, 24, 18, 15, 6, 13, 6, 8, 6, 5, 2, 3, 0, 0, 2, 3, 0, 0, 2, 0, 2, 1, 0)


def read_csv(relative):
    with (ROOT / relative).open(encoding="utf-8", newline="") as stream:
        return list(csv.DictReader(stream))


def read_json(relative):
    return json.loads((ROOT / relative).read_text(encoding="utf-8"))


def main():
    raw = read_csv("raw/snow_table1_transcription.csv")
    assert [(r["kind"], r["date"], int(r["fatal_attacks"]), int(r["deaths"])) for r in raw] == [
        ("dated", day, fatal, deaths) for day, fatal, deaths in zip(DATES, FATAL, DEATHS)
    ] + [("unknown_attack_date", "", 45, 0), ("printed_total", "", 616, 616)]
    payload = read_json("processed/temporal.json")
    csv_rows = [{"date": row["date"], **{key: int(value) for key, value in row.items() if key != "date"}}
                for row in read_csv("processed/daily_temporal.csv")]
    assert payload["daily"] == csv_rows
    assert [r["date"] for r in csv_rows] == DATES
    assert len(set(DATES)) == 43 and DATES[-1] == "1854-09-30"
    for key, expected in (("fatal_attacks", FATAL), ("deaths", DEATHS)):
        assert [r[key] for r in csv_rows] == list(expected)
        cumulative = [r["cumulative_" + key] for r in csv_rows]
        assert cumulative == sorted(cumulative) == list(accumulate(expected))
    summary = read_json("processed/temporal_summary.json")
    assert summary == payload["summary"] == {
        "start": "1854-08-19", "end": "1854-09-30", "days": 43, "unknown_attack_dates": 45,
        "totals": {"fatal_attacks": 571, "deaths": 616}, "printed_totals": {"fatal_attacks": 616, "deaths": 616},
        "peaks": {"fatal_attacks": {"dates": ["1854-09-01"], "value": 143},
                  "deaths": {"dates": ["1854-09-02"], "value": 127}},
    }
    print("PASS: 43 Table I dates, every count and cumulative value, both peaks and undated row")


if __name__ == "__main__":
    main()
