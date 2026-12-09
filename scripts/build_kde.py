"""Build SnowData Gaussian intensities and lossless Leaflet overlays."""
import csv
import json
from hashlib import sha256
from pathlib import Path

import numpy as np
from PIL import Image
from pyproj import Transformer
from scipy.ndimage import label
from scipy.spatial.distance import cdist

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data/deaths.geojson"
OUT = ROOT / "data/kde"
BANDWIDTHS = (20, 40, 80)
NAMES = ("locations", "deaths")
STEP = 5
MARGIN = 80
FROM_WEB = Transformer.from_crs(3857, 4326, always_xy=True)
TO_WEB = Transformer.from_crs(4326, 3857, always_xy=True)


def intensity(samples, points, weights, bandwidth):
    output = np.empty((len(samples), 2))
    scale = 1e6 / (2 * np.pi * bandwidth**2)
    for start in range(0, len(samples), 4096):
        stop = min(start + 4096, len(samples))
        squared = cdist(samples[start:stop], points, "sqeuclidean")
        output[start:stop] = scale * (np.exp(-squared / (2 * bandwidth**2)) @ weights)
    return output


def cell_grid(bounds, step):
    left, bottom, right, top = bounds
    return (np.arange(left + step / 2, right, step), np.arange(top - step / 2, bottom, -step))


def grid_values(x, y, points, weights, bandwidth):
    xx, yy = np.meshgrid(x, y)
    return intensity(np.column_stack((xx.ravel(), yy.ravel())), points, weights, bandwidth).reshape(len(y), len(x), 2)


def distance(a, b):
    return float(np.linalg.norm(np.subtract(a, b)))


def overlap(a, b):
    return float(np.count_nonzero(a & b) / np.count_nonzero(a | b))


