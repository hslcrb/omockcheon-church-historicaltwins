import * as T from 'three'

let seed = 39814
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const pick = (a) => a[Math.floor(rand() * a.length)]
const loader = new T.TextureLoader()
function texture(name, normal = false) {
  const t = loader.load('/art/' + name + '.webp')
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  if (!normal) t.colorSpace = T.SRGBColorSpace
  return t
}
function ground(name, color, scale) {
  const map = texture(name),
    normalMap = texture(name + '_n', true)
  for (const t of [map, normalMap]) t.repeat.setScalar(1 / scale)
  return new T.MeshStandardMaterial({
    map,
    normalMap,
    color,
    normalScale: new T.Vector2(0.52, 0.52),
    roughness: 0.9,
  })
}
function facade(kind) {
  const canvas = document.createElement('canvas'),
    light = canvas.cloneNode()
  light.width = light.height = canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d'),
    l = light.getContext('2d')
  const rect = (col, ...coord) => {
    c.fillStyle = col
    c.fillRect(...coord)
  }
  rect('#f9f8f3', 0, 0, 1024, 1024)
  if (kind === 'brick') {
    for (let j = 0; j < 100; j++)
      for (let i = -1; i <= 32; i++) {
        const v = 184 + rand() * 70
        rect('rgb(' + v + ',' + v * 0.92 + ',' + v * 0.87 + ')', i * 32 + (j % 2) * 16, j * 10.24, 30, 9)
      }
  }
  for (let j = 0; j < 4; j++) {
    const y = j * 256
    const shadow = c.createLinearGradient(0, y, 0, y + 58)
    shadow.addColorStop(0, '#24273572')
    shadow.addColorStop(1, '#28253100')
    rect(shadow, 0, y, 1024, 58)
    rect('#504f5650', 0, y + 2, 1024, 2)
    for (let i = 0; i < 4; i++) {
      const x = i * 256
      const w = kind === 'brick' ? 145 : kind === 'metal' ? 190 : 226
      const h = kind === 'metal' ? 58 : kind === 'brick' ? 119 : 177
      const a = x + (256 - w) / 2,
        b = y + 33
      if (kind === 'metal') for (let t = 0; t < 256; t += 16) rect('#0002', x + t, y, 2, 256)
      rect('#493e3b44', a - 3, b + 7, w + 8, h + 8)
      rect('#323940', a - 2, b - 2, w + 4, h + 4)
      rect('#c9cace', a, b, w, h)
      const cols = kind === 'brick' ? 2 : 4
      for (let k = 0; k < cols; k++) {
        const left = a + 5 + (k * (w - 6)) / cols,
          ww = (w - 6) / cols - 4
        const g = c.createLinearGradient(0, b, 0, b + h)
        const v = rand()
        g.addColorStop(0, v < 0.5 ? '#314453' : '#607784')
        g.addColorStop(0.55, v < 0.5 ? '#6c899d' : '#98aeb9')
        g.addColorStop(1, '#263338')
        rect(g, left, b + 5, ww, h - 10)
        if (rand() < 0.44) rect('#edeadc80', left, b + 5, ww, rand() * (h - 10))
        if (rand() < 0.34) {
          l.fillStyle = pick(['#ffdd98', '#ffebc9', '#ffc083'])
          l.fillRect(left, b + 5, ww, h - 10)
        }
        if (h > 100) rect('#eeeeec', left, b + h * 0.72, ww, 4)
      }
      rect('#f1efef', a - 5, b + h, w + 10, 4)
      if (kind !== 'metal' && rand() > 0.37) {
        rect('#2225', a + 7, b + h + 11, 66, 44)
        rect('#dedcd8', a + 4, b + h + 8, 64, 41)
        for (let t = 0; t < 34; t += 4) rect('#838280', a + 10, b + h + 12 + t, 41, 2)
      }
    }
  }
  for (let i = 0; i < 80000; i++)
    rect(rand() < 0.5 ? '#0000000d' : '#ffffff11', rand() * 1024, rand() * 1024, 2, 2)
  const [map, emissiveMap] = [canvas, light].map((c) => {
    const t = new T.CanvasTexture(c)
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 4
    return t
  })
  return new T.MeshStandardMaterial({
    map,
    emissiveMap,
    emissive: 0xffffff,
    emissiveIntensity: 0,
    roughness: 0.63,
  })
}

