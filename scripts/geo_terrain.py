"""Extract the 12 km skyline around Omokcheon from 2 Copernicus GLO-30 tiles."""
import json
from pathlib import Path

import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.merge import merge

from geo import E, LAT, LON, S

URL = 'https://copernicus-dem-30m.s3.amazonaws.com/{name}/{name}.tif'
TILES = [URL.format(name=f'Copernicus_DSM_COG_10_N37_00_E{lon}_00_DEM') for lon in (126, 127)]


def sample():
    # 401 x 401 points with margins for tile alignment and the median filter.
    half = 202.5 * 30
    limits = LON - half/E, LAT - half/S, LON + half/E, LAT + half/S
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='tif'):
        grid, _ = merge(TILES, bounds=limits, res=(30/E, 30/S), nodata=np.nan,
                        resampling=Resampling.bilinear)
    grid = grid[:, 1:-1, 1:-1]
    if grid.shape != (1, 403, 403) or not np.isfinite(grid).all():
        raise ValueError('Incomplete elevation data')
    patches = np.lib.stride_tricks.sliding_window_view(grid[0], (3, 3))
    return np.median(patches[::2, ::2], axis=(2, 3))


if __name__ == '__main__':
    elevation = sample()
    relative = np.rint(elevation - elevation[100, 100]).astype(int)
    print('Metres at church:', elevation[100, 100])
    print('Relative range:', relative.min(), relative.max())
    Path('public/terrain.json').write_text(json.dumps(relative.tolist(), separators=(',', ':')) + '\n')