def main():
    features = json.loads(SOURCE.read_text(encoding="utf8"))["features"]
    props = [f["properties"] for f in features]
    points = np.array([(p["Easting"], p["Northing"]) for p in props])
    counts = np.array([p["Count"] for p in props])
    if (len(points) != 317 or counts.sum() != 573 or counts.min() != 1 or counts.max() != 18
            or not np.all(counts == counts.astype(int)) or not np.isfinite(points).all()
            or len(np.unique(points, axis=0)) != len(points) or len({p["id"] for p in props}) != len(points)
            or not all(f["geometry"]["type"] == "Point" for f in features)):
        raise ValueError("Unexpected SnowData inputs")
    # Reuse the operation selected for the public GeoJSON conversion.
    selector = Transformer.from_crs(27700, 4326, always_xy=True, allow_ballpark=False)
    lon, lat = selector.transform(*points.T, errcheck=True)
    transform = selector.get_last_used_operation()
    if not np.allclose(np.column_stack((lon, lat)), [f["geometry"]["coordinates"] for f in features],
                       atol=6e-9, rtol=0):
        raise ValueError("GeoJSON does not match the source projected coordinates")
    weights = np.column_stack((np.ones(len(points)), counts))
    pmin, pmax = points.min(axis=0), points.max(axis=0)
    study = np.r_[np.floor((pmin - MARGIN) / STEP) * STEP, np.ceil((pmax + MARGIN) / STEP) * STEP]
    padding = 5 * max(BANDWIDTHS)
    domain = study + np.array([-padding, -padding, padding, padding])
    x, y = cell_grid(domain, STEP)
    near = cdist(points, points)
    np.fill_diagonal(near, np.inf)
    scott = np.sqrt(np.trace(np.cov(points.T)) / 2) * len(points)**(-1/6)
    sx = (x >= study[0]) & (x < study[2])
    sy = (y >= study[1]) & (y < study[3])
    xf, yf = cell_grid(study, STEP / 2)
    results, masks, arrays = {}, {}, {"easting": x, "northing": y}
    reference_peaks = {}
    for h in BANDWIDTHS:
        field = grid_values(x, y, points, weights, h)
        fine = grid_values(xf, yf, points, weights, h)
        for i, name in enumerate(NAMES):
            key = f"{name}_{h}"
            band = field[:, :, i]
            arrays[key] = band
            cut = band[np.ix_(sy, sx)]
            r, c = np.unravel_index(cut.argmax(), cut.shape)
            fr, fc = np.unravel_index(fine[:, :, i].argmax(), fine.shape[:2])
            peak = float(cut[r, c])
            peak_xy = [float(x[sx][c]), float(y[sy][r])]
            mask = cut >= .5 * peak
            masks[key] = mask
            results[key] = {
                "mode": name, "bandwidth_m": h, "peak_xy": peak_xy, "peak": peak,
                "components": int(label(mask, structure=np.ones((3, 3)))[1]),
                "high_area_m2": int(mask.sum()) * STEP**2,
                "integral": float(band.sum() * STEP**2 / 1e6),
                "study_integral": float(cut.sum() * STEP**2 / 1e6),
                "fine_peak_shift_m": distance(peak_xy, [xf[fc], yf[fr]]),
                "fine_peak_relative_change": float(fine[fr,fc,i] / peak - 1),
            }
            if h == 40:
                reference_peaks[name] = peak_xy
    for key, row in results.items():
        name, h = row["mode"], row["bandwidth_m"]
        row["peak_shift_vs_40_m"] = distance(row["peak_xy"], reference_peaks[name])
        row["high_overlap_vs_40"] = overlap(masks[key], masks[f"{name}_40"])
    comparisons = {str(h): {
        "peak_separation_m": distance(results[f"locations_{h}"]["peak_xy"], results[f"deaths_{h}"]["peak_xy"]),
        "high_overlap": overlap(masks[f"locations_{h}"], masks[f"deaths_{h}"]),
    } for h in BANDWIDTHS}
    # Sample in native web Mercator pixels. Re-evaluate the projected-metre KDE at each
    # pixel center instead of treating a British Grid raster as an unwarped rectangle.
    left, bottom, right, top = study
    edges = np.linspace(0, 1, 257)
    edge_x = np.r_[left + (right-left)*edges, left + (right-left)*edges, np.full(257,left), np.full(257,right)]
    edge_y = np.r_[np.full(257,bottom), np.full(257,top), bottom + (top-bottom)*edges, bottom + (top-bottom)*edges]
    ex, ey = TO_WEB.transform(*transform.transform(edge_x, edge_y))
    web = [float(min(ex)), float(min(ey)), float(max(ex)), float(max(ey))]
    pixel = 5
    nx, ny = np.ceil(np.diff(np.reshape(web, (2, 2)), axis=0)[0] / pixel).astype(int)
    xx = web[0] + (np.arange(nx) + .5) * (web[2] - web[0]) / nx
    yy = web[3] - (np.arange(ny) + .5) * (web[3] - web[1]) / ny
    xx, yy = np.meshgrid(xx, yy)
    ex, ey = transform.transform(*FROM_WEB.transform(xx.ravel(), yy.ravel()), direction="INVERSE")
    web_samples = np.column_stack((ex, ey))
    inside = (ex >= left) & (ex <= right) & (ey >= bottom) & (ey <= top)
    ceiling = {name: float(100 * np.ceil(max(results[f"{name}_{h}"]["peak"] for h in BANDWIDTHS) / 100))
               for name in NAMES}
    OUT.mkdir(parents=True, exist_ok=True)
    for h in BANDWIDTHS:
        field = intensity(web_samples, points, weights, h)
        for i, name in enumerate(NAMES):
            ratio = np.where(inside, np.clip(field[:,i] / ceiling[name], 0, 1), 0)
            rgba = np.empty((len(ratio), 4), dtype=np.uint8)
            rgb = (123, 30, 41) if name == "deaths" else (150, 61, 54)
            rgba[:, :3] = rgb
            rgba[:, 3] = np.rint(255 * np.sqrt(ratio)).astype(np.uint8)
            path = f"{name}_{h}.webp"
            Image.fromarray(rgba.reshape(ny, nx, 4)).save(OUT / path, lossless=True, exact=True)
            results[f"{name}_{h}"]["image"] = path
    west, south = FROM_WEB.transform(*web[:2])
    east, north = FROM_WEB.transform(*web[2:])
    metadata = {
        "source_sha256": sha256(SOURCE.read_bytes().replace(b"\r\n", b"\n")).hexdigest(),
        "input_crs": "EPSG:27700", "web_crs": "EPSG:3857", "weight_totals": {"locations": 317, "deaths": 573},
        "point_bounds": [*pmin.tolist(), *pmax.tolist()], "study_bounds": study.tolist(), "compute_bounds": domain.tolist(),
        "web_bounds_3857": web, "web_bounds_latlon": [[south, west], [north, east]], "web_pixels": [int(nx), int(ny)],
        "grid_m": STEP, "fine_grid_m": STEP / 2, "padding_m": padding, "study_margin_m": MARGIN,
        "bandwidths_m": list(BANDWIDTHS), "default_m": min(BANDWIDTHS, key=lambda h: abs(h-scott)),
        "scott_m": float(scott), "nearest_quantiles_m": np.quantile(near.min(axis=1), [.1,.5,.9]).tolist(),
        "operation": transform.description, "projection_pipeline": transform.definition,
        "display_ceiling": ceiling, "results": results, "comparisons": comparisons,
    }
    np.savez_compressed(OUT / "grid_27700.npz", **arrays)
    with (OUT / "sensitivity.csv").open("w", encoding="utf8", newline="") as file:
        fields = ["mode","bandwidth_m","peak_easting","peak_northing","peak","components","high_area_m2","integral",
                  "study_integral","fine_peak_shift_m","fine_peak_relative_change","peak_shift_vs_40_m","high_overlap_vs_40"]
        writer = csv.DictWriter(file, fieldnames=fields)
        writer.writeheader()
        for r in results.values():
            writer.writerow({k:r[k] for k in fields if k in r} | dict(zip(("peak_easting","peak_northing"),r["peak_xy"])))
    (OUT / "parameters.json").write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf8")
    for key, row in results.items():
        print(key, row["peak_xy"], round(row["peak"],2), row["components"], row["high_area_m2"], row["peak_shift_vs_40_m"])
    print("between weights", comparisons)


if __name__ == "__main__":
    main()