// One indexed mesh per material, with per-vertex ambient occlusion.
class Batch {
  p = []
  u = []
  c = []
  i = []
  point(x, y, z, u, v, color, shade = 1) {
    this.p.push(x, y, z)
    this.u.push(u, v)
    this.c.push(color.r * shade, color.g * shade, color.b * shade)
  }
  quad(a, b, c, d, col = 0xffffff, uv = [0, 0, 1, 1], ao = 1) {
    const n = this.p.length / 3,
      color = new T.Color(col),
      [s, t, u, v] = uv
    this.point(...a, s, t, color, ao)
    this.point(...b, u, t, color, ao)
    this.point(...c, u, v, color)
    this.point(...d, s, v, color)
    this.i.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  patch(poly, y, col = 0xffffff) {
    if (poly.length < 3) return
    const pts = poly.map(([x, z]) => new T.Vector2(x, z)),
      color = new T.Color(col)
    const n = this.p.length / 3
    for (const [x, z] of poly) this.point(x, y, z, x, -z, color)
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(pts, [])) this.i.push(n + a, n + c, n + b)
  }
  add(scene, mat, cast = false) {
    if (!this.i.length) return
    const g = new T.BufferGeometry()
    for (const [k, arr, size] of [
      ['position', this.p, 3],
      ['uv', this.u, 2],
      ['color', this.c, 3],
    ])
      g.setAttribute(k, new T.Float32BufferAttribute(arr, size))
    g.setIndex(this.i)
    g.computeVertexNormals()
    mat.vertexColors = true
    mat.side = T.DoubleSide
    const mesh = new T.Mesh(g, mat)
    mesh.castShadow = cast
    mesh.receiveShadow = true
    scene.add(mesh)
    return mesh
  }
}
const unit = ([x, z], [a, b]) => {
  const n = Math.hypot(a - x, b - z) || 1
  return [(a - x) / n, (b - z) / n]
}
function ribbon(batch, points, width, y, color, offset = 0) {
  let v = 0,
    prev
  for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i]
    const a = i ? unit(points[i - 1], points[i]) : unit(points[i], points[i + 1])
    const b = i + 1 < points.length ? unit(points[i], points[i + 1]) : a
    const k = Math.max(0.68, 1 + a[0] * b[0] + a[1] * b[1])
    const edge = (d) => [x + ((a[1] + b[1]) * d) / k, y, z - ((a[0] + b[0]) * d) / k]
    const l = edge(offset - width / 2),
      r = edge(offset + width / 2)
    if (i) {
      const t = v + Math.hypot(x - points[i - 1][0], z - points[i - 1][1])
      batch.quad(prev[0], prev[1], r, l, color, [0, v, width, t])
      v = t
    }
    prev = [l, r]
  }
}
function hills(scene, terrain) {
  const g = new T.PlaneGeometry(12000, 12000, 200, 200)
  g.rotateX(-Math.PI / 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      d = Math.max(Math.abs(x - 350), Math.abs(z - 150))
    const h = Math.max(0, terrain[Math.floor(i / 201)][i % 201] + 12)
    p.setY(i, -5 + T.MathUtils.smoothstep(d, 2080, 2670) * h)
  }
  g.computeVertexNormals()
  scene.add(new T.Mesh(g, new T.MeshLambertMaterial({ color: 0x395646 })))
}
// Bake the projected silhouettes of distant blocks into one alpha mask. The
// detailed near-field shadows still come from the directional light.
function skylineShadows(scene, buildings) {
  const surface = document.createElement('canvas')
  surface.width = surface.height = 3072
  const c = surface.getContext('2d')
  c.scale(3072 / 4600, 3072 / 4600)
  c.translate(1900, 2100)
  c.fillStyle = '#091829'
  function shape(poly) {
    c.beginPath()
    for (const p of poly) c.lineTo(...p)
    c.fill()
  }
  for (const [h, , poly] of buildings) {
    if (Math.hypot(...poly[0]) < 74) continue
    const projected = poly.map(([x, z]) => [x - h * 1.29, z + h * 0.04])
    shape(projected)
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      shape([poly[i], poly[j], projected[j], projected[i]])
    }
  }
  const map = new T.CanvasTexture(surface)
  const material = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.37 })
  const shadow = new T.Mesh(new T.PlaneGeometry(4600, 4600), material)
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(400, 0.026, 200)
  scene.add(shadow)
  return material
}

