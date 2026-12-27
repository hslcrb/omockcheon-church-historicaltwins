"""Build Omokcheon Methodist Church. Blender 4.3.2 --background --python scripts/church.py

Sources of proportions: https://www.omch.kr/Page/Index/38199 (tour drawings
and photographs), https://v.daum.net/v/20251101030750382. Metric dimensions
are estimates. The public visitor route omits non-public rooms, the school,
upper gallery and basement. Textures are generated here, not copied from photos.
Requires CairoSVG on PATH python, Blender Pillow and numpy and the system Noto Sans CJK Bold font.
"""

import json
import subprocess
import tempfile
from collections import defaultdict
from math import atan2, cos, hypot, pi, sin
from pathlib import Path

import bpy
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
TEMP = tempfile.TemporaryDirectory()
rng = np.random.default_rng(12)
font_path = subprocess.check_output(["fc-match", "-f", "%{file}", "Noto Sans CJK KR:style=Bold"]).decode()


def lin(rgb):
    return [((i / 255 + 0.055) / 1.055) ** 2.4 for i in bytes.fromhex(rgb)] + [1]


def noise(w, h, n=512):
    a = rng.normal(127, 30, (h, w)).clip(0, 255).astype("uint8")
    return (np.asarray(Image.fromarray(a).resize((n, n), Image.Resampling.BICUBIC), float) - 127) / 30


def tile(col, nx, ny, wood=False):
    # Coarse pigment shifts, speckle and narrow reveal joints.
    n = 512
    tones = noise(n, n) * 3
    if wood:
        tones += noise(300, 4) * 5 + noise(110, 12) * 3 + noise(495, 14) * 4
    else:
        tones += noise(190, 190) * 4 + noise(75, 72) * 3 + noise(30, 30) * 1.5
    tones += np.array(Image.fromarray(rng.normal(0, 4, (ny, nx)).astype("float32")).resize((n, n), 0))
    rgb = np.array(list(bytes.fromhex(col)))[None, None, :] + tones[:, :, None]
    if nx > 1:
        for j in range(nx):
            k = round(n * j / nx)
            rgb[:, k] *= 0.34 if not wood else 0.69
            rgb[:, k + 1] *= 1.06
    if ny > 1:
        for j in range(ny):
            k = round(n * j / ny)
            rgb[k] *= 0.33
            rgb[k + 1] *= 1.08
    return Image.fromarray(np.uint8(rgb.clip(0, 255)))


def letter(label, col, size=(768, 144), bg=None, vertical=False, pad=0.95):
    im = Image.new("RGBA" if not bg else "RGB", size, "#" + bg if bg else (255, 255, 255, 0))
    d = ImageDraw.Draw(im)
    text = "\n".join(label) if vertical else label
    f = ImageFont.truetype(font_path, 100, index=1)
    l, t, r, b = d.multiline_textbbox((0, 0), text, font=f, align="center", spacing=7)
    f = ImageFont.truetype(
        font_path, max(1, int(min(size[0] / (r - l), size[1] / (b - t)) * 100 * pad)), index=1
    )
    d.multiline_text(
        (size[0] * 0.5, size[1] * 0.5),
        text,
        font=f,
        anchor="mm",
        align="center",
        fill="#" + col,
        spacing=7,
    )
    return im


MATERIALS = {}


def material(name, color, rough=0.69, metal=0.0, glow=0.0, repeat=(4, 4)):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes.get("Principled BSDF")
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Metallic"].default_value = metal
    bs.inputs["Emission Strength"].default_value = glow
    if isinstance(color, str):
        bs.inputs["Base Color"].default_value = lin(color)
        if glow:
            bs.inputs["Emission Color"].default_value = lin(color)
        m.diffuse_color = lin(color)
    else:
        alpha = color.mode == "RGBA"
        fp = str(Path(TEMP.name) / (name + (".png" if alpha else ".jpg")))
        color.save(fp, quality=94)
        im = bpy.data.images.load(fp)
        im.pack()
        im.filepath = "//textures/" + Path(fp).name
        pixel = color.convert("RGB").resize((1, 1)).getpixel((0, 0))
        m.diffuse_color = lin(bytes(pixel).hex())
        node = nt.nodes.new("ShaderNodeTexImage")
        node.location = (-480, 280)
        node.image = im
        nt.links.new(node.outputs["Color"], bs.inputs["Base Color"])
        if glow:
            nt.links.new(node.outputs["Color"], bs.inputs["Emission Color"])
        if alpha:
            nt.links.new(node.outputs["Alpha"], bs.inputs["Alpha"])
            m.surface_render_method = "DITHERED"
            m.alpha_threshold = 0.35
    MATERIALS[name] = (m, repeat)
    return name


stone = material("Honed granite", tile("d0c9bd", 4, 8), 0.57, repeat=(5.6, 5.6))
pale = material("Limestone cap", tile("e0d9ce", 1, 1), 0.59)
base = material("Granite plinth", tile("807e79", 4, 8), 0.41)
dark = material("Zinc frames", "34393f", 0.39, 0.52)
metal = material("Silver trim", "b0b3b4", 0.29, 0.6)
bronze = material("Copper accents", "9a6240", 0.38, 0.4)
parapet = material("Roof screed", tile("938d82", 3, 3))
glass = material("Turquoise glass", "2f6979", 0.12, 0.48, 0.08)
deep = material("Shadow glass", "153a48", 0.13, 0.37, 0.06)
sky = material("Sky glass", "61969d", 0.15, 0.43, 0.08)
onyx = material("Satin charcoal", "272429", 0.56, 0.07, 0.05)
ivory = material("Porcelain", tile("e3dbcf", 3, 3), 0.36, 0, 0.24, (2.1, 2.1))
oak = material("Maple veneer", tile("d9b384", 6, 1, True), 0.62, 0, 0.29, (3.6, 2.8))
lath = material("Maple ribs", tile("dfbe97", 1, 1, True), 0.52, 0, 0.34)
walnut = material("Walnut", tile("8f5033", 1, 1, True), 0.37, 0, 0.3)
pew = material("Beech pews", tile("c68749", 1, 1, True), 0.43, 0, 0.32)
fabric = material("Seat linen", tile("736457", 1, 1), 0.86, 0, 0.16)
plaster = material("Warm plaster", tile("f4ece0", 1, 1), 0.82, 0, 0.32)
carpet = material("Loop pile", tile("908578", 1, 1), 0.96, 0, 0.19)
cream = material("Cream fabric", "eee6d8", 0.67, 0, 0.21)
white = material("White LED", "fff8e8", 0.48, 0, 3.8)
gold = material("Cove LED", "ffcc88", 0.35, 0, 2.3)
brass = material("Polished brass", "d4a45d", 0.22, 0.62, 0.15)
navy = material("Blue enamel", "18365e", 0.4, 0.1, 0.06)
screen = material("LED screen", "201f28", 0.57, 0.14, 0.13)
lettering = material(
    "Church name", letter("오목천교회", "182b47", (176, 1000), vertical=True), 0.47, 0, 0.05
)
tower_text = material(
    "Tower lettering", letter("오목천교회", "f5f6ff", (176, 1000), vertical=True), 0.45, 0, 0.42
)
cafe = material("Cafe sign", letter("OMC CAFE", "fffaf1", (512, 116), "191e21"), 0.48, 0, 0.58)
welcome = material("Welcome sign", letter("WELCOME", "ffffff"), 0.55, 0, 1.45)
banner = material(
    "Front banner",
    letter("하나님을 만나는 축복의 통로", "ffebbd", (1280, 288), "273775", pad=0.83),
    0.55,
    0,
    0.48,
)

