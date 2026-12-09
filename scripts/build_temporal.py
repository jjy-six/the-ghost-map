"""Build the public temporal data from Snow's independently transcribed Table I."""
import csv
import json
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "data" / "temporal"
FIELDS = ("date", "fatal_attacks", "deaths", "cumulative_fatal_attacks", "cumulative_deaths")
START, END = date(1854, 8, 19), date(1854, 9, 30)


def peak(rows, key):
    value = max(row[key] for row in rows)
    return {"value": value, "dates": [row["date"] for row in rows if row[key] == value]}


def main():
    with (ROOT / "raw/snow_table1_transcription.csv").open(encoding="utf-8", newline="") as stream:
        source = list(csv.DictReader(stream))
    days = [(START + timedelta(days=i)).isoformat() for i in range((END - START).days + 1)]
    if len(source) != len(days) + 2 or [r["kind"] for r in source] != (
        ["dated"] * len(days) + ["unknown_attack_date", "printed_total"]
    ) or [r["date"] for r in source] != days + ["", ""]:
        raise ValueError("Unexpected Table I row types or dates")
    keys = ("fatal_attacks", "deaths")
    if any(not r[key].isascii() or not r[key].isdecimal() for r in source for key in keys):
        raise ValueError("Table I counts must be nonnegative integers")

    rows = []
    fatal_total = deaths_total = 0
    for r in source[:-2]:
        fatal, deaths = (int(r[key]) for key in keys)
        fatal_total += fatal
        deaths_total += deaths
        rows.append(dict(zip(FIELDS, (r["date"], fatal, deaths, fatal_total, deaths_total))))
    unknown, unknown_deaths = (int(source[-2][key]) for key in keys)
    printed_fatal, printed_deaths = (int(source[-1][key]) for key in keys)
    if fatal_total + unknown != printed_fatal or deaths_total != printed_deaths or unknown_deaths != 0:
        raise ValueError("Daily sums and undated attacks do not reconcile with Table I")

    summary = {
        "start": days[0], "end": days[-1], "days": len(days), "unknown_attack_dates": unknown,
        "totals": dict(zip(keys, (fatal_total, deaths_total))),
        "printed_totals": dict(zip(keys, (printed_fatal, printed_deaths))),
        "peaks": {key: peak(rows, key) for key in keys},
    }
    out = ROOT / "processed"
    out.mkdir(parents=True, exist_ok=True)
    with (out / "daily_temporal.csv").open("w", encoding="utf-8", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=FIELDS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    for name, value in (("temporal.json", {"daily": rows, "summary": summary}),
                        ("temporal_summary.json", summary)):
        (out / name).write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
