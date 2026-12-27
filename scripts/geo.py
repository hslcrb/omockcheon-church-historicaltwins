"""Build the static Omokcheon map. For sources, requirements and commands see docs/map.md."""
import argparse
import json
from pathlib import Path
import re

import fsspec
import osmium as osm
import pyarrow.parquet as pq
import rasterio
from rasterio.features import shapes, sieve
from rasterio.windows import from_bounds
from shapely import (
    LineString, Point, Polygon, STRtree, box, from_wkb, get_parts,
    make_valid, set_precision, union_all,
)
from shapely.affinity import affine_transform
from shapely.geometry import shape
from shapely.ops import split

LON, LAT = 126.95985380, 37.24463421
E, S = 88730., 110985.  # local metres per degree
BOUNDS = [-1700, -1800, 2500, 2100]
FRAME = box(*BOUNDS)
BLENDER_SITE = Point(0, 0).buffer(56)
COVER_URL = ('https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/'
             'ESA_WorldCover_10m_2021_v200_N36E126_Map.tif')
OVERTURE_URL = ('https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/release/2026-12-16.0/'
                'theme=buildings/type=building/part-00504-5d721276-08c3-564b-ab5e-39bd019fc428-c000.zstd.parquet')
WIDTHS = dict(motorway=12, trunk=10, primary=9, secondary=11, tertiary=9,
              residential=5.5, service=4, path=2)
ROADS = dict(living_street='residential', unclassified='residential', track='service',
             pedestrian='path', footway='path', cycleway='path', steps='path')
BUILDINGS = {
    'apartments': ('apartment', 51), 'commercial': ('commercial', 14),
    'retail': ('commercial', 9), 'industrial': ('industrial', 9),
    'school': ('school', 15), 'church': ('church', 15),
    'house': ('house', 7), 'kindergarten': ('school', 9),
    'greenhouse': ('industrial', 4), 'office': ('commercial', 18),
    'university': ('school', 15), 'cathedral': ('church', 18),
    'warehouse': ('industrial', 8),
}
USES = dict(wood='forest', forest='forest', farmland='field', orchard='field',
            meadow='grass', grass='grass', park='park', recreation_ground='park',
            garden='park', playground='park', school='school', pitch='grass',
            cemetery='cemetery', parking='parking', residential='residential',
            industrial='industrial', water='water', riverbank='water')


def project(p):
    return (p.lon - LON) * E, (LAT - p.lat) * S


def projected(g):
    return affine_transform(g, [E, 0, 0, -S, -E * LON, S * LAT])


def pieces(g, target=Polygon):
    if isinstance(g, target):
        if not g.is_empty:
            yield g
    elif hasattr(g, 'geoms'):
        for part in get_parts(g):
            yield from pieces(part, target)


def rings(g):
    """Split holed land cover into simple filled rings for the web renderer."""
    if not g.interiors:
        yield list(g.exterior.coords)[:-1]
        return
    pivot = Polygon(g.interiors[0]).representative_point().x
    cut = LineString([(pivot, BOUNDS[1] - 1), (pivot, BOUNDS[3] + 1)])
    for part in pieces(split(g, cut)):
        yield from rings(part)


def number(s):
    match = re.match(r'[0-9]+(?:\.[0-9]+)?', s or '')
    return float(match[0]) if match else None


def width(t):
    raw = t['highway']
    k = ROADS.get(raw, raw.removesuffix('_link'))
    if k not in WIDTHS:
        return None, None
    w = number(t.get('width'))
    if not w:
        if lanes := number(t.get('lanes')):
            w = 3.25 * lanes + 0.6
        elif raw.endswith('_link'):
            w = 5.5
        elif k == 'primary' and t.get('oneway') == 'yes':
            w = 6.5
        else:
            w = WIDTHS[k]
    return round(min(32, max(1, w)), 1), k


def osm_data(pbf, data):
    buildings, areas, paved = [], [], []
    stream = osm.FileProcessor(pbf).with_locations().with_areas()
    for obj in stream:
        if obj.is_node() or obj.is_relation():
            continue
        t = dict(obj.tags)
        if obj.is_way():
            if t.get('tunnel') == 'yes' or t.get('area') == 'yes' or len(obj.nodes) < 2:
                continue
            if t.get('highway'):
                w, k = width(t)
                if not k:
                    continue
                layer = 'roads'
            elif t.get('railway') in ('rail', 'light_rail'):
                layer = 'rail'
            elif t.get('waterway') in ('stream', 'river', 'canal', 'drain'):
                layer = 'water'
            else:
                continue
            line = LineString(list(map(project, obj.nodes)))
            for leg in pieces(line.intersection(FRAME), LineString):
                path = set_precision(leg.simplify(.25), .1)
                if path.length < 0.5:
                    continue
                pts = list(path.coords)
                if layer == 'roads':
                    data[layer].append([w, k, pts])
                    paved.append(path.buffer(w * .46, quad_segs=2))
                elif layer == 'rail':
                    data[layer].append(pts)
                    paved.append(path.buffer(2.5, quad_segs=2))
                else:
                    radius = number(t.get('width')) or {'river': 22, 'stream': 8}.get(t['waterway'], 3)
                    areas.append(('water', path.buffer(radius / 2, quad_segs=3).intersection(FRAME)))
            continue
        b = t.get('building')
        k = next((USES[t[key]] for key in ['natural', 'landuse', 'leisure', 'amenity', 'waterway']
                  if t.get(key) in USES), None)
        if not (b or k):
            continue
        for ring in obj.outer_rings():
            polygon = Polygon(list(map(project, ring)),
                              [list(map(project, hole)) for hole in obj.inner_rings(ring)])
            if not polygon.intersects(FRAME):
                continue
            for p in pieces(make_valid(polygon).intersection(FRAME)):
                if b and b not in ('no', 'roof') and p.area > 14 and not p.intersects(BLENDER_SITE):
                    use, guess = BUILDINGS.get(b, ('other', 8))
                    floors = number(t.get('building:levels'))
                    h = number(t.get('height')) or (3 * floors if floors else guess)
                    buildings.append((round(h, 1), use, p))
                elif k and p.area > 25:
                    areas.append((k, p))
    return buildings, areas, paved


