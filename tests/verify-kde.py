"""Independent check of all six rasters via separable Gaussian products."""
import json
from pathlib import Path
import math

import numpy as np
from PIL import Image
from pyproj import Transformer

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/kde"
meta = json.loads((DATA / "parameters.json").read_text(encoding="utf8"))
source = json.loads((ROOT / "data/deaths.geojson").read_text(encoding="utf8"))["features"]
xyz = np.array([(f["properties"]["Easting"], f["properties"]["Northing"], f["properties"]["Count"]) for f in source])
assert len(xyz) == 317 and int(xyz[:, 2].sum()) == 573 and len(np.unique(xyz[:, :2],axis=0)) == 317
grid = np.load(DATA / "grid_27700.npz")
x, y = grid["easting"], grid["northing"]
left, bottom, right, top = meta["compute_bounds"]
assert x[0] == left+2.5 and x[-1] == right-2.5 and y[0] == top-2.5 and y[-1] == bottom+2.5
np.testing.assert_array_equal(np.diff(x), 5)
np.testing.assert_array_equal(np.diff(y), -5)

native = Transformer.from_crs(4326, 27700, always_xy=True, allow_ballpark=False)
mercator = Transformer.from_crs(3857, 4326, always_xy=True)
west, south, east, north = meta["web_bounds_3857"]
nx, ny = meta["web_pixels"]
for expected, corner in zip(meta["web_bounds_latlon"],[(west,south),(east,north)]):
    np.testing.assert_allclose(expected, mercator.transform(*corner)[::-1], rtol=0, atol=1e-9)
sl, sb, sr, st = meta["study_bounds"]
ix, iy = (x >= sl) & (x < sr), (y >= sb) & (y < st)
max_error = 0.0
sample_count = 0
for key, row in meta["results"].items():
    h = row["bandwidth_m"]
    mode = row["mode"]
    weight = np.ones(len(xyz)) if mode == "locations" else xyz[:, 2]
    scale = 1e6 / (math.tau * h * h)
    gx = np.exp(-.5 * ((x[:, None] - xyz[:, 0]) / h)**2)
    gy = np.exp(-.5 * ((y[:, None] - xyz[:, 1]) / h)**2)
    independent = (gy * weight) @ gx.T * scale
    actual = grid[key]
    np.testing.assert_allclose(independent, actual, atol=1e-9, rtol=1e-12)
    max_error = max(max_error, float(np.max(np.abs(actual - independent))))
    integral = independent.sum() * 25 / 1e6
    assert abs(integral - weight.sum()) < .002
    cut = independent[np.ix_(iy, ix)]
    r, c = np.unravel_index(cut.argmax(),cut.shape)
    np.testing.assert_allclose(row["peak_xy"],[x[ix][c],y[iy][r]],rtol=0)
    assert abs(cut[r,c]-row["peak"]) < 1e-8
    assert int(np.count_nonzero(cut >= cut[r,c]*.5))*25 == row["high_area_m2"]
    with Image.open(DATA / row["image"]) as raster:
        assert raster.size == (nx,ny)
        # Independently locate 81 pixels including the map edges and center.
        for col in np.linspace(0,nx-1,9,dtype=int):
            for line in np.linspace(0,ny-1,9,dtype=int):
                mx=west+(int(col)+.5)*(east-west)/nx
                my=north-(int(line)+.5)*(north-south)/ny
                e,n=native.transform(*mercator.transform(mx,my))
                inside=sl <= e <= sr and sb <= n <= st
                value=scale*sum(float(w)*math.exp(-((e-a)**2+(n-b)**2)/(2*h*h)) for (a,b,_),w in zip(xyz,weight))
                alpha=round(255*math.sqrt(min(1,value/meta["display_ceiling"][mode]))) if inside else 0
                assert abs(raster.getpixel((int(col),int(line)))[3]-alpha)<=1,(key,col,line)
                sample_count+=1
    print(f"{key}: full grid agrees; integral {integral:.8f}; peak {cut[r,c]:.2f}")
print(f"Maximum grid error {max_error:.3g}; {sample_count} WebP pixel alphas checked.")
