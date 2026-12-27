"""Blender 4.3: blender -b --python-exit-code 1 -P scripts/district.py"""
import json
import random
import tempfile
from collections import defaultdict
from math import cos, hypot, pi, sin
from pathlib import Path

import bpy
import numpy as np
from PIL import Image, ImageDraw
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'public/art'
TEMP = tempfile.TemporaryDirectory()
rng = random.Random(481)
geo = json.loads((ROOT / 'public/geo.json').read_text())
terrain = json.loads((ROOT / 'public/terrain.json').read_text())
bpy.ops.wm.open_mainfile(filepath=str(ROOT / 'blender/church.blend'))
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene

# Rotate the entire landmark, including its cameras and lighting, toward Maesonggosaek-ro.
rotation = Matrix.Rotation(.535, 4, 'Z')
for obj in list(scene.objects):
    if not obj.parent:
        obj.matrix_world = rotation @ obj.matrix_world
    if obj.type == 'CAMERA':
        obj.data.clip_end = 15000


def facade(kind):
    """A repeat spans four bays and four storeys. Recesses, frames, blinds and AC units."""
    tower = kind == 'tower'
    panel = kind == 'metal'
    color = '#efe9df' if tower else '#bfc8d0' if panel else '#b5846f'
    img = Image.new('RGB', (1024, 1024), color)
    draw = ImageDraw.Draw(img)
    rect = draw.rectangle
    if panel:
        for x in range(0, 1024, 13):
            rect((x, 0, x + 1, 1023), '#979fa9')
    elif not tower:
        for j in range(128):
            for i in range(-1, 34):
                x, y = i*32 + j%2*16, j*8
                v = rng.randrange(98, 165)
                rect((x, y, x + 30, y + 6), (v + 35, v, v - 12))
    for y in range(0, 1024, 256):
        rect((0, y, 1024, y+4), '#787269')
        for x in range(0, 1024, 256):
            w, h = (210, 172) if tower else (208, 58) if panel else (140, 115)
            a, b = x + (256-w)//2, y+36
            rect((a-4, b-4, a+w+4, b+h+5), '#514f49')
            rect((a, b, a+w, b+h), '#ede8dc')
            cols = 4 if tower else 2
            for k in range(cols):
                left, right = a+k*w//cols+4, a+(k+1)*w//cols-4
                c = rng.choice(['#364655', '#68849c', '#454849', '#588096'])
                rect((left, b+4, right, b+h-4), c)
                if rng.random() < .51:
                    rect((left, b+4, right, b+rng.randint(10, h-5)), '#a8a7a2')
                if not panel:
                    rect((left, b+h*.74, right, b+h*.74+4), '#cfc9bf')
            rect((a-6, b+h+4, a+w+6, b+h+11), '#e2dfd5')
            if not panel and rng.random() < .53:
                rect((a+5, b+h+13, a+58, b+h+40), '#534b45')
                rect((a+8, b+h+12, a+62, b+h+35), '#dad9d4')
                for t in range(12):
                    rect((a+10+t*3, b+h+15, a+11+t*3, b+h+32), '#92948a')
    output = Path(TEMP.name) / (kind + '.jpg')
    img.save(output, quality=93)
    return output


def packed(path, normal=False):
    image = bpy.data.images.load(str(path), check_existing=True)
    if normal:
        image.colorspace_settings.name = 'Non-Color'
    if not image.packed_file:
        image.pack()
    return image


