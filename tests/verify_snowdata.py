import io
import json
import tarfile
from hashlib import sha256
from pathlib import Path
from warnings import catch_warnings, filterwarnings

from rdata import read_rda

DATA = Path(__file__).resolve().parents[1] / "data"
TABLES = {"deaths": ("cholera_cases", 317, "Point"),
          "pumps": ("pump_locations", 13, "Point"),
          "streets": ("streets", 436, "LineString")}

def main():
    source = DATA / "source/SnowData_1.0.0.tar.gz"
    assert sha256(source.read_bytes()).hexdigest() == (
        "c4a5b056393e4f3d665d7ee27ec60b483eb7954fdf6517b3412fce8503aa30aa")
    with tarfile.open(source) as archive:
        for name, (table, size, kind) in TABLES.items():
            features = json.loads((DATA / f"{name}.geojson").read_bytes())["features"]
            with catch_warnings():
                filterwarnings("ignore", message="Missing constructor for R class.*")
                frame = read_rda(io.BytesIO(archive.extractfile(f"SnowData/data/{table}.rda").read()))[table]
            rows = {int(row[0]): dict(zip(frame.columns, map(float, row)))
                    for row in frame.itertuples(index=False, name=None)}
            assert len(features) == len(rows) == len({f["id"] for f in features}) == size
            assert all(f["properties"] == rows[f["id"]] for f in features)
            assert [f["id"] for f in features if f["geometry"] is None] == ([425] if name == "streets" else [])
            assert all(f["geometry"]["type"] == kind for f in features if f["geometry"])
            if name == "deaths":
                weights = [f["properties"]["Count"] for f in features]
                assert (sum(weights), min(weights), max(weights)) == (573, 1, 18)
    print("PASS: SnowData source, 317 locations / 573 deaths / 13 pumps / 436 roads / 435 lines")

if __name__ == "__main__":
    main()
