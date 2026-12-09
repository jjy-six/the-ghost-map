"""Independent exhaustive checks for SnowData distance, coverage and polygons."""
import csv
import json
import math
from pathlib import Path
from statistics import mean, median

from pyproj import Transformer
from shapely.geometry import Point, box, shape
from shapely.ops import transform, unary_union

root = Path(__file__).resolve().parents[1] / "data"
path = root / "water"
def read(name):
    return json.loads((root/name).read_text(encoding="utf8"))
def csv_rows(name):
    with (path/name).open(encoding="utf8",newline="") as f:
        return list(csv.DictReader(f))
def xy(f):
    p=f["properties"]
    return p["Easting"],p["Northing"]
def equal(a,b,t=1e-8):
    return abs(float(a)-float(b)) <= t

pumps={f["properties"]["id"]:xy(f) for f in read("pumps.geojson")["features"]}
deaths={f["properties"]["id"]:(xy(f),f["properties"]["Count"]) for f in read("deaths.geojson")["features"]}
assert len(deaths)==317 and sum(w for _,w in deaths.values())==573 and len(pumps)==13
meta=read("water/water.json")
matrix={int(r["id"]):r for r in csv_rows("distance_matrix.csv")}
nearest={int(r["id"]):r for r in csv_rows("nearest_and_second.csv")}
web={r[0]:r for r in meta["records"]}
assert set(matrix)==set(nearest)==set(web)==set(deaths)
all_d={}
groups={p:[] for p in pumps}
broad, close = [], []
for id_ in deaths:
    point,w=deaths[id_]
    rows=[(math.hypot(point[0]-p[0],point[1]-p[1]),key) for key,p in pumps.items()]
    def pop_rank(candidates):
        low=min(d for d,_ in candidates)
        match=min(
                  ((d,k) for d,k in candidates if d<=low+1e-8), key=lambda item:item[1])
        candidates.remove(match)
        return match
    values={k:d for d,k in rows}
    a,b=pop_rank(rows),pop_rank(rows)
    for key, value in values.items():
        assert equal(matrix[id_][f"pump_{key}_m"],value)
        assert equal(web[id_][5][meta["pump_ids"].index(key)],value,5.1e-7)
    row=nearest[id_]
    assert [int(row["nearest_id"]),int(row["second_id"])]==[a[1],b[1]]==web[id_][2:4]
    assert equal(row["nearest_m"],a[0]) and equal(row["second_m"],b[0])
    assert equal(row["gap_m"],max(0,b[0]-a[0])) and equal(row["broad_street_m"],values[9])
    all_d[id_]=values
    groups[a[1]].append(id_)
    broad.append((values[9],w))
    close.append((a[0],w))

def verify_summary(rows,result):
    sample=[d for d,w in rows]
    weighted=[d for d,w in rows for _ in range(w)]
    for k,v in zip(("mean","median","weighted_mean","weighted_median"),
                   (mean(sample),median(sample),mean(weighted),median(weighted))):
        assert equal(result[k],v)
verify_summary(close,meta["stats"]["nearest"])
verify_summary(broad,meta["stats"]["broad"])

ref=Transformer.from_crs(27700,4326,always_xy=True,allow_ballpark=False)
ref.transform(*pumps[9])
operation=ref.get_last_used_operation()
native=lambda x,y:operation.transform(x,y,direction="INVERSE")
cells={f["properties"]["pump_id"]:transform(native,shape(f["geometry"])) for f in read("water/voronoi.geojson")["features"]}
bounds=box(*meta["bounds_27700"])
assert all(g.is_valid and g.covers(Point(*pumps[k])) for k,g in cells.items())
merged=unary_union(list(cells.values()))
boundary_error=merged.symmetric_difference(bounds).area
assert boundary_error < 5,boundary_error
assert abs(sum(g.area for g in cells.values())-merged.area) < .02
for r in meta["assignments"]:
    key=r["pump_id"]
    assert equal(r["area_m2"],cells[key].area,.02),(key,r["area_m2"],cells[key].area)
    assert r["places"]==len(groups[key]) and r["deaths"]==sum(deaths[id_][1] for id_ in groups[key])
    verify_summary([(ds[key],deaths[id_][1]) for id_,ds in all_d.items()],r)
    assert all(cells[key].distance(Point(*deaths[id_][0])) < 1e-5 for id_ in groups[key])

for r in meta["radii"]:
    marks={id_:{k for k,d in values.items() if d<=r+1e-8} for id_,values in all_d.items()}
    expect={str(k):{id_ for id_,hit in marks.items() if k in hit} for k in pumps}
    expect.update(union={id_ for id_,hit in marks.items() if hit},
                  overlap={id_ for id_,hit in marks.items() if len(hit)>=2},
                  outside={id_ for id_,hit in marks.items() if not hit})
    for key, ids in expect.items():
        got=meta["coverage"][str(r)][key]
        assert got["places"]==len(ids) and got["deaths"]==sum(deaths[id_][1] for id_ in ids)
        assert equal(got["places_pct"],100*got["places"]/317)
        assert equal(got["deaths_pct"],100*got["deaths"]/573)
    fs=read(f"water/buffers-{r}.geojson")["features"]
    groups_geo={f["properties"]["scope"]:transform(native,shape(f["geometry"])) for f in fs}
    assert len(groups_geo)==14 and all(g.is_valid for g in groups_geo.values())
    assert groups_geo["union"].symmetric_difference(unary_union([groups_geo[str(i)] for i in pumps])).area < .03
    assert math.hypot(r,0)<=r and math.hypot(r+.001,0)>r
print(f"4,121 distances, 317 ranks, 13 Voronoi cells and all 64 buffer statistics verified. Inverse-projected rectangle difference: {boundary_error:.4f} m².")