def overture(path, existing, paved):
    """Read just the East Asian Buildings footprints in the relevant parquet row group."""
    source = (open(path, 'rb') if path else
              fsspec.open(OVERTURE_URL, 'rb', block_size=262144, client_kwargs={'trust_env': True}).open())
    with source as f:
        file = pq.ParquetFile(f)
        group = 0 if path else 76
        rows = file.read_row_group(group, columns=['geometry', 'bbox', 'sources'])
    index = STRtree([BLENDER_SITE, *paved, *(p for _, _, p in existing)])
    for feature in rows.to_pylist():
        if feature['sources'][0]['dataset'] != 'doi:10.5281/zenodo.8174931':
            continue
        bbox = feature['bbox']
        if not (126.939 < bbox['xmin'] < 126.989 and 37.224 < bbox['ymin'] < 37.262):
            continue
        footprint = projected(from_wkb(feature['geometry']))
        for p in pieces(make_valid(footprint).intersection(FRAME)):
            p = p.simplify(1.25)
            if p.area < 20 or len(index.query(p, predicate='intersects')):
                continue
            # Unknown levels/use: inferred visual defaults only, never measured heights.
            use = 'industrial' if p.area > 520 else 'commercial' if p.area > 230 else 'house'
            floors = 1 + int(p.area) % (3 if use != 'industrial' else 2)
            yield (round(3.2 * floors + (4 if use == 'industrial' else 1), 1), use, p)


def cover(path, excluded):
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='tif'):
        with rasterio.open(path or COVER_URL) as src:
            win = from_bounds(126.94, 37.225, 126.989, 37.261, src.transform).round_offsets().round_lengths()
            raster, transform = src.read(1, window=win), src.window_transform(win)
    classes = {10: 'forest', 30: 'grass', 40: 'field', 80: 'water'}
    for polygon, value in shapes(sieve(raster, size=12), transform=transform):
        if value not in classes:
            continue
        g = projected(shape(polygon)).simplify(6).intersection(FRAME)
        nearby = excluded.geometries.take(excluded.query(g, predicate='intersects'))
        g = g.difference(union_all(nearby))
        for p in pieces(g):
            if p.area > 350:
                yield classes[value], p.simplify(3.5)


def validate(data):
    # Fail before publishing a missing layer, degenerate ring or broken street.
    for key in ('roads', 'rail', 'buildings', 'areas', 'water'):
        if not data[key]:
            raise ValueError(f'Missing {key}')
        constructor = LineString if key in ('roads', 'rail') else Polygon
        for i, item in enumerate(data[key]):
            points = item if key in ('rail', 'water') else item[-1]
            shape = constructor(points)
            if shape.is_empty or not shape.is_valid or not FRAME.covers(shape):
                raise ValueError(f'Invalid {key}[{i}]')
            if key in ('buildings', 'roads') and item[0] <= 0:
                raise ValueError(f'Invalid dimension at {key}[{i}]')
    if not any(Point(0, 0).distance(LineString(r[2])) < 35 for r in data['roads']):
        raise ValueError('Missing road in front of the church')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('extract', help='local .osm.pbf extract')
    parser.add_argument('--parquet', help='optional cached Overture row group 76')
    parser.add_argument('--tif', help='optional local WorldCover TIFF')
    args = parser.parse_args()
    data = dict(origin=[LON, LAT], bounds=BOUNDS, buildings=[], roads=[], areas=[], rail=[], water=[])
    buildings, areas, paved = osm_data(args.extract, data)
    extra = list(overture(args.parquet, buildings, paved))
    print('OSM buildings:', len(buildings), 'additional footprints:', len(extra))
    buildings.extend(extra)
    index = STRtree([BLENDER_SITE, *paved, *(p for _, _, p in buildings), *(p for _, p in areas)])
    areas.extend(cover(args.tif, index))
    for h, kind, p in buildings:
        for polygon in pieces(set_precision(p.simplify(.3), .1)):
            if polygon.area > 14:
                data['buildings'].append([h, kind, list(polygon.exterior.coords)[:-1]])
    for kind, p in areas:
        for polygon in pieces(set_precision(p.simplify(.35), .1)):
            if polygon.area < 10:
                continue
            for ring in rings(polygon):
                if kind == 'water':
                    data['water'].append(ring)
                else:
                    data['areas'].append([kind, ring])
    validate(data)
    print({k: len(v) for k, v in data.items()})
    Path('public/geo.json').write_text(json.dumps(data, separators=(',', ':'), allow_nan=False) + '\n')


if __name__ == '__main__':
    main()
