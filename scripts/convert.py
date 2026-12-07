"""Convert the official SnowData 1.0.0 R tables to RFC 7946 GeoJSON."""
import argparse
import hashlib
import io
import json
import math
from pathlib import Path
import tarfile
from urllib.request import urlopen

from pyproj import Transformer
from rdata import read_rda

URL = "https://cran.r-project.org/src/contrib/SnowData_1.0.0.tar.gz"
SOURCE_SHA256 = "c4a5b056393e4f3d665d7ee27ec60b483eb7954fdf6517b3412fce8503aa30aa"
ROOT = Path(__file__).resolve().parents[1]
SCHEMA = {
    "deaths": ("cholera_cases", 317, ("id", "Count", "Angle", "Easting", "Northing")),
    "pumps": ("pump_locations", 13, ("id", "Easting", "Northing")),
    "streets": ("streets", 436, ("id", "dist", "start_point", "end_point",
        "start_coord_east", "start_coord_north", "end_coord_east", "end_coord_north")),
}
TRANSFORM = Transformer.from_crs(27700, 4326, always_xy=True, allow_ballpark=False)


def coordinates(east, north):
    lon, lat = TRANSFORM.transform(east, north, errcheck=True)
    if not (-0.16 < lon < -0.11 and 51.49 < lat < 51.53):
        raise ValueError(f"Unexpected Soho coordinate: {lon}, {lat}")
    return [round(lon, 8), round(lat, 8)]


def number(value):
    scalar = float(value)
    if not math.isfinite(scalar):
        raise ValueError("Non-finite source attribute")
    return int(scalar) if scalar.is_integer() else scalar


def validate(name, collection):
    features = collection["features"]
    if len(features) != SCHEMA[name][1] or len({f["properties"]["id"] for f in features}) != len(features):
        raise ValueError(f"Unexpected record count or repeated IDs: {name}")
    for f in features:
        geom = f["geometry"]
        if name == "streets" and geom is None:
            props = f["properties"]
            if any(props[f"start_coord_{axis}"] != props[f"end_coord_{axis}"] for axis in ("east", "north")):
                raise ValueError("Null geometry with distinct source endpoints")
            continue
        expected = "LineString" if name == "streets" else "Point"
        xy = geom["coordinates"]
        points = xy if expected == "LineString" else [xy]
        if geom["type"] != expected or (expected == "LineString" and (len(xy) != 2 or xy[0] == xy[1])):
            raise ValueError(f"Invalid {name} geometry: {f['properties']['id']}")
        if not all(-0.16 < lon < -0.11 and 51.49 < lat < 51.53 for lon, lat in points):
            raise ValueError(f"Invalid coordinate in {name}")
    if name == "deaths":
        weights = [f["properties"]["Count"] for f in features]
        if any(type(n) is not int or n < 1 for n in weights) or (min(weights), max(weights), sum(weights)) != (1, 18, 573):
            raise ValueError("Unexpected death weights")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, help="Use a local copy of the official source tar.gz")
    args = parser.parse_args()
    if args.archive:
        source = args.archive.read_bytes()
    else:
        with urlopen(URL, timeout=40) as response:
            source = response.read()
    digest = hashlib.sha256(source).hexdigest()
    if digest != SOURCE_SHA256:
        raise ValueError(f"Unexpected SnowData archive SHA-256: {digest}")
    print("Source SHA-256:", digest)
    exports = {}
    with tarfile.open(fileobj=io.BytesIO(source)) as archive:
        description = archive.extractfile("SnowData/DESCRIPTION").read().decode()
        if "Version: 1.0.0\n" not in description or "License: GPL-3\n" not in description:
            raise ValueError("Unexpected package version or license")
        for name, (table, _, fields) in SCHEMA.items():
            with archive.extractfile(f"SnowData/data/{table}.rda") as member:
                frame = read_rda(io.BytesIO(member.read()))[table]
            if tuple(frame.columns) != fields:
                raise ValueError(f"Schema changed: {table}: {list(frame.columns)}")
            features = []
            for row in frame.itertuples(index=False, name=None):
                props = dict(zip(fields, map(number, row)))
                if name == "streets":
                    xy = [coordinates(props[f"{end}_coord_east"], props[f"{end}_coord_north"])
                          for end in ("start", "end")]
                    kind = "LineString"
                else:
                    xy = coordinates(props["Easting"], props["Northing"])
                    kind = "Point"
                geom = None if kind == "LineString" and xy[0] == xy[1] else {"type": kind, "coordinates": xy}
                features.append({"type": "Feature", "id": props["id"], "properties": props, "geometry": geom})
            exports[name] = {"type": "FeatureCollection", "features": features}
            validate(name, exports[name])
    for name, collection in exports.items():
        target = ROOT / "data" / f"{name}.geojson"
        staged = target.with_suffix(".tmp")
        staged.write_text(json.dumps(collection, separators=(",", ":"), allow_nan=False) + "\n", encoding="utf8")
        validate(name, json.loads(staged.read_text(encoding="utf8")))
        staged.replace(target)
        print(name, len(collection["features"]),
              "null geometry IDs:", [f["id"] for f in collection["features"] if f["geometry"] is None])
    print(TRANSFORM.get_last_used_operation().description, "| Count: 573 (1–18)")


if __name__ == "__main__":
    main()