export function city(scene, geo, terrain) {
  const b = Object.fromEntries(
    'grass lawn field soil water pave road line dash roof metal brick tower wall parking tree0 tree1 tree2 shade'
      .split(' ')
      .map((k) => [k, new Batch()]),
  )
  const size = 4700,
    mask = document.createElement('canvas')
  mask.width = mask.height = size
  const ctx = mask.getContext('2d', { willReadFrequently: true })
  ctx.translate(2000, 2100)
  function mark(poly, color, width = 0) {
    ctx.beginPath()
    for (const [x, z] of poly) ctx.lineTo(x, z)
    if (width) {
      ctx.lineWidth = width
      ctx.strokeStyle = color
      ctx.stroke()
    } else {
      ctx.fillStyle = color
      ctx.fill()
    }
  }
  hills(scene, terrain)
  b.grass.patch(
    [
      [-3800, -3800],
      [3800, -3800],
      [3800, 3800],
      [-3800, 3800],
    ],
    -0.16,
    0xa4edb9,
  )
  for (const [type, poly] of geo.areas) {
    if (['park', 'forest', 'grass', 'cemetery'].includes(type)) {
      b.lawn.patch(poly, -0.085, type === 'forest' ? 0x7fc688 : 0xaff392)
      mark(poly, type === 'forest' ? '#f00' : '#0f0')
    } else if (type === 'field') b.field.patch(poly, -0.12, pick([0xf4ce95, 0xc8ea76, 0xa3d252]))
    else {
      b.soil.patch(poly, -0.13, type === 'industrial' ? 0xe4e3ea : 0xe2e2df)
      if (type === 'residential' || type === 'school') mark(poly, '#0f0')
    }
  }
  for (const line of geo.rail) {
    ribbon(b.road, line, 3.2, -0.03, 0x8a817c)
    for (const side of [-0.718, 0.718]) ribbon(b.line, line, 0.12, 0.014, 0x828283, side)
  }
  for (const poly of geo.water) {
    b.water.patch(poly, -0.062)
    mark(poly, 'black')
  }
  for (const [width, kind, line] of geo.roads) {
    if (line.length < 2) continue
    mark(line, 'black', width + 2)
    if (kind === 'path') {
      ribbon(b.pave, line, width, -0.038, 0xc5b8a5)
      continue
    }
    ribbon(b.pave, line, width + (width >= 6 ? 3.4 : 1), -0.047, 0xbdb7ac)
    ribbon(b.road, line, width, -0.02, width >= 7 ? 0xd0d0d0 : 0xffffff)
    if (width >= 5.8) {
      for (const a of [-1, 1]) ribbon(b.line, line, 0.13, -0.006, 0xe3d9bd, a * (width / 2 - 0.28))
      ribbon(width < 9 ? b.line : b.dash, line, 0.16, -0.004, width < 9 ? 0xffc444 : 0xfff9e3)
      if (width > 11) for (const a of [-1, 1]) ribbon(b.dash, line, 0.13, -0.005, 0xfff9e3, a * 3.2)
    }
  }
  const trees = []
  for (const [h, type, poly] of geo.buildings) {
    if (poly.length < 3) continue
    mark(poly, 'black')
    mark([...poly, poly[0]], 'black', 3)
    const tower = type === 'apartment' || h >= 25
    const mat = tower
      ? b.tower
      : type === 'industrial'
        ? b.metal
        : type === 'house'
          ? b.brick
          : pick([b.brick, b.tower])
    const col = tower
      ? pick([0xfff9ef, 0xf1ede7, 0xfaf4de, 0xe1e1de])
      : mat === b.metal
        ? 0xc4c8cf
        : pick([0xb07660, 0x92665a, 0xd9c3a6, 0xede2d3, 0xb7a99e, 0xd3c9b1])
    const roof = tower ? 0xadb8b6 : pick([0x798889, 0x4b8078, 0x679690, 0xb8b0a8, 0x447798, 0xab6755])
    b.roof.patch(poly, h, roof)
    const ccw = T.ShapeUtils.isClockWise(poly.map((p) => new T.Vector2(...p)))
    for (let i = 0; i < poly.length; i++) {
      const [x, z] = poly[i],
        [X, Z] = poly[(i + (ccw ? 1 : poly.length - 1)) % poly.length]
      const w = Math.hypot(x - X, z - Z)
      const face = w < (tower ? 5 : 2.2) ? b.wall : mat
      face.quad(
        [x, -0.2, z],
        [X, -0.2, Z],
        [X, h, Z],
        [x, h, z],
        col,
        [0, 0, Math.max(1, Math.round(w / 3.6)) / 4, Math.max(1, Math.round(h / 3.1)) / 4],
        0.53,
      )
      b.wall.quad([x, h - 0.09, z], [X, h - 0.09, Z], [X, h + 0.46, Z], [x, h + 0.46, z], 0xcac6bc)
    }
  }
  // The forecourt aligns with the SE-facing church.
  const local = (x, z) => [0.8603 * x + 0.5098 * z, -0.5098 * x + 0.8603 * z]
  const lot = [local(-38, -34), local(34, -34), local(34, 23), local(-38, 23)]
  b.parking.patch(lot, -0.013)
  mark(lot, 'black')
  for (let i = -31; i < 16; i += 5) trees.push([...local(i, -26), 6 + rand() * 6])
  for (const x of [-29, -24, -18, -12, 27, 31]) trees.push([...local(x, 17), 4 + rand() * 4])
  for (let i = -20; i < 18; i += 7) trees.push([...local(-32, i), 6 + rand() * 5])
  const occ = ctx.getImageData(0, 0, size, size).data
  function plant(x, z, street = false) {
    const k = (Math.round(x) + 2000 + size * (Math.round(z) + 2100)) * 4
    if (occ[k + 3] && !occ[k] && !occ[k + 1]) return
    if (!street && !occ[k] && rand() > (occ[k + 1] ? 0.32 : 0.034)) return
    trees.push([x, z, (street ? 4 : 5) + rand() * (street ? 4 : 9)])
  }
  for (let i = 0; i < 43000; i++) plant(-1640 + rand() * 4090, -1770 + rand() * 3800)
  for (const [width, , line] of geo.roads) {
    if (width < 7) continue
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1],
        [X, Z] = line[i],
        [u, v] = unit(line[i - 1], line[i])
      for (let a = 9; a < Math.hypot(X - x, Z - z) - 5; a += 14) {
        const d = (rand() > 0.5 ? -1 : 1) * (width / 2 + 1.8)
        plant(x + u * a - v * d, z + v * a + u * d, true)
      }
    }
  }
  for (const [x, z, h] of trees) {
    const crown = rand() < 0.08 ? b.tree2 : rand() > 0.33 ? b.tree0 : b.tree1
    const color = pick([0xd3e0ab, 0xf9eabb, 0x9db780, 0xdbe89d, 0xc8d997])
    const phase = rand() * Math.PI
    for (let i = 0; i < 3; i++) {
      const dx = Math.sin(phase + (i * Math.PI) / 3) * h * 0.41,
        dz = Math.cos(phase + (i * Math.PI) / 3) * h * 0.41
      crown.quad(
        [x - dx, -0.2, z - dz],
        [x + dx, -0.2, z + dz],
        [x + dx, h, z + dz],
        [x - dx, h, z - dz],
        color,
        [0, 0, 1, 1],
        0.5,
      )
    }
    const r = h * 0.51
    b.shade.quad(
      [x - r, 0.004, z + r],
      [x + r, 0.004, z + r],
      [x + r, 0.004, z - r],
      [x - r, 0.004, z - r],
    )
  }
  const grass = ground('grass_ground', 0xffffff, 5)
  for (const key of ['grass', 'lawn', 'field']) b[key].add(scene, grass)
  const floor = ground('concrete_floor_02', 0xffffff, 9)
  for (const key of ['soil', 'roof']) b[key].add(scene, floor)
  b.parking.add(scene, ground('brick_pavement_02', 0xd9d6cf, 4))
  b.pave.add(scene, ground('concrete_pavement', 0xffffff, 3))
  b.road.add(scene, ground('asphalt_02', 0xffffff, 5))
  b.water.add(scene, new T.MeshStandardMaterial({ color: 0x507579, roughness: 0.19, metalness: 0.52 }))
  b.line.add(scene, new T.MeshLambertMaterial())
  const dash = new T.DataTexture(new Uint8Array([255, 255, 255, 255, 255, 255, 255, 0]), 1, 2)
  dash.wrapT = T.RepeatWrapping
  dash.repeat.y = 0.14
  dash.needsUpdate = true
  b.dash.add(scene, new T.MeshLambertMaterial({ map: dash, alphaTest: 0.5 }))
  b.wall.add(scene, new T.MeshLambertMaterial(), true)
  const facades = ['tower', 'brick', 'metal'].map((k) => {
    const mat = facade(k)
    b[k].add(scene, mat, true)
    return mat
  })
  const foliage = ['tree0', 'tree1', 'tree2'].map((key) => {
    const mat = new T.MeshBasicMaterial({ map: texture(key), alphaTest: 0.48 })
    b[key].add(scene, mat, true)
    return mat
  })
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const c = canvas.getContext('2d'),
    g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, '#14200ed0')
  g.addColorStop(1, '#14200e00')
  c.fillStyle = g
  c.fillRect(0, 0, 64, 64)
  b.shade.add(
    scene,
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false }),
  )
  const shadows = skylineShadows(scene, geo.buildings)
  return (dusk) => {
    shadows.opacity = dusk ? 0.14 : 0.37
    for (const mat of foliage) mat.color.set(dusk ? 0x807c82 : 0xffffff)
    for (const mat of facades) mat.emissiveIntensity = dusk ? 0.9 : 0
  }
}