# Author in metres with y up and +z facing the street. Each finish within a
# zone shares one indexed mesh to keep the glTF draw call count bounded.
data = defaultdict(lambda: [[], [], []])
collision = {"ground": [], "hall": []}
zone = "Exterior"
angle = 0
origin = (0, 0, 0)


def locate(x, y, z):
    a = origin[0] + x * cos(angle) - z * sin(angle)
    b = origin[2] + x * sin(angle) + z * cos(angle)
    return (a, -b, y + origin[1])


def face(points, m, uv=None):
    v, f, t = data[(zone, m)]
    f.append(list(range(len(v), len(v) + len(points))))
    v.extend(locate(*p) for p in points)
    if uv is None:
        du, dv = MATERIALS[m][1]
        a, b, c = points[:3]
        p, q, r = (b[i] - a[i] for i in range(3))
        s, u, w = (c[i] - a[i] for i in range(3))
        N = [abs(q * w - r * u), abs(r * s - p * w), abs(p * u - q * s)]
        axis = [(2, 1), (0, 2), (0, 1)][N.index(max(N))]
        uv = [(point[axis[0]] / du, point[axis[1]] / dv) for point in points]
    t.extend(uv)


def block(poly, level="ground"):
    collision[level].append(
        [[round(a, 3), round(-b, 3)] for a, b, c in (locate(x, 0, z) for x, z in poly)]
    )


def quad(x, y, z, w, h, m, rot=0):
    u = 0.5 * w * cos(rot)
    v = 0.5 * w * sin(rot)
    face(
        [
            (x - u, y - h / 2, z - v),
            (x + u, y - h / 2, z + v),
            (x + u, y + h / 2, z + v),
            (x - u, y + h / 2, z - v),
        ],
        m,
        [(0, 0), (1, 0), (1, 1), (0, 1)],
    )


def box(x, y, z, w, h, d, m, rot=0, solid=None):
    ca, sa = cos(rot), sin(rot)
    p = [
        (x + ca * dx - sa * dz, z + sa * dx + ca * dz)
        for dx, dz in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))
    ]
    if solid:
        block(p, solid)
    a = [(px, y - h / 2, pz) for px, pz in p]
    b = [(px, y + h / 2, pz) for px, pz in p]
    face(a, m)
    face(b[::-1], m)
    for i in range(4):
        face([a[i - 1], b[i - 1], b[i], a[i]], m)


def wall(a, b, bottom, top, thickness, m, solid=None):
    x, z = a
    u, v = b
    box(
        (x + u) / 2,
        (bottom + top) / 2,
        (z + v) / 2,
        hypot(u - x, v - z) + 0.014,
        top - bottom,
        thickness,
        m,
        atan2(v - z, u - x),
        solid,
    )


def cyl(x, y, z, r, h, m, n=12):
    a = [(x + cos(i * 2 * pi / n) * r, y - h / 2, z + sin(i * 2 * pi / n) * r) for i in range(n)]
    b = [(px, py + h, pz) for px, py, pz in a]
    face(a, m)
    face(b[::-1], m)
    for i in range(n):
        face([a[i - 1], b[i - 1], b[i], a[i]], m)


def pane(x, y, z, w, h, n, k, rot=0, lit=False):
    def put(dx, dy, dz, width, height, depth, m):
        box(
            x + dx * cos(rot) - dz * sin(rot),
            y + dy,
            z + dx * sin(rot) + dz * cos(rot),
            width,
            height,
            depth,
            m,
            rot,
        )

    for i in range(n):
        for j in range(k):
            put(
                w * ((i + 0.5) / n - 0.5),
                h * ((j + 0.5) / k - 0.5),
                0,
                w / n,
                h / k,
                0.06,
                (sky if j == k - 1 else glass) if lit else deep,
            )
    for i in range(n + 1):
        put(w * (i / n - 0.5), 0, 0.045, 0.065, h + 0.065, 0.105, dark)
    for j in range(k + 1):
        put(0, h * (j / k - 0.5), 0.042, w + 0.065, 0.065, 0.12, dark)


def beam(x1, y1, x2, y2, z, d, m):
    r = hypot(y2 - y1, x2 - x1)
    px, py = -(y2 - y1) * d / (2 * r), (x2 - x1) * d / (2 * r)
    a = [
        (x1 - px, y1 - py, z - d / 2),
        (x2 - px, y2 - py, z - d / 2),
        (x2 + px, y2 + py, z - d / 2),
        (x1 + px, y1 + py, z - d / 2),
    ]
    b = [(u, v, w + d) for u, v, w in a]
    face(a[::-1], m)
    face(b, m)
    for i in range(4):
        face([a[i - 1], a[i], b[i], b[i - 1]], m)


