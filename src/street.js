// Street furniture and traffic for the flat, metre-based Omokcheon map.
// Local +Z is forward. Each prototype is merged before it is instanced.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function street(T, scene, geo, camera) {
  const group = new T.Group()
  group.name = '오목천동 · 거리'
  scene.add(group)
  const pi = Math.PI,
    up = new T.Vector3(0, 1, 0),
    V = (x, y, z) => new T.Vector3(x, y, z)
  const matrix = (x, y, z, a = 0) => new T.Matrix4().makeRotationY(a).setPosition(x, y, z)
  const metal = 0x737f82,
    charcoal = 0x273039,
    white = 0xf2eee4,
    ink = 0x151e27
  const steel = 0xafb5b3,
    glass = 0x436578,
    yellow = 0xf4b617
  const surface = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.66, metalness: 0.12 })
  const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.33, metalness: 0.25 })
  const cube = new T.BoxGeometry(),
    cylinder = new T.CylinderGeometry(1, 1, 1, 7)
  let parts = []
  const place = (shape, colour, transform) => {
    const p = shape.clone().applyMatrix4(transform)
    const colors = new Float32Array(p.attributes.position.count * 3)
    const c = new T.Color(colour)
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
    p.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(p)
  }
  const box = (x, y, z, w, h, d, c) => place(cube, c, matrix(x, y, z).scale(V(w, h, d)))
  const rod = (a, b, r, c) => {
    const delta = b.clone().sub(a)
    const m = new T.Matrix4().makeRotationFromQuaternion(
      new T.Quaternion().setFromUnitVectors(up, delta.clone().normalize()),
    )
    place(cylinder, c, m.scale(V(r, delta.length(), r)).setPosition(a.clone().lerp(b, 0.5)))
  }
  const finish = () => {
    const g = mergeGeometries(parts)
    parts = []
    return g
  }
  function batch(geometry, poses, material = surface, shadow = true) {
    const mesh = new T.InstancedMesh(geometry, material, poses.length)
    poses.forEach((pose, i) => mesh.setMatrixAt(i, pose))
    mesh.receiveShadow = true
    mesh.castShadow = shadow
    group.add(mesh)
    return mesh
  }
  // Roadside fixtures use actual road segment lengths and offsets.
  const lamps = [],
    mast = [],
    cables = []
  const mastKeys = new Set()
  for (const [w, k, p] of geo.roads) {
    if (!['primary', 'secondary', 'tertiary', 'trunk', 'residential'].includes(k)) continue
    for (let i = 1; i < p.length; i++) {
      const [x, z] = p[i - 1],
        dx = p[i][0] - x,
        dz = p[i][1] - z,
        l = Math.hypot(dx, dz)
      if (l < 35) continue
      const a = Math.atan2(dx, dz),
        c = dz / l,
        s = dx / l
      const side = w * 0.5 + 0.63
      const pos = (t, u) => [x + t * s + u * c, z + t * c - u * s]
      const nearChurch = Math.min(Math.hypot(x, z), Math.hypot(...p[i])) < 200
      if (k !== 'residential' && !(nearChurch && k === 'primary' && w === 6.5)) {
        for (let d = 18; d < l - 8; d += 42) {
          const [px, pz] = pos(d, -side)
          const range = Math.hypot(px, pz)
          if (range > 26 && range < 875) lamps.push(matrix(px, 0, pz, a + pi / 2))
        }
      }
      if ((k === 'residential' || (k === 'primary' && w === 5.5)) && l >= 67 && Math.hypot(x, z) < 340) {
        const n = Math.ceil(l / 42)
        let last = null
        for (let j = 0; j <= n; j++) {
          const t = 4 + (j * (l - 8)) / n,
            [px, pz] = pos(t, -side - 0.56)
          if (Math.hypot(px, pz) < 25 || Math.hypot(px - 74, pz - 40) < 22) {
            last = null
            continue
          }
          const key = Math.round(px / 3) + ',' + Math.round(pz / 3)
          if (mastKeys.has(key)) {
            last = null
            continue
          }
          mastKeys.add(key)
          mast.push(matrix(px, 0, pz, a))
          if (last !== null) {
            for (const offset of [-0.76, 0, 0.76]) {
              const points = []
              for (let h = 0; h <= 4; h++) {
                const f = h / 4,
                  [cx, cz] = pos(last + (t - last) * f, -side - 0.56 + offset)
                points.push(V(cx, 10.68 - 2.55 * f * (1 - f), cz))
              }
              cables.push(points)
            }
          }
          last = t
        }
      }
    }
  }
  rod(V(0, 0, 0), V(0, 8, 0), 0.082, metal)
  rod(V(0, 0, 0), V(0, 1.08, 0), 0.15, charcoal)
  rod(V(0, 7.89, 0), V(0, 8.42, 1.47), 0.064, metal)
  box(0, 8.4, 1.65, 0.41, 0.12, 0.99, charcoal)
  box(0, 8.32, 1.65, 0.34, 0.08, 0.81, 0xfff4cb)
  batch(finish(), lamps, surface, false)
  rod(V(0, 0, 0), V(0, 10.6, 0), 0.149, 0xa69e8e)
  box(0, 10.32, 0, 1.87, 0.115, 0.108, charcoal)
  for (const x of [-0.76, 0, 0.76]) {
    rod(V(x, 10.3, 0), V(x, 10.7, 0), 0.06, ink)
    for (const h of [10.5, 10.6]) rod(V(x, h, 0), V(x, h + 0.04, 0), 0.108, white)
  }
  for (const x of [-0.4, 0.4]) {
    rod(V(x, 8.16, 0), V(x, 9, 0), 0.246, metal)
    rod(V(x, 8.96, 0), V(x, 9.04, 0), 0.265, steel)
    box(x * 0.5, 8.19, 0, 0.51, 0.09, 0.17, ink)
  }
  for (let j = 0; j < 5; j++)
    rod(V(0, 0.5 + j * 0.28, 0), V(0, 0.65 + j * 0.28, 0), 0.155, j % 2 ? ink : yellow)
  batch(finish(), mast)
  // One line buffer for the sagging overhead wires.
  if (cables.length) {
    const wire = []
    for (const line of cables)
      for (let i = 1; i < line.length; i++) wire.push(...line[i - 1].toArray(), ...line[i].toArray())
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(wire, 3))
    group.add(
      new T.LineSegments(
        g,
        new T.LineBasicMaterial({ color: 0x222632, transparent: true, opacity: 0.66 }),
      ),
    )
  }

  // The signs share one texture atlas. Type is rendered in Korean on both
  // the front and reverse faces, with independent transforms for each.
  const atlas = document.createElement('canvas')
  atlas.width = 1024
  atlas.height = 1024
  const ctx = atlas.getContext('2d')
  const label = (row, title, sub, bg, exit = 0) => {
    ctx.save()
    ctx.translate(0, 256 * row)
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 1024, 256)
    ctx.strokeStyle = 'white'
    ctx.lineWidth = 6
    ctx.strokeRect(12, 12, 1000, 232)
    function line(text, size, x, y, color = '#fff') {
      ctx.fillStyle = color
      ctx.textAlign = 'center'
      ctx.font = 'bold ' + size + 'px "Noto Sans KR","Malgun Gothic",sans-serif'
      ctx.fillText(text, x, y)
    }
    line(title, 123, exit ? 570 : 512, 144)
    line(sub, 59, exit ? 570 : 512, 215)
    if (exit) {
      ctx.beginPath()
      ctx.fillStyle = '#ffcb12'
      ctx.arc(141, 128, 96, 0, 2 * pi)
      ctx.fill()
      line('K247', 54, 141, 146, '#202425')
      line(String(exit), 150, 900, 180, '#ffcb12')
    }
    ctx.restore()
  }
  label(0, '매송고색로', 'Maesonggosaek-ro', '#135d9a')
  for (let i = 1; i <= 3; i++) label(i, '오목천역', 'Omokcheon', '#152a44', i)
  const signs = []
  function board(pose, w, h, y, z, index) {
    const panel = new T.PlaneGeometry(w, h)
    for (let i = 0; i < 4; i++) {
      const uv = panel.attributes.uv
      uv.setXY(i, 0.002 + 0.996 * uv.getX(i), 0.75 - index * 0.25 + 0.002 + 0.246 * uv.getY(i))
    }
    signs.push(panel.applyMatrix4(pose.clone().multiply(matrix(0, y, z))))
  }
  const crossing = Math.atan2(0.86, -0.51)
  const signalPoses = []
  for (const [x, z, a, w, roadSign] of [
    [57.1, 12.85, crossing, 30, true],
    [296, 186, -0.29, 18, false],
    [307.9, -134.3, crossing, 11, false],
    [-154, 148, crossing, 16, false],
  ]) {
    const base = matrix(x, 0, z, a)
    const span = w / 2
    for (let i = -span + 0.52; i < span; i += 1.06) box(i, 0.009, 0, 0.49, 0.008, 3.9, white)
    for (const side of [-1, 1]) box(side * w * 0.25, 0.009, side * 4, w * 0.46, 0.008, 0.38, white)
    batch(finish(), [base], surface, false)
    for (const side of [-1, 1]) {
      const post = base
        .clone()
        .multiply(matrix(side * (span + 0.52), 0, side * 2.36, side === 1 ? 0 : pi))
      signalPoses.push(post)
      if (roadSign) {
        board(post, 2.83, 0.699, 5.81, 0.14, 0)
        board(post.clone().multiply(matrix(0, 0, 0, pi)), 2.83, 0.699, 5.81, 0.14, 0)
      }
    }
  }
  rod(V(0, 0, 0), V(0, 6.68, 0), 0.113, charcoal)
  rod(V(0.1, 5.22, 0), V(-5, 5.22, 0), 0.08, charcoal)
  rod(V(0, 6.52, 0), V(-4.2, 5.25, 0), 0.025, metal)

  box(-3.8, 5.22, 0.14, 2.21, 0.64, 0.2, ink)
  for (let i = 0; i < 4; i++) {
    const x = -4.58 + i * 0.52
    rod(V(x, 5.22, 0.24), V(x, 5.22, 0.29), 0.192, i === 3 ? 0x20fb8b : 0x394044)
    box(x, 5.44, 0.38, 0.43, 0.065, 0.31, ink)
  }
  box(0, 2.5, 0, 0.54, 0.85, 0.37, ink)
  rod(V(0, 2.7, 0.18), V(0, 2.7, 0.2), 0.13, 0xe53827)
  batch(finish(), signalPoses)
  box(0, 5.81, 0, 2.85, 0.72, 0.23, metal)
  batch(finish(), signalPoses.slice(0, 2))

  // Marker coordinates follow OSM K247 exits. Canopies and stair
  // details are approximations. The underground railway is not traversable.
  const exits = [
    [390.5, 141.5, -0.91],
    [320.4, 196.8, -0.91],
    [275.7, 188.9, 2.25],
  ].map(([x, z, a], i) => {
    const m = matrix(x, 0, z, a)
    board(m, 5.44, 1.14, 3.38, 4.26, i + 1)
    return m
  })
  box(0, 0.105, 0, 5.8, 0.22, 9, 0x8b8c8c)
  box(0, 0.225, 0, 4.99, 0.03, 7.7, 0x273340)
  box(0, 3.38, 4.07, 5.48, 1.19, 0.35, ink)
  box(0, 4.03, 0, 5.86, 0.23, 8.6, steel)
  box(0, 3.91, 0, 5.9, 0.08, 8.69, yellow)
  box(0, 1.91, -3.84, 5.2, 3.58, 0.24, glass)
  for (const s of [-1, 1]) {
    box(s * 2.65, 0.64, 0, 0.34, 1.04, 8.54, metal)
    box(s * 2.65, 2.49, 0, 0.1, 2.67, 7.9, glass)
    box(s * 1.76, 2.68, -3.54, 1.1, 0.64, 0.11, white)
    box(s * 1.21, 3.77, 0, 0.22, 0.13, 7.5, 0xfffbe8)
    for (let k = -4; k <= 4; k += 2) box(s * 2.65, 2, k, 0.19, 3.96, 0.21, steel)
    rod(V(s * 2.32, 0.95, -2.9), V(s * 2.32, 1.16, 4.47), 0.052, steel)
  }
  for (let j = 0; j < 8; j++) box(0, 0.25, 3.7 - j * 0.78, 4.8, 0.03, 0.096, metal)
  for (let j = -4; j <= 4; j++) box(0.48 * j, 0.255, 4.2, 0.42, 0.06, 0.45, yellow)
  batch(finish(), exits)
  const texture = new T.CanvasTexture(atlas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  group.add(new T.Mesh(mergeGeometries(signs), new T.MeshBasicMaterial({ map: texture })))

  // A stone forecourt, tactile strip, benches, bicycle stands, and maps.
  // Keep a clear central walk from each sign out to the adjacent path.
  const tile = new T.TextureLoader().load('/art/concrete_pavement.webp')
  tile.colorSpace = T.SRGBColorSpace
  tile.wrapS = tile.wrapT = T.RepeatWrapping
  tile.repeat.set(5, 7)
  tile.anisotropy = 4
  const forecourt = new T.PlaneGeometry(15, 22).rotateX(-pi / 2).translate(0, 0.016, 4)
  batch(forecourt, exits, new T.MeshStandardMaterial({ map: tile, color: 0xd5c8b1 }), false)
  for (const side of [-1, 1]) {
    box(7.52 * side, 0.035, 4, 0.19, 0.14, 22, metal)
    box(3.52 * side, 0.05, 9, 0.19, 0.038, 12, steel)
    for (let j = 0; j < 6; j++) {
      const z = 4.92 + j * 1.84
      rod(V(6.3 * side, 0.01, z), V(6.3 * side, 1, z), 0.081, charcoal)
      rod(V(6.3 * side, 0.81, z), V(6.3 * side, 0.92, z), 0.086, yellow)
    }
    for (const z of [2.1, -2.1]) {
      for (const leg of [-0.81, 0.81]) box(4.57 * side, 0.28, z + leg, 0.56, 0.49, 0.13, metal)
      for (let j = 0; j < 5; j++) {
        box((4.23 + j * 0.16) * side, 0.51, z, 0.138, 0.078, 2.29, 0x9c6440)
        box(4.23 * side, 0.62 + j * 0.099, z, 0.064, 0.084, 2.29, 0x885431)
      }
      for (let j = 0; j < 3; j++)
        box(5.8 * side, 0.34 + j * 0.1, z, 1.32, 0.57, 3.15, j === 0 ? metal : 0x495b35)
    }
    for (let k = 0; k < 3; k++) {
      const j = 4.1 + k * 0.66
      for (const z of [7.53, 8.43]) rod(V(side * j, 0, z), V(side * j, 0.8, z), 0.034, steel)
      rod(V(side * j, 0.8, 7.53), V(side * j, 0.8, 8.43), 0.034, steel)
    }
  }
  for (let i = 0; i < 27; i++) box(0, 0.035, 4.75 + i * 0.39, 0.375, 0.032, 0.372, 0xe9b533)
  box(0, 0.12, 4.69, 5.94, 0.16, 0.4, 0x9e9c97)
  box(0, 0.085, 5.04, 5.94, 0.08, 0.35, 0xb7b5ad)
  // Centre balustrade and side glazing around the stair opening.
  box(0, 0.54, 0.21, 0.16, 0.67, 7.6, steel)
  rod(V(0, 0.91, -3.8), V(0, 1.25, 4.2), 0.072, charcoal)
  for (let j = 0; j < 3; j++) {
    const z = -2.8 + j * 2.54
    for (const side of [-1, 1]) box(side * 2.5, 1.48, z, 0.05, 0.16, 2.42, yellow)
    box(0, 3.72, z, 5.26, 0.12, 0.16, metal)
  }
  box(0, 1.91, -3.68, 4.97, 3.53, 0.07, 0x172535)
  box(0, 2.8, -3.52, 3.98, 0.086, 0.06, 0xffde90)
  batch(finish(), exits)

  // Station approach and raised planters along the Suin Line park path.
  const deck = matrix(352.1, 0.008, 172.2, -0.91)
  const pavers = tile.clone()
  pavers.repeat.set(2, 19)
  batch(
    new T.PlaneGeometry(7.9, 62).rotateX(-pi / 2),
    [deck],
    new T.MeshStandardMaterial({ map: pavers }),
    false,
  )
  for (const side of [-1, 1]) {
    box(side * 3.81, 0.071, 0, 0.25, 0.24, 62, 0xa19a87)
    for (let i = -3; i <= 3; i++) {
      const z = 8 * i
      box(side * 4.61, 0.29, z, 1.43, 0.52, 6.52, 0xb4aa93)
      box(side * 4.61, 0.62, z, 1.38, 0.32, 6.29, 0x52643c)
      for (let k = 0; k < 10; k++) {
        box(
          side * (4.54 + 0.07 * Math.sin(k)),
          0.78,
          z - 2.82 + 0.62 * k,
          1.27,
          0.22 + 0.28 * Math.abs(Math.sin(i + k)),
          0.61,
          k % 2 ? 0x687b3e : 0x71804e,
        )
      }
    }
  }
  batch(finish(), [deck])

  // Vehicle silhouettes use a tapered greenhouse, belt line and lower skirt.
  // Wheel pairs, mirrors, brake lights and plates share the body draw call.
  function wheels(x, z, y, r) {
    for (const s of [-1, 1]) {
      const center = V(s * x, y, z)
      rod(center, V(s * (x + 0.23), y, z), r, 0x17191b)
      rod(center, V(s * (x + 0.245), y, z), r * 0.64, steel)
      rod(center, V(s * (x + 0.25), y, z), r * 0.29, metal)
    }
  }
  function taper(y, z, w, h, d, top, shift, colour) {
    const form = cube.clone(),
      pos = form.attributes.position
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) * h > 0) {
        pos.setX(i, pos.getX(i) * 0.87)
        pos.setZ(i, (pos.getZ(i) * top + shift) / d)
      }
    }
    form.computeVertexNormals()
    place(form, colour, matrix(0, y, z).scale(V(w, Math.abs(h), d)))
  }
  function car(c) {
    taper(0.48, 0, 1.83, -0.43, 4.43, 4.24, 0, c)
    box(0, 0.36, 0, 1.76, 0.26, 4.35, ink)
    taper(0.75, 0, 1.86, 0.32, 4.55, 4.32, 0, c)
    taper(1.18, -0.21, 1.62, 0.54, 2.87, 1.65, -0.1, 0x29404b)
    taper(1.47, -0.31, 1.43, 0.08, 1.75, 1.39, 0, c)
    for (const s of [-1, 1]) {
      rod(V(0.81 * s, 0.9, 1.23), V(0.707 * s, 1.44, 0.51), 0.046, c)
      rod(V(0.81 * s, 0.9, -1.64), V(0.707 * s, 1.44, -1.13), 0.075, c)
      rod(V(0.81 * s, 0.9, -0.4), V(0.707 * s, 1.44, -0.4), 0.053, ink)
      box(0.89 * s, 0.985, 0.72, 0.24, 0.115, 0.17, c)
      box(0.902 * s, 0.78, -0.55, 0.05, 0.05, 0.23, metal)
      box(0.902 * s, 0.78, 0.32, 0.05, 0.05, 0.23, metal)
      box(0.641 * s, 0.729, 2.215, 0.44, 0.128, 0.08, 0xfff8db)
      box(0.637 * s, 0.765, -2.215, 0.455, 0.13, 0.11, 0xdc2318)
      box(0, 0.48, 2.19 * s, 0.49, 0.14, 0.07, white)
      wheels(0.716, s * 1.434, 0.37, 0.331)
    }
    box(0, 0.706, 2.231, 0.81, 0.207, 0.049, ink)
    box(0, 0.735, 2.26, 0.765, 0.02, 0.01, steel)
    return finish()
  }
  function bus(c) {
    box(0, 1.72, 0, 2.41, 2.71, 10.74, white)
    box(0, 0.86, 0, 2.48, 1.01, 10.81, c)
    box(0, 2.134, 0, 2.49, 1.42, 10.84, ink)
    box(0, 3.132, 0, 1.87, 0.33, 4.1, 0xc8cac6)
    for (const s of [-1, 1]) {
      wheels(1.041, s * 3.41, 0.543, 0.499)
      box(1.28 * s, 2.45, 4.96, 0.17, 0.34, 0.18, ink)
      box(0.884 * s, 0.882, 5.443, 0.47, 0.22, 0.084, 0xfff7cd)
      box(1.014 * s, 0.855, -5.435, 0.21, 0.69, 0.085, 0xff3526)
      box(0, 1.22, 5.422 * s, 2.47, 0.08, 0.067, white)
      for (let z = -4.51; z < 5.1; z += 1.31) box(1.244 * s, 2.04, z, 0.052, 1.09, 1.211, glass)
    }
    box(0, 1.904, 5.422, 2.13, 1.22, 0.043, glass)
    box(0, 2.665, 5.462, 1.27, 0.09, 0.03, yellow)
    for (const z of [4.51, -1.31]) box(-1.25, 1.517, z, 0.07, 2.227, 1.036, ink)
    return finish()
  }
  // A pair of continuous through-routes avoiding teleports at the church.
  // Route vertices follow the divided carriageways and their shared section.
  const outbound = [
    [-1245.4, 112.4],
    [-904.8, 111.2],
    [-429.1, 166.4],
    [-201, 167],
    [-157.7, 149.7],
    [-116.2, 130.6],
    [65.1, 22.6],
    [79.4, 6],
    [101.9, -12.2],
    [151.4, -43.2],
    [276.3, -116.7],
    [307.9, -134.3],
    [512.6, -212.3],
    [563, -227.2],
    [685.7, -269.9],
    [812.3, -311.2],
    [871.4, -331.7],
    [2500, -900.8],
  ]
  const inbound = [
    [1461.3, -554],
    [875, -346],
    [812.4, -324.2],
    [681.6, -278.6],
    [612.2, -256.6],
    [512.6, -212.3],
    [307.9, -134.3],
    [276.3, -116.7],
    [151.4, -43.2],
    [101.9, -12.2],
    [71.4, -4.8],
    [45, 4.8],
    [-137.4, 112.8],
    [-206.2, 143.6],
    [-427.8, 157.2],
    [-857.8, 104.7],
    [-1242.8, 102.4],
  ]
  function stream(points, v) {
    const path = points.map(([x, z], i) => {
      const [px, pz] = points[Math.max(i - 1, 0)]
      const [nx, nz] = points[Math.min(i + 1, points.length - 1)]
      const length = Math.hypot(nz - pz, nx - px)
      const offset = x > 96 && x < 520 ? 1.93 : 0.23
      return V(x - (offset * (nz - pz)) / length, 0, z + (offset * (nx - px)) / length)
    })
    const route = new T.CatmullRomCurve3(path, false, 'catmullrom', 0.08)
    route.arcLengthDivisions = 2200
    const total = route.getLength()
    // Precompute two-metre samples. Sampling by arc length keeps the
    // vehicles at uniform speed over the unevenly spaced map vertices.
    const samples = route.getSpacedPoints(Math.ceil(total / 2))
    return { total, v, samples }
  }
  const streams = [stream(outbound, 11.65), stream(inbound, 10.5)]
  const models = [
    car(0xe9e9e7),
    car(0xa4b1b8),
    car(0x26303a),
    car(0x454849),
    car(0xb72d29),
    bus(0x27a477),
  ]
  const fleet = models.map(() => [])
  for (const route of streams) {
    const count = Math.floor(route.total / 48)
    for (let i = 0; i < count; i++) {
      const type = i % 19 === 0 ? 5 : i % 7 === 1 ? 4 : i % 4
      fleet[type].push({ route, start: ((i + 0.32 * Math.sin(i * 457)) * route.total) / count })
    }
  }
  const cars = models.map((model, i) => {
    const mesh = batch(
      model,
      fleet[i].map(() => matrix(0, 0, 0)),
      paint,
    )
    mesh.castShadow = false
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    return mesh
  })
  const transform = new T.Matrix4()
  // Additive billboards and ground projections keep the number of lights
  // in the city shader independent of traffic and lamppost density.
  function lightMap(spot = false) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const c = canvas.getContext('2d')
    const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [r, o] of spot
      ? [
          [0, 1],
          [0.08, 1],
          [0.22, 0.48],
          [0.47, 0.14],
          [1, 0],
        ]
      : [
          [0, 1],
          [0.45, 0.52],
          [1, 0],
        ])
      gradient.addColorStop(r, 'rgba(255,255,255,' + o + ')')
    c.fillStyle = gradient
    c.fillRect(0, 0, 128, 128)
    return new T.CanvasTexture(canvas)
  }
  const add = { blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }
  const haloMap = lightMap(true),
    poolMap = lightMap()
  function halo(count, color, size) {
    const geom = new T.BufferGeometry()
    const attribute = new T.Float32BufferAttribute(new Float32Array(count * 3), 3)
    geom.setAttribute('position', attribute)
    const points = new T.Points(geom, new T.PointsMaterial({ ...add, color, map: haloMap, size }))
    points.frustumCulled = false
    group.add(points)
    return points
  }
  function pools(list, color, opacity, w, h) {
    const mat = new T.MeshBasicMaterial({ ...add, color, map: poolMap, opacity })
    const geometry = new T.PlaneGeometry(w, h).rotateX(-pi / 2)
    return batch(geometry, list, mat, false)
  }
  const bulbs = halo(lamps.length, 0xffe5a6, 2.8)
  const glow = pools(
    lamps.map((pose, i) => {
      const point = V(0, 8.22, 1.65).applyMatrix4(pose)
      bulbs.geometry.attributes.position.setXYZ(i, point.x, point.y, point.z)
      return pose.clone().multiply(matrix(0, 0.019, 3))
    }),
    0xffbd6a,
    0.32,
    14,
    11,
  )
  const count = fleet.flat().length
  const front = halo(2 * count, 0xfff3da, 1.28)
  const rear = halo(2 * count, 0xff3d20, 0.91)
  // The building shadow map is static. Vehicles carry a projected
  // contact shadow instead, so parked silhouettes never linger.
  const contacts = batch(
    new T.PlaneGeometry(2.97, 6.2).rotateX(-pi / 2),
    Array.from({ length: count }, () => matrix(0, 0, 0)),
    new T.MeshBasicMaterial({
      map: poolMap,
      color: 0x0e1013,
      transparent: true,
      depthWrite: false,
      opacity: 0.79,
    }),
    false,
  )
  contacts.frustumCulled = false
  const carpet = new T.Matrix4(),
    busShape = V(1.36, 1, 2.08)
  const beams = pools(
    Array.from({ length: count }, () => matrix(0, 0, 0)),
    0xe9f5ff,
    0.21,
    4.3,
    11,
  )
  beams.frustumCulled = false
  const offset = V(0, 0, 0),
    beam = new T.Matrix4(),
    project = new T.Matrix4()
  function lampsForCar(index, big) {
    const width = big ? 0.9 : 0.64,
      length = big ? 5.52 : 2.34,
      y = big ? 0.91 : 0.74
    for (let j = 0; j <= 1; j++) {
      offset.set(width * (2 * j - 1), y, length).applyMatrix4(transform)
      front.geometry.attributes.position.setXYZ(index * 2 + j, offset.x, offset.y, offset.z)
      offset.set(width * (2 * j - 1), y, -length).applyMatrix4(transform)
      rear.geometry.attributes.position.setXYZ(index * 2 + j, offset.x, offset.y, offset.z)
    }
    beam.makeTranslation(0, 0.079, length + 3.33)
    beams.setMatrixAt(index, project.multiplyMatrices(transform, beam))
  }
  const tick = (seconds, dusk = false) => {
    let lit = 0,
      shaded = 0
    glow.visible = bulbs.visible = front.visible = rear.visible = beams.visible = dusk
    fleet.forEach((vehicles, kind) => {
      const mesh = cars[kind]
      let visible = 0
      for (const { route, start } of vehicles) {
        const progress = ((start + seconds * route.v) % route.total) / route.total
        const t = progress * (route.samples.length - 1)
        const j = Math.floor(t)
        const a = route.samples[j],
          b = route.samples[j + 1]
        if (camera && camera.position.distanceToSquared(a) > 760 ** 2) continue
        const dx = b.x - a.x,
          dz = b.z - a.z
        transform
          .makeRotationY(Math.atan2(dx, dz))
          .setPosition(a.x + (t - j) * dx, -0.054, a.z + (t - j) * dz)
        carpet.copy(transform)
        if (kind === models.length - 1) carpet.scale(busShape)
        carpet.elements[13] = 0.014
        contacts.setMatrixAt(shaded++, carpet)
        if (dusk) lampsForCar(lit++, kind === models.length - 1)
        mesh.setMatrixAt(visible++, transform)
      }
      mesh.count = visible
      mesh.instanceMatrix.needsUpdate = true
    })
    contacts.count = shaded
    contacts.instanceMatrix.needsUpdate = true
    if (dusk) {
      beams.count = lit
      beams.instanceMatrix.needsUpdate = true
      for (const lights of [front, rear]) {
        lights.geometry.setDrawRange(0, 2 * lit)
        lights.geometry.attributes.position.needsUpdate = true
      }
    }
  }
  tick(0)
  return tick
}