def material(name, color='ffffff', tex=None, *, normal=False, alpha=False, rough=.76):
    mat = bpy.data.materials.new('Omokcheon · ' + name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    connect = mat.node_tree.links.new
    shader = nodes.get('Principled BSDF')
    rgba = tuple((n/255)**2.2 for n in bytes.fromhex(color)) + (1.,)
    shader.inputs['Base Color'].default_value = mat.diffuse_color = rgba
    shader.inputs['Roughness'].default_value = rough
    if tex:
        node = nodes.new('ShaderNodeTexImage')
        node.image = packed(tex)
        node.location = (-930, 290)
        if color == 'ffffff':
            connect(node.outputs['Color'], shader.inputs['Base Color'])
        else:
            tint = nodes.new('ShaderNodeMixRGB')
            tint.location = (-480, 290)
            tint.blend_type = 'MULTIPLY'
            tint.inputs[0].default_value = 1
            tint.inputs[2].default_value = rgba
            connect(node.outputs['Color'], tint.inputs[1])
            connect(tint.outputs[0], shader.inputs['Base Color'])
        if alpha:
            connect(node.outputs['Alpha'], shader.inputs['Alpha'])
        if normal:
            bump = nodes.new('ShaderNodeTexImage')
            bump.image = packed(tex.with_name(tex.stem + '_n.webp'), True)
            bump.location = (-930, -100)
            n = nodes.new('ShaderNodeNormalMap')
            n.location = (-480, -100)
            n.inputs['Strength'].default_value = .58
            connect(bump.outputs['Color'], n.inputs['Color'])
            connect(n.outputs[0], shader.inputs['Normal'])
        nodes.active = node
    return mat


def ground(name, tex, tint='ffffff'):
    return material(name, tint, ART / (tex+'.webp'), normal=True)


grass = ground('Grass', 'grass_ground')
woods = ground('Woodland', 'grass_ground', '8baf6b')
fields = [ground('Crops', 'grass_ground', c) for c in ('e8c77e','b6bb6c','ceb065')]
base = ground('Concrete', 'concrete_floor_02')
paving = ground('Walkways', 'concrete_pavement')
lot = ground('Forecourt', 'brick_pavement_02')
asphalt = ground('Roads', 'asphalt_02')
line = material('White paint', 'e4dec6')
yellow = material('Yellow paint', 'ffc345')
water = material('Water', '4d7c83', rough=.14)
parapet = material('Edge trim', 'c9c8bb')
roof = [ground('Roofs', 'concrete_floor_02', c) for c in ('89a3a1','668b9a','abc7c3','bb7a69','a0aba7')]
large = material('Apartment', tex=facade('tower'))
brick = material('Brick', tex=facade('brick'))
metal = material('Factory', tex=facade('metal'))
trees = [material('Tree '+str(i), tex=ART / f'tree{i}.webp', alpha=True) for i in range(3)]
batches = defaultdict(lambda: ([], [], []))


def face(mat, coords, uv):
    vertices, faces, uvs = batches[mat]
    first = len(vertices)
    vertices.extend(coords)
    faces.append(tuple(range(first, first+len(coords))))
    uvs.extend(uv)


def quad(mat, a, b, c, d, w=1., h=1.):
    face(mat, [a,b,c,d], [(0,0),(w,0),(w,h),(0,h)])


def winding(poly):
    # Map z points South. Winding must be reversed before extrusion for Blender's north +Y.
    if sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(poly, poly[1:]+poly[:1])) > 0:
        return poly[::-1]
    return poly


def patch(mat, poly, height, scale=5.):
    p = winding(poly)
    face(mat, [(x,-z,height) for x,z in p], [(x/scale,-z/scale) for x,z in p])


def ribbon(mat, path, width, h, offset=0, scale=4.):
    for a,b in zip(path,path[1:]):
        dx,dz = b[0]-a[0], b[1]-a[1]
        length = hypot(dx,dz)
        if length < .001:
            continue
        def edge(p, sign):
            d = (offset+width*sign*.5)/length
            return p[0]+dz*d, -p[1]+dx*d, h
        quad(mat, edge(a,-1), edge(b,-1), edge(b,1), edge(a,1), length/scale,width/scale)


def local(x,z):
    return x*cos(.535)+z*sin(.535), z*cos(.535)-x*sin(.535)


# 1 m occupancy grid for wooded areas and setbacks.
mask = Image.new('L', (4200,3900), 1)
draw = ImageDraw.Draw(mask)
def mark(poly, value, width=0):
    points = [(round(x+1700),round(z+1800)) for x,z in poly]
    if width:
        draw.line(points, fill=value, width=round(width), joint='curve')
    else:
        draw.polygon(points, fill=value)


patch(grass, [(-2300,-2300),(3000,-2300),(3000,2600),(-2300,2600)], -.16)
for kind, poly in geo['areas']:
    if kind in ['forest','park','grass','cemetery']:
        patch(woods if kind=='forest' else grass,poly,-.085)
        mark(poly, 3 if kind=='forest' else 2)
    elif kind=='field':
        patch(rng.choice(fields),poly,-.12)
    else:
        patch(base,poly,-.13,9)
for poly in geo['water']:
    patch(water, poly, -.062)
    mark(poly, 0)
for path in geo['rail']:
    ribbon(asphalt,path,3.2,-.03)
    for off in (-.718,.718):
        ribbon(parapet,path,.12,.014,off)
    mark(path,0,5)
for width,kind,path in geo['roads']:
    mark(path, 0, width+3)
    ribbon(paving,path,width+(0 if kind=='path' else 3.4 if width>=6 else 1),-.047)
    if kind=='path':
        continue
    ribbon(asphalt,path,width,-.02)
    if width>=5.8:
        for sign in (-1,1):
            ribbon(line,path,.13,-.006,sign*(width/2-.28))
        ribbon(yellow,path,.16,-.004)
for h,kind,p in geo['buildings']:
    mark(p,0)
    mark(p+[p[0]],0,3)
    tower = h>=25 or kind=='apartment'
    surface = large if tower else metal if kind=='industrial' else brick
    patch(roof[-1] if tower else rng.choice(roof),p,h,8)
    poly = winding(p)
    for (x,z),(u,v) in zip(poly,poly[1:]+poly[:1]):
        w = hypot(u-x,v-z)
        wall = surface if w >= (5 if tower else 2.2) else parapet
        quad(wall,(x,-z,-.18),(u,-v,-.18),(u,-v,h),(x,-z,h),
             max(1,round(w/3.6))/4,max(1,round(h/3.1))/4)
        quad(parapet,(x,-z,h-.02),(u,-v,h-.02),(u,-v,h+.39),(x,-z,h+.39))