# Chamfered perimeter. Ground-floor café glazing and recessed entrance occupy
# different planes. The diagonal stage wall follows the orientation of the plan.
outline = [
    (-21.6, -10.5),
    (-14.7, -10.5),
    (-14.7, -13.9),
    (0.9, -13.9),
    (8.7, -21.9),
    (12, -18.6),
    (14, -20.4),
    (21.6, -12.8),
    (21.6, 14.6),
    (18, 14.6),
    (18, 5),
    (14, 5),
    (14, 14.6),
    (-1.8, 14.6),
    (-7, 19.8),
    (-21.6, 5.2),
]
roofline = outline[:8] + [(21.6, 5), (14, 5), (14, 14.6), (-1.8, 14.6)] + outline[-2:]
face([(x, 22.15, z) for x, z in reversed(roofline)], parapet)
face([(x, 0.045, z) for x, z in reversed(roofline)], ivory)
for i, (a, b) in enumerate(zip(outline, outline[1:] + outline[:1])):
    top = 22.65 if i in [0, 1, 2, 3, 4, 5, 6, 13, 14, 15] else 17.25
    if i in [8, 9, 10, 11, 12]:
        continue
    wall(a, b, 0, top, 0.34, stone, "ground")
    wall(a, b, 0, 0.55, 0.38, base)
    wall(a, b, top, top + 0.12, 0.43, metal)
    wall(a, b, top - 0.62, top - 0.57, 0.38, base)
    if i in (0, 2, 3, 5, 6, 15):
        dx, dz = b[0] - a[0], b[1] - a[1]
        d = hypot(dx, dz)
        for j in range(int(d // 2.7)):
            f = (j + 0.5) / int(d // 2.7)
            x = a[0] + dx * f + dz * 0.2 / d
            z = a[1] + dz * f - dx * 0.2 / d
            for y in (2.5, 6.45, 16.5):
                pane(x, y, z, 1.56, 1.69, 2, 1, atan2(-dz, -dx))
# Main crown, roof lantern, ventilation grilles
box(3, 22.31, -1, 5.8, 0.33, 13.5, pale, -pi / 4)
pane_roof = material("Skylight", "53727a", 0.17, 0.4)
box(3, 22.52, -1, 4.8, 0.13, 12.4, pane_roof, -pi / 4)
for i in range(-6, 7):
    box(3 + i * 0.707, 22.61, -1 + i * 0.707, 4.9, 0.07, 0.08, metal, -pi / 4)
for x in (-10, -7, -4):
    box(x, 22.72, -11.9, 2.3, 1.1, 1.56, pale)
    for j in range(2):
        cyl(x + j - 0.5, 23.3, -11.9, 0.46, 0.07, dark, 16)
    for j in range(7):
        box(x, 22.36 + j * 0.11, -11.10, 1.9, 0.052, 0.08, dark)

# Street front. Layered roof and set-back gable behind the low glass façade.
wall((-1.8, 14.6), (14, 14.6), 7.1, 17.65, 0.38, stone)
wall((-1.8, 14.6), (14, 14.6), 17.65, 17.82, 0.5, metal)
wall((-1.8, 14.6), (14, 14.6), 16.95, 17.04, 0.48, base)
wall((14, 14.6), (14, 5), 0, 17.65, 0.34, stone, "ground")
wall((14, 5), (21.6, 5), 3.55, 17.3, 0.35, stone)
wall((18, 5), (21.6, 5), 0, 3.55, 0.35, stone, "ground")
# An additional high cornice outlines the sanctuary on the roof.
wall((-1.94, 14.3), (13.71, 14.3), 17.65, 22.67, 0.28, stone)
wall((-1.94, 14.3), (13.71, 14.3), 22.62, 22.74, 0.38, metal)
wall((-1.94, 14.3), (13.71, 14.3), 22.06, 22.11, 0.38, base)
wall((13.71, 14.3), (21.6, 3.65), 17.25, 22.67, 0.28, stone)
wall((21.6, 3.65), (21.6, -12.8), 17.25, 22.67, 0.28, stone)
for x in [-1.7, 13.86]:
    box(x, 8.83, 14.72, 0.57, 17.66, 0.40, pale, solid="ground")
for j in range(7):
    x = -0.63 + j * 2.24
    pane(x, 14.66, 14.86, 1.11, 1.02, 2, 1)
    box(x, 14.08, 14.91, 1.26, 0.12, 0.36, metal)
for x, w, n in [(0.1, 3.6, 3), (9.17, 9.5, 7)]:
    pane(x, 3.58, 14.72, w, 7.06, n, 5, lit=True)
    box(x, 0.23, 14.74, w, 0.43, 0.23, base, solid="ground")
pane(3.16, 4.81, 14.72, 2.51, 4.61, 2, 3, lit=True)
for x in [1.92, 4.39]:
    box(x, 1.36, 14.8, 0.11, 2.69, 0.25, dark)
    box(x, 1.29, 14.44, 0.065, 1.2, 0.08, metal)
box(3.16, 2.73, 15.5, 3.55, 0.28, 2.39, dark)
quad(3.16, 2.72, 16.71, 2.38, 0.33, cafe)
for x in [1.54, 4.78]:
    box(x, 1.37, 16.37, 0.13, 2.77, 0.14, dark, solid="ground")
box(6.1, 10.75, 14.9, 12.18, 3.11, 0.4, pale)
box(6.1, 10.75, 15.14, 11.94, 2.89, 0.16, dark)
quad(6.1, 10.75, 15.25, 11.86, 2.79, banner)
for x in np.linspace(0.4, 11.8, 8):
    box(x, 12.47, 15.14, 0.048, 0.09, 1.14, dark)
    box(x, 12.43, 15.61, 0.58, 0.16, 0.22, white)
# East colonnade and open canopy above the stairs.
wall((18, 14.6), (18, 5), 0, 17.3, 0.25, stone, "ground")
wall((18, 14.6), (21.6, 14.6), 0, 17.3, 0.35, stone, "ground")
box(19.8, 17.1, 9.8, 3.6, 0.31, 9.7, parapet)
for i in range(5):
    z = 11.46 - 3.66 * i
    pane(21.82, 9.29, z, 2.74, 8.9, 2, 5, -pi / 2)
    for edge in [-1, 1]:
        box(22, 9.26, z + edge * 1.44, 0.81, 9.23, 0.25, pale)
        box(22.3, 6.33, z + edge * 1.24, 0.56, 2.75, 0.1, metal)
    box(22.13, 13.91, z, 1.06, 0.28, 3.14, base)
    box(22, 4.76, z, 0.86, 0.32, 3.14, pale)
    for y in [8.07, 10.6]:
        box(22.04, y, z, 0.66, 0.25, 2.8, base)
pane(21.85, 8.89, -7.98, 5.07, 15.0, 4, 9, -pi / 2)
for y in [3.3, 8.4, 12.75, 14.2]:
    box(22, y, -8, 0.4, 0.69, 5.1, bronze)
for i in range(3):
    box(16, 10 + i * 1.88, 8.6, 4, 0.64, 0.38, bronze)
for x in [14.33, 17.67]:
    for z in [5.25, 10.02, 14.34]:
        box(x, 6.3, z, 0.52, 12.6, 0.51, pale, solid="ground")
box(16, 12.1, 11, 4.1, 0.38, 7.6, base)
for z in [6.22, 9.92, 13.57]:
    box(16, 11.86, z, 2.54, 0.1, 0.21, white)
box(16, 0.055, 9.9, 4, 0.1, 9.7, base)
# Brushed steel entrance rails and brass tactile guides through the portico.
for x in [14.51, 17.48]:
    for z in [6.34, 8.61, 11.2, 13.62]:
        cyl(x, 0.565, z, 0.036, 1, metal, 8)
    for y in [0.56, 1.06]:
        box(x, y, 9.97, 0.052, 0.054, 7.36, metal)
    box(x, 0.35, 9.97, 0.052, 0.051, 7.36, metal, solid="ground")
for x in [15.77, 15.85, 15.93, 16.01]:
    box(x, 0.12, 10, 0.037, 0.021, 9.45, brass)
for x in [14.34, 17.67]:
    box(x, 3.14, 14.63, 0.37, 0.15, 0.11, white)
# Street-side trim, perforated grilles and the outer mullions
for x in [1.16, 5.16, 9.16, 13.16]:
    box(x, 5.68, 14.96, 0.06, 2.7, 0.27, metal)
for z in [5.24, -6.21]:
    box(21.79, 10.03, z, 0.17, 13.18, 0.22, metal)
for x in [-1.32, 13.42]:
    box(x, 10.15, 14.833, 0.042, 5.88, 0.047, metal)
for x in [-1.11, 5.21, 10.72, 13.1]:
    box(x, 0.16, 15.46, 0.12, 0.3, 0.25, metal)
    box(x, 0.29, 15.42, 0.11, 0.07, 0.19, white)

for x in [14.45, 17.55]:
    pane(x, 1.75, 5, 1, 3.45, 1, 2)
    box(x, 0.32, 5, 1, 0.42, 0.22, base, solid="ground")
pane(16, 3.13, 5, 2, 0.76, 2, 1)
for x in [15, 17]:
    box(x, 1.36, 5, 0.11, 2.74, 0.17, dark)
    box(x, 1.21, 5.09, 0.056, 0.92, 0.1, metal)
# Green glazed steel tower; two elevation faces carry channel lettering.
zone = "Bell tower"
box(16, 11.4, 13.07, 4.03, 0.83, 3.67, stone)
box(16, 19.8, 13.07, 3.74, 16.21, 3.34, glass)
for x in [14.11, 17.89]:
    for z in [11.34, 14.82]:
        box(x, 19.66, z, 0.31, 16.66, 0.33, metal)
for x in [14.12, 17.88]:
    pane(x, 19.77, 13.07, 4.05, 16.3, 4, 11, -pi / 2 if x > 16 else pi / 2, True)
for z in [11.18, 15.02]:
    pane(16, 19.77, z, 3.84, 16.3, 4, 11, 0 if z > 13 else pi, True)
quad(16.57, 22.02, 15.16, 1.25, 6.81, tower_text)
quad(18.06, 22.02, 13.69, 1.25, 6.81, tower_text, -pi / 2)
# Triangular lantern with a sloping glazed cap
for z in [11.23, 15]:
    face([(14, 27.95, z), (18, 27.95, z), (14, 32.12, z)], glass)
    beam(14, 32.12, 18, 27.95, z, 0.19, metal)
    for j in range(1, 6):
        beam(14, 27.95, 14 + j * 0.64, 32.12 - j * 0.667, z + 0.044, 0.048, dark)
for x in [14, 18]:
    box(x, 27.96, 13.08, 0.14, 0.16, 3.94, dark)
    box(16, 27.96, 13.08 + (x - 16) * 0.97, 4, 0.16, 0.12, dark)
face([(14, 32.12, 15), (18, 27.95, 15), (18, 27.95, 11.23), (14, 32.12, 11.23)], sky)
box(14, 29.97, 13.11, 0.17, 4.34, 3.81, metal)
for j in range(6):
    beam(14, 32.16, 18, 27.99, 11.23 + j * 0.75, 0.105, metal)
cross = material("Cross light", "37393c", 0.42, 0.15, 0.04)
box(14, 35.18, 13.1, 0.22, 6.96, 0.23, cross)
box(14, 36.81, 13.1, 3.6, 0.23, 0.23, cross)
# Gable at the left front
zone = "Gable"
origin = (0.3, 0, 12.5)
angle = -pi / 4
for z in [0, 0.56]:
    face([(-10.32, 22.62, z), (10.32, 22.62, z), (-2.4, 26.39, z)], stone)
    beam(-10.32, 22.66, -2.4, 26.42, z, 0.18, metal)
    beam(-2.4, 26.42, 10.32, 22.66, z, 0.18, metal)
for x in [-10.32, 10.32]:
    face([(x, 22.62, 0), (x, 22.62, 0.56), (-2.4, 26.4, 0.56), (-2.4, 26.4, 0)], base)
for x in [-9.94, -3.29]:
    box(x, 11.29, 0.19, 0.51, 22.54, 0.47, pale)
# Add narrow vertical reveals at the boundaries of the gable spandrels.
for x in [-9.32, -3.89]:
    box(x, 11.29, 0.187, 0.04, 22.54, 0.09, base)
quad(-6.81, 14.6, 0.26, 1.38, 7.19, lettering)
angle = 0
origin = (0, 0, 0)

# The independently constructed path art is rasterised at build time so the
# model also works in viewers with no SVG support.
logo_image = Path(TEMP.name) / "logo.png"
subprocess.run(
    [
        "python",
        "-c",
        "import cairosvg,sys; cairosvg.svg2png(url=sys.argv[1],write_to=sys.argv[2],scale=5)",
        str(ROOT / "public/logo.svg"),
        str(logo_image),
    ],
    check=True,
)
art = Image.open(logo_image).convert("RGBA")
symbol = material("Methodist emblem", art.crop((0, 0, 250, 400)), 0.43, 0, 0.17)
wordmark = material("Church logotype", art, 0.42, 0, 0.18)
origin = (0.3, 0, 12.5)
angle = -pi / 4
quad(-6.81, 19.32, 0.265, 1.49, 2.31, symbol)
angle = 0
origin = (0, 0, 0)
quad(16, 4.22, 5.19, 3.74, 1.23, wordmark)
zone = "1F reception"


def groundwall(a, b, m):
    wall(a, b, 0.03, 3.88, 0.13, m, "ground")


groundwall((13.98, -4.15), (13.98, 5), stone)
groundwall((17.99, -4.15), (17.99, 5), oak)
groundwall((13.98, -4.15), (17.99, -4.15), plaster)
groundwall((14, -1.62), (16.15, -1.62), plaster)
groundwall((16.15, -4.15), (16.15, -1.62), plaster)
box(16, 3.86, 0.45, 4.2, 0.23, 9.45, base)
# Wayfinding poster, recessed display and door to the left side of the lobby.
notice = material(
    "Visitor information",
    letter("오목천교회\n\n3F   대예배실\n\n1F   OMC 카페", "273c57", (256, 512), "f4f2ec"),
    0.58,
    0,
    0.26,
)
box(14.2, 1.16, 0.38, 0.18, 2.21, 0.82, dark)
quad(14.297, 1.2, 0.38, 0.75, 1.91, notice, -pi / 2)
box(14.33, 0.096, 0.38, 0.78, 0.1, 1.06, dark, solid="ground")
box(14.09, 1.27, 3.05, 0.13, 2.41, 1.25, pale)
box(14.17, 1.26, 3.05, 0.044, 2.32, 1.11, base)
box(14.24, 1.19, 2.69, 0.071, 0.47, 0.037, metal)
box(16, 0.065, 1.33, 3.35, 0.02, 1.14, fabric)

for x in np.linspace(14, 18, 25):
    box(x, 3.69, 1, 0.014, 0.09, 8.05, metal)
for z in np.linspace(-3, 5, 48):
    box(16, 3.69, z, 4, 0.09, 0.013, metal)
for x in [14.74, 17.22]:
    for z in [-2, 0, 2, 4]:
        cyl(x, 3.62, z, 0.11, 0.045, white)
for j in range(9):
    box(17.06, 0.126 + j * 0.162, -1.16 - j * 0.33, 1.78, 0.165, 0.34, base, solid="ground")
    box(17.06, 0.192 + j * 0.162, -0.998 - j * 0.33, 1.67, 0.024, 0.017, gold)
box(14.86, 1.91, -1.512, 0.15, 2.95, 0.13, white)
box(14.86, 2.21, -1.513, 1.49, 0.15, 0.13, white)
quad(17.898, 2.12, 2.32, 1.25, 0.42, wordmark, pi / 2)
quad(17.898, 1.73, 2.32, 1.79, 0.46, welcome, pi / 2)
# Simplified continents of the cut wooden wall sculpture.
continents = [
    [
        (0, 0.39),
        (0.11, 0.33),
        (0.04, 0.27),
        (0.13, 0.25),
        (0.25, 0.20),
        (0.32, 0.09),
        (0.4, 0.12),
        (0.41, 0.21),
        (0.48, 0.13),
        (0.73, 0.10),
        (0.75, 0.17),
        (0.95, 0.18),
        (0.9, 0.29),
        (0.83, 0.3),
        (0.85, 0.35),
        (0.76, 0.44),
        (0.71, 0.56),
        (0.65, 0.55),
        (0.62, 0.61),
        (0.53, 0.48),
        (0.47, 0.61),
        (0.39, 0.47),
        (0.3, 0.51),
        (0.22, 0.4),
        (0.11, 0.45),
    ],
    [
        (0.18, 0.41),
        (0.26, 0.45),
        (0.32, 0.59),
        (0.37, 0.6),
        (0.31, 0.72),
        (0.26, 0.85),
        (0.18, 0.89),
        (0.15, 0.74),
        (0.13, 0.64),
        (0.03, 0.61),
        (0.02, 0.51),
        (0.08, 0.44),
    ],
    [(0.78, 0.73), (0.89, 0.61), (0.92, 0.67), (0.95, 0.71), (0.93, 0.85), (0.83, 0.8), (0.76, 0.85)],
    [
        (1.44, 0.14),
        (1.58, 0.1),
        (1.72, 0.17),
        (1.91, 0.1),
        (1.9, 0.21),
        (1.86, 0.26),
        (1.9, 0.31),
        (1.83, 0.35),
        (1.73, 0.46),
        (1.73, 0.52),
        (1.62, 0.48),
        (1.54, 0.33),
        (1.5, 0.22),
    ],
    [
        (1.75, 0.49),
        (1.88, 0.56),
        (1.96, 0.64),
        (1.9, 0.73),
        (1.84, 0.89),
        (1.86, 1),
        (1.79, 0.94),
        (1.76, 0.84),
        (1.74, 0.72),
        (1.69, 0.63),
    ],
    [(1.94, 0.09), (2.03, 0.07), (2.01, 0.2), (1.94, 0.25), (1.91, 0.18)],
]
for contour in continents:
    poly = [(17.857, 3.17 - 2.54 * py, -1.22 + 2.86 * px) for px, py in contour]
    face(poly, walnut)
    for a, b in zip(poly, poly[1:] + poly[:1]):
        face([a, b, (17.94, b[1], b[2]), (17.94, a[1], a[2])], onyx)
# Café
zone = "1F cafe"
groundwall((-0.86, 5.64), (8.85, 5.64), plaster)
groundwall((8.85, 5.64), (8.85, 14.65), oak)
groundwall((-0.86, 5.64), (-0.86, 14.65), plaster)
for x in [-1.34, 11.41]:
    box(x, 1.83, 9.94, 0.62 if x < 0 else 5.05, 3.66, 9, deep)
box(4, 3.96, 10, 10, 0.22, 9.45, plaster)
for x, z, w, d in [
    (4, 6.3, 9.65, 1.3),
    (4, 13.84, 9.65, 1.51),
    (-0.2, 10, 1.45, 6.38),
    (8.13, 10, 1.41, 6.38),
]:
    box(x, 3.62, z, w, 0.24, d, cream)
    box(x, 3.76, z, w + 0.095, 0.04, d + 0.095, white)
    for i in range(-2, 3):
        for j in range(3):
            cyl(
                x + (1.95 * i if w > d else 0.19 * j - 0.19),
                3.49,
                z + (0.19 * j - 0.19 if w > d else 1.28 * i),
                0.058,
                0.023,
                white,
            )
box(4, 1.79, 5.74, 9.34, 3.43, 0.13, onyx)
box(4, 1.89, 5.83, 5.4, 2.17, 0.13, cream)
quad(4, 2.09, 5.92, 2.94, 0.68, cafe)
box(7.65, 0.588, 9.47, 1.6, 1.08, 5.68, oak, solid="ground")
box(7.65, 1.14, 9.47, 1.68, 0.09, 5.79, ivory)
box(8.69, 2.07, 9.36, 0.18, 2.31, 5.59, onyx)
for y in [1.59, 2.29]:
    box(8.48, y, 9.5, 0.45, 0.06, 5.53, walnut)
for j in range(8):
    cyl(8.48, 1.75, 8 + j * 0.33, 0.098, 0.24, cream)
    cyl(8.48, 2.46, 8.17 + j * 0.28, 0.087, 0.25, bronze)
for z in [8.2, 9.4]:
    box(7.56, 1.53, z, 0.68, 0.68, 0.99, metal)
    box(7.19, 1.49, z, 0.14, 0.4, 0.91, onyx)
    for off in [-0.2, 0.2]:
        cyl(7.06, 1.275, z + off, 0.077, 0.15, cream)
        box(7.06, 1.74, z + off, 0.25, 0.09, 0.07, dark)
# Soft benches and circular tables
for x, z, w, d in [(1.54, 9.5, 3.04, 0.89), (4.6, 8, 1.05, 3.39)]:
    box(x, 0.28, z, w, 0.48, d, onyx, solid="ground")
    box(x, 0.54, z, w + 0.02, 0.096, d + 0.02, cream)
for x, z in [(0.52, 7.08), (2.58, 7.08), (5.89, 11.88), (0.67, 11.89), (2.36, 11.89), (5.87, 8.48)]:
    cyl(x, 0.812, z, 0.481, 0.052, cream, 24)
    cyl(x, 0.424, z, 0.055, 0.74, dark)
    cyl(x, 0.069, z, 0.27, 0.042, dark)
    block([(x + dx, z + dz) for dx, dz in ((-0.39, -0.39), (0.39, -0.39), (0.39, 0.39), (-0.39, 0.39))])
    for dz in [-0.73, 0.73]:
        cyl(x, 0.265, z + dz, 0.219, 0.45, cream if x < 2 else onyx)
        cyl(x, 0.52, z + dz, 0.229, 0.06, fabric)
# Conceal closed ancillary spaces behind the public rooms.
wall((-1.81, 14.48), (14, 14.48), 3.91, 7.17, 0.11, deep)

# Third-floor hall. Local +x runs NW, +z NE. This keeps the building's
# diagonal seating axis continuous between plan, camera and collision data.
zone = "3F sanctuary"
origin = (0, 8.6, 0)
angle = -3 * pi / 4
hall = [
    (-7, -16.8),
    (7, -16.8),
    (18.35, -1.81),
    (8.11, 8.9),
    (7.52, 12.34),
    (-4.5, 12.34),
    (-4.5, 11.20),
    (-11.33, 4.32),
    (-12.73, 4.32),
    (-18.46, -1.2),
    (-8.38, -11.38),
    (-8.38, -16.8),
]
face([(x, 0.012, z) for x, z in reversed(hall)], carpet)
face([(x, 12.99, z) for x, z in hall], plaster)
for a, b in zip(hall, hall[1:] + hall[:1]):
    wall(a, b, 0, 12.99, 0.18, plaster, "hall")
    wall(a, b, 0.03, 0.23, 0.21, oak)
    wall(a, b, 4.85, 7.1, 0.31, lath)
    wall(a, b, 4.8, 4.86, 0.32, gold)
    wall(a, b, 7.12, 7.2, 0.35, white)
# Wide platform, centre steps and the elevated communion table.
box(0, 0.36, -12.14, 15.3, 0.71, 6.28, ivory, solid="hall")
for j in range(4):
    w = 11.9 - j * 0.29
    box(0, 0.096 + j * 0.176, -7.75 - j * 0.353, w, 0.179, 0.357, ivory, solid="hall")
    box(0, 0.161 + j * 0.176, -7.567 - j * 0.353, w, 0.021, 0.014, gold)
box(0, 1.26, -10.16, 1.55, 1.10, 0.69, walnut)
box(0, 1.85, -10.17, 2.01, 0.11, 1.13, pew)
box(0, 0.807, -10.16, 1.78, 0.12, 0.98, pew)
for x in [-0.67, 0.67]:
    box(x, 1.34, -9.79, 0.11, 0.96, 0.08, pew)
    cyl(x, 2.053, -10.22, 0.018, 0.32, dark, 8)
    box(x, 2.207, -10.18, 0.045, 0.049, 0.19, dark)
cyl(0, 1.98, -10.16, 0.035, 0.17, brass)
box(0, 1.268, -9.803, 0.033, 0.45, 0.036, brass)
box(0, 1.36, -9.803, 0.285, 0.035, 0.036, brass)
for x in [3.12, 4.14]:
    box(x, 1.26, -11.2, 0.71, 1.09, 0.19, walnut)
    box(x, 1.45, -11.08, 0.62, 0.62, 0.11, fabric)
    box(x, 1.1, -10.86, 0.69, 0.15, 0.59, walnut)
    for dx in [-0.29, 0.29]:
        box(x + dx, 0.93, -10.6, 0.076, 0.43, 0.052, walnut)
for x in [-1.49, 1.49]:
    box(x, 0.91, -9.97, 0.42, 0.42, 0.48, onyx)
    box(x, 1.16, -9.97, 0.15, 0.06, 0.1, dark)
# Central white cross in the tall split between curved ribbed walls.
box(0, 6.85, -15.31, 6.5, 12.27, 0.31, ivory)
for x in [-2.55, 2.55]:
    box(x, 6.85, -15.02, 0.52, 12.29, 0.45, cream)
    box(x * 0.893, 6.85, -14.98, 0.11, 12.28, 0.086, gold)
box(0, 9.72, -14.92, 0.131, 4.37, 0.13, white)
box(0, 10.76, -14.92, 2.51, 0.141, 0.13, white)
box(0, 6.1, -14.16, 6.5, 2.35, 0.64, lath)
# An embracing screen wall. Each wing transitions from the tall fluting
# behind the pulpit to shallower ribs under the side balcony.
for sign in [-1, 1]:

    def curve(t, sign=sign):
        return (sign * (3.05 + t * 10.35), -14.69 + 10.78 * t**1.33)

    for i in range(40):
        a, b = curve(i / 40), curve((i + 1) / 40)
        wall(a, b, 0.16, 10.85, 0.19, walnut)
        wall((a[0], a[1] + 0.32), (b[0], b[1] + 0.32), 4.8, 7.21, 0.66, lath)
        wall((a[0], a[1] + 0.33), (b[0], b[1] + 0.33), 4.76, 4.83, 0.67, gold)
        wall(a, b, 10.6, 10.74, 0.31, white)
        for j in [0, 0.5]:
            x, z = curve((i + j) / 40)
            box(x, 5.42, z + 0.08, 0.104, 10.73, 0.19, lath)
    for i in range(8):
        x, z = curve((i + 0.4) / 8)
        cyl(x, 10.79, z + 0.17, 0.105, 0.19, gold, 8)
# Fine LED enclosure and suspended line arrays
box(0, 5.66, -11.29, 11.98, 2.78, 0.25, onyx)
box(0, 5.66, -11.15, 11.77, 2.59, 0.052, screen)
for x in [-4.99, 4.99]:
    box(x, 8.94, -10.93, 0.055, 4.37, 0.071, onyx)
    for j in range(5):
        box(x, 7.61 + j * 0.27, -10.81 - j * 0.067, 0.69, 0.25, 0.44, onyx)
        box(x, 7.61 + j * 0.27, -10.57 - j * 0.067, 0.61, 0.205, 0.043, dark)
# Sculpted side soffits, skylights and rows of recessed lights.
for sign in [-1, 1]:
    for z in np.linspace(-8.1, 8, 6):
        box(sign * 5.73, 11.97, z, 5.47, 1.99, 3.27, plaster)
        box(sign * 2.96, 11.05, z, 0.125, 0.092, 3.27, gold)
        for x in [3.96, 5.93, 7.54]:
            for dz in [-0.8, 0.8]:
                cyl(sign * x, 10.947, z + dz, 0.13, 0.035, white, 10)
    for z in np.linspace(-5.9, 5.9, 5):
        width = 7.46 - abs(z) * 1.005
        box(sign * (8.43 + width / 2), 9.02, z, width, 3.95, 3, plaster)
        box(sign * 8.4, 9.05, z, 0.046, 3.83, 3.02, lath)
        for x in np.arange(9.12, 8.39 + width, 1.54):
            cyl(sign * x, 6.974, z, 0.115, 0.055, white, 10)
    for z in [-6.82, 1.9, 7.11]:
        box(sign * 5.8, 10.91, z, 1.04, 0.09, 1.04, cream)
        for i in range(-3, 4):
            box(sign * 5.8, 10.852, z + i * 0.1, 0.74, 0.023, 0.025, metal)
for z in [-8, -1, 6]:
    box(0, 12.76, z + 0.84, 5.4, 0.34, 1.72, cream)
    box(0, 12.57, z + 0.84, 4.81, 0.051, 1.32, white)
    for k in [-0.3, 0.3]:
        box(0, 11.8, z + k, 6, 0.057, 0.062, dark)
    for i in range(9):
        x = -2.52 + i * 0.63
        box(x, 11.8, z, 0.05, 0.05, 0.66, dark)
        cyl(x, 11.49, z, 0.133, 0.4, onyx)
        cyl(x, 11.27, z, 0.115, 0.048, white)


# Fan of varnished pews. Each bench assembly has one solid collision hull.
def bench(x, z, w, rot):
    def part(dx, y, dz, a, h, d, m, solid=None):
        box(
            x + dx * cos(rot) - dz * sin(rot),
            y,
            z + dx * sin(rot) + dz * cos(rot),
            a,
            h,
            d,
            m,
            rot,
            solid,
        )

    part(0, 0.409, 0, w, 0.112, 0.54, pew, "hall")
    part(0, 0.487, -0.03, w - 0.09, 0.061, 0.41, fabric)
    part(0, 0.718, 0.225, w - 0.09, 0.42, 0.079, pew)
    part(0, 0.937, 0.231, w + 0.011, 0.073, 0.101, lath)
    part(0, 0.61, 0.306, w - 0.34, 0.062, 0.13, walnut)
    part(0, 0.68, 0.371, w - 0.34, 0.079, 0.038, pew)
    part(0, 0.221, 0.091, w - 0.33, 0.132, 0.061, walnut)
    for a in [w / 2 - 0.056, -w / 2 + 0.056]:
        part(a, 0.42, 0.071, 0.115, 0.81, 0.53, pew)
        part(a, 0.798, -0.022, 0.123, 0.077, 0.48, lath)
        part(a, 0.098, 0.072, 0.131, 0.18, 0.572, walnut)


for side in [-1, 1]:
    for row in range(14):
        bench(side * 2.78, -5.6 + row * 0.974, 3.72, 0)
    for row in range(12):
        z = -5.04 + row * 1.04
        width = max(2.18, min(6.12, 6.51 - abs(z + 0.95) * 0.72))
        bench(side * (5.912 + width * 0.5), z, width, -side * 0.365)
# Choir risers and music stands
for i in range(6):
    x = 10.12 + i * 0.832
    box(x, 0.144 + i * 0.135, -3.62, 0.87, 0.288 + i * 0.27, 4.72, oak, solid="hall")
    box(x, 0.68 + i * 0.27, -3.62, 0.71, 0.13, 4.68, pew)
    box(x + 0.29, 0.955 + i * 0.27, -3.62, 0.11, 0.59, 4.68, pew)
    for z in [-5.78, -3.62, -1.49]:
        box(x, 0.46 + i * 0.27, z, 0.56, 0.36, 0.12, pew)
for x in np.linspace(-13, 13, 7):
    z = -6.78 if abs(x) < 9 else 0.25
    cyl(x, 0.135, z, 0.28, 0.085, dark)
    cyl(x, 0.608, z, 0.024, 1, dark, 8)
    box(x, 1.13, z, 0.69, 0.39, 0.041, onyx)
# Gloss black grand piano, short pedals and individual keys
box(7.4, 0.97, -6.96, 1.63, 0.37, 1.71, onyx, solid="hall")
cyl(7.4, 0.97, -7.795, 0.81, 0.365, onyx, 20)
box(7.4, 1.32, -6.33, 0.87, 0.39, 0.048, onyx)
box(7.4, 1.34, -6.29, 0.64, 0.31, 0.027, cream)
for x in [6.8, 8]:
    box(x, 0.416, -6.38, 0.14, 0.84, 0.137, onyx)
    cyl(x, 0.046, -6.38, 0.098, 0.08, brass)
for j in range(36):
    box(6.661 + j * 0.042, 0.946, -5.98, 0.04, 0.045, 0.23, cream)
    if j % 7 not in [2, 6]:
        box(6.681 + j * 0.042, 0.98, -6.024, 0.028, 0.049, 0.128, onyx)
box(7.4, 0.47, -5.48, 0.84, 0.183, 0.33, onyx)
# Balcony face and rear door jambs.
box(0, 4.49, 9.35, 10.65, 0.38, 5.31, plaster)
box(0, 5.22, 6.83, 10.65, 1.29, 0.29, lath)
box(0, 5.91, 6.83, 10.71, 0.079, 0.33, walnut)
for x in [-2.87, 0, 2.87]:
    cyl(x, 4.26, 7.16, 0.12, 0.053, white)
    box(x, 1.41, 12.17, 2.43, 2.8, 0.19, walnut)
    for k in [-0.125, 0.125]:
        box(x + k, 1.23, 12.05, 0.038, 0.654, 0.068, brass)
# A visitor camera is provided for inspection in the editable Blender scene.
scene = bpy.context.scene
for (section, name), (vertices, faces, uvs) in data.items():
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(MATERIALS[name][0])
    if any(node.type == "TEX_IMAGE" for node in mesh.materials[0].node_tree.nodes):
        layer = mesh.uv_layers.new(name="Metres")
        layer.data.foreach_set("uv", np.asarray(uvs, dtype=np.float32).ravel())
    mesh.update()
    obj = bpy.data.objects.new(section + " | " + name, mesh)
    group = bpy.data.collections.get(section)
    if not group:
        group = bpy.data.collections.new(section)
        scene.collection.children.link(group)
    group.objects.link(obj)
from mathutils import Vector


def camera(name, eye, target, lens):
    cam = bpy.data.cameras.new(name)
    cam.lens = lens
    obj = bpy.data.objects.new(name, cam)
    scene.collection.objects.link(obj)
    obj.location = Vector((eye[0], -eye[2], eye[1]))
    obj.rotation_euler = (
        (Vector((target[0], -target[2], target[1])) - obj.location).to_track_quat("-Z", "Y").to_euler()
    )
    return obj


camera("Sanctuary", (6.45, 10.5, -6.45), (-7, 13.96, 7), 20)
camera("Lobby", (16, 1.65, 5.32), (16, 1.63, -1), 19)
camera("Cafe", (3.51, 1.64, 13.91), (3.93, 1.61, 6.22), 19)
scene.camera = camera("Street", (46, 12, 74), (2, 16, 3), 33)
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        area.spaces.active.region_3d.view_perspective = "CAMERA"
        area.spaces.active.overlay.show_overlays = False
        area.spaces.active.shading.color_type = "TEXTURE"
scene.world = bpy.data.worlds.new("Afternoon")
scene.world.color = (0.66, 0.77, 0.89)
scene.render.engine = "CYCLES"
scene.cycles.samples = 12
scene.cycles.use_denoising = False
scene.render.resolution_x = 1600
scene.render.resolution_y = 960
for name, kind, pos, power, color, r in [
    ("Sun", "SUN", (32, 48, 55), 2.4, (1, 0.88, 0.74), 0.07),
    ("Sanctuary ceiling", "POINT", (0, 16, 0), 790, (1, 0.88, 0.76), 3),
    ("Chancel", "POINT", (-6, 15, 6), 650, (1, 0.89, 0.8), 2),
    ("Lobby ceiling", "POINT", (16, 3.35, 1), 170, (1, 0.91, 0.81), 1),
    ("Cafe ceiling", "POINT", (4, 3.15, 9), 200, (1, 0.91, 0.81), 1),
]:
    light = bpy.data.lights.new(name, kind)
    light.energy = power
    light.color = color
    obj = bpy.data.objects.new(name, light)
    scene.collection.objects.link(obj)
    obj.location = (pos[0], -pos[2], pos[1])
    obj.rotation_euler = (-obj.location).to_track_quat("-Z", "Y").to_euler()
    if kind == "POINT":
        light.shadow_soft_size = r
    else:
        light.angle = r
(ROOT / "blender").mkdir(exist_ok=True)
(ROOT / "public/collision.json").write_text(json.dumps(collision, separators=(",", ":")) + "\n")
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "blender/church.blend"), compress=True)
bpy.ops.export_scene.gltf(
    filepath=str(ROOT / "public/church.glb"),
    export_format="GLB",
    export_yup=True,
    export_materials="EXPORT",
    export_lights=False,
    export_cameras=False,
    export_animations=False,
    export_image_format="AUTO",
)
