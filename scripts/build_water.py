"""Build reproducible 13-pump analyses from the public SnowData GeoJSON."""
import csv
import json
import math
from pathlib import Path

import numpy as np
from pyproj import Transformer
from scipy.spatial.distance import cdist, pdist
from shapely import MultiPoint, Point, box, voronoi_polygons
from shapely.geometry import LineString, mapping
from shapely.geometry.polygon import orient
from shapely.ops import transform, unary_union

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data/water"
BROAD_ID = 9  # See data/water/README.md for independent historical evidence.
TIE_M = 1e-8
WGS = Transformer.from_crs(27700, 4326, always_xy=True, allow_ballpark=False)


def read(name):
    return json.loads((ROOT / f"data/{name}.geojson").read_text(encoding="utf8"))["features"]


def csv_file(name, rows):
    with (OUT / name).open("w", encoding="utf8", newline="") as stream:
        writer = csv.DictWriter(stream, rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)


def json_file(name, data):
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")


def collection(items):
    return {"type": "FeatureCollection", "features": items}


def feature(shape, props):
    if shape.geom_type == "Polygon":
        shape = orient(shape, sign=1)
    return {"type": "Feature", "properties": props, "geometry": mapping(transform(WGS.transform, shape))}


def stats(values, weights):
    expanded = np.repeat(values, weights)
    return dict(mean=float(values.mean()), median=float(np.median(values)),
                weighted_mean=float(np.average(values, weights=weights)),
                weighted_median=float(np.median(expanded)))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    deaths, pumps = (sorted(read(key), key=lambda f: f["properties"]["id"]) for key in ("deaths", "pumps"))
    ids = np.array([f["properties"]["id"] for f in pumps])
    weights = np.array([f["properties"]["Count"] for f in deaths])
    assert len(deaths) == 317 and weights.sum() == 573 and len(ids) == len(set(ids)) == 13

    def coordinates(features):
        assert all(f["geometry"]["type"] == "Point" for f in features)
        xy = np.array([(f["properties"]["Easting"], f["properties"]["Northing"]) for f in features])
        assert np.isfinite(xy).all()
        np.testing.assert_allclose(np.column_stack(WGS.transform(*xy.T)),
                                   [f["geometry"]["coordinates"] for f in features], atol=6e-9, rtol=0)
        return xy

    source, sites = coordinates(deaths), coordinates(pumps)
    assert len(np.unique(sites, axis=0)) == 13
    assert len({f["properties"]["id"] for f in deaths}) == 317
    distances = cdist(source, sites)
    rows = np.arange(len(deaths))

    # Columns are sorted by source ID. Pick the first column within tolerance of the minimum.
    minima = distances.min(axis=1)
    ties = (distances <= minima[:, None] + TIE_M)
    nearest = ties.argmax(axis=1)
    remaining = distances.copy()
    remaining[rows, nearest] = np.inf
    second = (remaining <= remaining.min(axis=1)[:, None] + TIE_M).argmax(axis=1)
    nearest_m, second_m = distances[rows, nearest], distances[rows, second]
    bcol = list(ids).index(BROAD_ID)
    quantiles = np.quantile(nearest_m, [.25, .5, .75, .9])
    radii = sorted({int(25 * round(r/25)) for r in quantiles})

    def totals(mask):
        n, w = int(mask.sum()), int(weights[mask].sum())
        return {"places": n, "deaths": w, "places_pct": 100*n/len(deaths), "deaths_pct": 100*w/int(weights.sum())}

    def label(i):
        return "Broad Street 水泵" if i == BROAD_ID else f"水泵 {i}"

    matrix, detail = [], []
    for k, f in enumerate(deaths):
        id_ = f["properties"]["id"]
        d = distances[k]
        record = {"id": id_, "Count": int(weights[k]), "nearest_id": int(ids[nearest[k]]),
                  "nearest_m": float(nearest_m[k]), "second_id": int(ids[second[k]]),
                  "second_m": float(second_m[k]), "gap_m": float(max(0, second_m[k]-nearest_m[k])),
                  "tied_nearest": int(ties[k].sum()), "broad_street_m": float(d[bcol])}
        matrix.append({"id": id_, "Count": int(weights[k]), **{f"pump_{i}_m": float(v) for i,v in zip(ids,d)}})
        detail.append(record)
    csv_file("distance_matrix.csv", matrix)
    csv_file("nearest_and_second.csv", detail)

    # Use a rectangle constructed solely from SnowData deaths and pump extents.
    pts = np.vstack((source, sites))
    low = np.floor((pts.min(axis=0)-50)/25)*25
    high = np.ceil((pts.max(axis=0)+50)/25)*25
    boundary = box(*low, *high)
    site_points = [Point(*p) for p in sites]
    vp = voronoi_polygons(MultiPoint(site_points), extend_to=boundary)
    cells = {}
    for poly in vp.geoms:
        holders = [int(p) for p,s in zip(ids,site_points) if poly.covers(s)]
        assert len(holders) == 1
        cells[holders[0]] = poly.intersection(boundary)
    union = unary_union(list(cells.values()))
    assert len(cells) == 13 and all(g.is_valid for g in cells.values())
    assert union.symmetric_difference(boundary).area < .001
    assert abs(sum(g.area for g in cells.values())-union.area) < .001
    for k, point in enumerate(source):
        covering = [i for i,g in cells.items() if g.distance(Point(*point)) <= TIE_M]
        assert int(ids[nearest[k]]) in covering

    roads = []
    for f in read("streets"):
        if not f["geometry"]:
            continue
        p=f["properties"]
        line=LineString([(p["start_coord_east"],p["start_coord_north"]),(p["end_coord_east"],p["end_coord_north"])])
        roads.append((p["id"],line))
    assignments = []
    pump_audit = []
    for k, (f, site) in enumerate(zip(pumps, site_points)):
        props = f["properties"]
        key = int(ids[k])
        near_road_m, near_road = min((site.distance(road), n) for n,road in roads)
        angle = math.atan2(site.x-sites[bcol,0], site.y-sites[bcol,1])
        bearing = ["北","东北","东","东南","南","西南","西","西北"][round(angle/(math.pi/4))%8]
        pump_audit.append({**props, "longitude":f["geometry"]["coordinates"][0], "latitude":f["geometry"]["coordinates"][1],
                           "CRS":"EPSG:27700", "confirmed_name": "Broad Street" if key == BROAD_ID else "",
                           "location":"1855 年 Broad Street / Cambridge Street 交会处附近" if key == BROAD_ID else f"Broad Street 泵{bearing}侧",
                           "nearest_road_id":near_road, "nearest_road_m":near_road_m,
                           "nearest_death_m": float(distances[:,k].min())})
        assignments.append({"pump_id":key, "name": label(key), "area_m2":cells[key].area,
                            **totals(nearest == k), **stats(distances[:,k], weights)})
    assert sum(r["places"] for r in assignments) == 317 and sum(r["deaths"] for r in assignments) == 573
    csv_file("pump_audit.csv", pump_audit)
    csv_file("pump_statistics.csv", assignments)
    json_file("voronoi.geojson", collection([feature(cells[r["pump_id"]], r) for r in assignments]))

    buffer_rows = []
    coverage = {}
    for r in radii:
        hit = distances <= r + TIE_M
        marks = hit.sum(axis=1)
        discs = [site.buffer(r, quad_segs=32) for site in site_points]
        info = {str(i): totals(hit[:,k]) for k,i in enumerate(ids)}
        info.update({"union":totals(marks >= 1),"overlap":totals(marks >= 2),"outside":totals(marks == 0)})
        coverage[str(r)] = info
        buffer_rows.extend({"radius_m": r,"scope":key,**row} for key,row in info.items())
        items = [feature(g,{"scope":str(i)}) for i,g in zip(ids,discs)]
        items.append(feature(unary_union(discs),{"scope":"union"}))
        json_file(f"buffers-{r}.geojson",collection(items))
    csv_file("buffer_statistics.csv", buffer_rows)
    json_file("water.json", {
        "crs":"EPSG:27700", "tie_m":TIE_M, "broad_id":BROAD_ID, "pump_ids":ids.tolist(),
        "bounds_27700":list(boundary.bounds), "nearest_quantiles_m":quantiles.tolist(),
        "pump_spacing_m":np.quantile(pdist(sites),[0,.5,1]).tolist(), "radii":radii,
        "stats":{"nearest":stats(nearest_m, weights),"broad":stats(distances[:,bcol], weights)},
        "assignments":assignments, "coverage":coverage,
        "records":[[r["id"], r["Count"], r["nearest_id"], r["second_id"], r["gap_m"],
                    [round(float(v), 6) for v in d]] for r,d in zip(detail,distances)],
    })
    print("Radii",radii,"nearest",quantiles,"bounds",boundary.bounds,"ties",sum(ties.sum(axis=1)>1))
    print("Nearest/Broad",stats(nearest_m,weights),stats(distances[:,bcol],weights))
    print("Broad assignment",assignments[bcol])
    print("Coverage",[(r,coverage[str(r)]["union"],coverage[str(r)]["overlap"]) for r in radii])


if __name__ == "__main__":
    main()