forecourt = [local(-38,-34), local(34,-34), local(34,23), local(-38,23)]
patch(lot, forecourt,-.013,4)
mark(forecourt,0)
for i in range(10):
    x = -29+i*2.55
    ribbon(line,[local(x,17.6),local(x,22.7)],.105,.004)
for i in range(9):
    ribbon(line,[local(21.5+i*.86,24),local(21.5+i*.86,52)],.42,.003)


def tree(x,z,h):
    mat = rng.choices(trees,weights=[.55,.37,.08])[0]
    phase = rng.random()*pi
    for t in (phase,phase+pi/3,phase+2*pi/3):
        a,b = cos(t)*h*.41,sin(t)*h*.41
        quad(mat,(x-a,-z-b,-.19),(x+a,-z+b,-.19),(x+a,-z+b,h),(x-a,-z-b,h))


for i in range(-31,16,5):
    tree(*local(i,-26),rng.uniform(6,12))
for i in [-29,-24,-18,-12,27,31]:
    tree(*local(i,17),rng.uniform(4,8))
for i in range(-20,18,7):
    tree(*local(-32,i),rng.uniform(6,11))
for _ in range(62000):
    x,z = rng.randrange(4200),rng.randrange(3900)
    if rng.random() < [0,.038,.36,1][mask.getpixel((x,z))]:
        tree(x-1700,z-1800,rng.uniform(5,14))

district = bpy.data.collections.new('Omokcheon · District')
scene.collection.children.link(district)


def mesh_object(name, vertices, faces, uv, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(mat)
    layer = mesh.uv_layers.new(name='Metres')
    layer.data.foreach_set('uv', np.asarray(uv, dtype=np.float32).ravel())
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    district.objects.link(obj)
    return obj


for mat,(vertices,faces,uv) in batches.items():
    mesh_object(mat.name,vertices,faces,uv,mat)

# Match the web scene's transition from the flat play surface to the surveyed horizon.
vertices, faces, uv = [], [], []
for row,values in enumerate(terrain):
    for col,elevation in enumerate(values):
        x,z = (col-100)*60, (row-100)*60
        d = max(abs(x-350),abs(z-150))
        t = min(1,max(0,(d-2080)/590))
        vertices.append((x,-z,-5+t*t*(3-2*t)*max(0,elevation+12)))
        if row and col:
            i = row*201+col
            face_ids = (i,i-201,i-202,i-1)
            faces.append(face_ids)
            uv.extend([(vertices[k][0]/36,vertices[k][1]/36) for k in face_ids])
hills = mesh_object('Copernicus · Horizon',vertices,faces,uv,woods)
hills.data.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))

scene.world.use_nodes = True
nodes = scene.world.node_tree.nodes
env = nodes.new('ShaderNodeTexEnvironment')
env.image = packed(ART/'kloofendal_48d_partly_cloudy_puresky.webp')
env.location = (-520,260)
bg = nodes.get('Background')
scene.world.node_tree.links.new(env.outputs['Color'],bg.inputs['Color'])
bg.inputs['Strength'].default_value = 1.16
scene.view_settings.exposure = .55

def camera(name, eye, aim, lens):
    data = bpy.data.cameras.new(name)
    data.lens = lens
    data.clip_end = 20000
    obj = bpy.data.objects.new(name,data)
    district.objects.link(obj)
    obj.location = eye
    obj.rotation_euler = (Vector(aim)-obj.location).to_track_quat('-Z','Y').to_euler()
    return obj


scene.camera = camera('01 · Church approach',(72,-84,27),(0,0,15),38)
camera('02 · Station & church',(-247,-288,171),(130,-60,4),31)
camera('03 · Suwon skyline',(-950,-830,490),(564,-160,28),34)
camera('04 · Map overview',(400,-150,6450),(400,-150,0),31)
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        view = area.spaces.active
        view.clip_end = 20000
        view.region_3d.view_perspective = 'CAMERA'
        view.overlay.show_overlays = False

# Include redistribution notices in the standalone file.
for doc in ('art.md','map.md','church.md'):
    text = bpy.data.texts.new(doc)
    text.write((ROOT/'docs'/doc).read_text())
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.resolution_percentage = 100
scene.render.engine = 'CYCLES'
scene.cycles.samples = 64
scene.cycles.transparent_max_bounces = 16
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = '//omokcheon.png'
assert not any(i.source=='FILE' and not i.packed_file for i in bpy.data.images)
output = ROOT/'blender/district.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(output),compress=True)
print('District:',len(scene.objects),'objects,',len(bpy.data.images),'packed images,',output.stat().st_size,'bytes')
