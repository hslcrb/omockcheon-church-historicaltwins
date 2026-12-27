import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { city } from './city.js'
import { street } from './street.js'
import { $, icon, maps } from './map.js'
import { collisions } from './collision.js'

const pi = Math.PI,
  clamp = T.MathUtils.clamp,
  V = (...p) => new T.Vector3(...p)
const turn = 0.535,
  up = V(0, 1, 0),
  local = (...p) => V(...p).applyAxisAngle(up, turn)
const places = [
  {
    name: '오목천교회',
    hint: '수원시 권선구 매송고색로 501',
    at: local(43, 12, 72),
    look: local(2, 17.4, 3),
    walk: local(16, 1.65, 21),
  },
  { name: '교회 로비', hint: '오목천교회 · 1층', at: local(16, 1.65, 5.32), look: local(16, 1.63, -1) },
  {
    name: '대예배실',
    hint: '오목천교회 · 3층',
    at: local(6.45, 10.5, -6.45),
    look: local(-7, 13.52, 7),
  },
  {
    name: '카페',
    hint: '오목천교회 · 1층',
    at: local(3.51, 1.64, 13.91),
    look: local(3.93, 1.61, 6.22),
  },
  {
    name: '오목천역',
    hint: '수인분당선 · K247',
    at: V(281, 26, 249),
    look: V(319, 3, 195),
    walk: V(311, 1.65, 202),
  },
  {
    name: '오목천공원',
    hint: '경기도 수원시 권선구 오목천동',
    at: V(1120, 132, 568),
    look: V(1254, 0, 402),
    walk: V(1254, 1.65, 402),
  },
  {
    name: '오목천동',
    hint: '수원시 권선구 · 상공',
    at: V(530, 753, 1070),
    look: V(375, 0, 75),
    walk: V(275, 1.65, 196),
  },
]
for (const p of places) {
  p.x = p.look.x
  p.z = p.look.z
}
const json = async (url) => {
  const r = await fetch('/' + url + '.json')
  if (!r.ok) throw new Error(url + ' ' + r.status)
  return r.json()
}
async function start() {
  const probe = document.createElement('canvas').getContext('webgl2')
  if (!probe) throw new Error('WebGL2 unavailable')
  const ext = probe.getExtension('WEBGL_debug_renderer_info')
  const software =
    ext && /swiftshader|llvmpipe|software/i.test(probe.getParameter(ext.UNMASKED_RENDERER_WEBGL))
  probe.getExtension('WEBGL_lose_context')?.loseContext()
  const renderer = new T.WebGLRenderer({ antialias: !software, powerPreference: 'high-performance' })
  const canvas = renderer.domElement
  $('world').append(canvas)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.toneMapping = T.ACESFilmicToneMapping
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1, 0.095, 8200)
  camera.rotation.order = 'YXZ'
  const progress = document.querySelector('progress')
  T.DefaultLoadingManager.onProgress = (_, n, t) => {
    progress.value = n / t
  }
  const sky = async (name) => {
    const t = await new T.TextureLoader().loadAsync('/art/' + name + '_puresky.webp')
    t.mapping = T.EquirectangularReflectionMapping
    t.colorSpace = T.SRGBColorSpace
    return t
  }
  const [geo, polys, church, day, evening, terrain] = await Promise.all([
    json('geo'),
    json('collision'),
    new GLTFLoader().loadAsync('/church.glb'),
    sky('kloofendal_48d_partly_cloudy'),
    sky('belfast_sunset'),
    json('terrain'),
  ])
  const root = church.scene
  root.rotation.y = turn
  scene.add(root)
  const district = new T.Group()
  scene.add(district)
  root.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = !o.material.transparent
    o.receiveShadow = true
    o.material.side = T.DoubleSide
    if (o.material.name === 'LED screen') o.material.roughness = 0.88
    if (o.material.name === 'Cross light') o.material.emissive.set(0xff422a)
    if (o.material.map) o.material.map.anisotropy = 4
  })
  const lamps = []
  const lamp = (x, y, z, intensity, range) => {
    const light = new T.PointLight(0xffe3bb, intensity, range, 2)
    light.position.copy(local(x, y, z))
    scene.add(light)
    lamps.push(light)
  }
  lamp(0, 16, 0, 160, 27)
  lamp(-6, 15, 6, 100, 22)
  lamp(16, 3, 4, 16, 7)
  lamp(3, 3, 9, 22, 9)
  const sun = new T.DirectionalLight(),
    hemi = new T.HemisphereLight()
  scene.add(sun, hemi, sun.target)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 3, far: 300 })
  sun.shadow.mapSize.setScalar(software ? 768 : innerWidth > 800 ? 2048 : 1024)
  sun.shadow.normalBias = 0.04
  sun.shadow.bias = -0.00016
  const setCity = city(district, geo, terrain)
  const cars = street(T, district, geo, camera)
  const transform = (p) =>
    p.map(([x, z]) => {
      const a = local(x, 0, z)
      return [a.x, a.z]
    })
  const canopies = [
    [390.5, 141.5, -0.91],
    [320.4, 196.8, -0.91],
    [275.7, 188.9, 2.25],
  ].map(([x, z, angle]) =>
    [
      [-2.9, -4.5],
      [2.9, -4.5],
      [2.9, 4.5],
      [-2.9, 4.5],
    ].map(([a, b]) => {
      const point = V(a, 0, b).applyAxisAngle(up, angle)
      return [x + point.x, z + point.z]
    }),
  )
  const streetHit = collisions([
    ...canopies,
    ...polys.ground.map(transform),
    ...geo.buildings.map((b) => b[2]),
    ...geo.water,
  ])
  const hallHit = collisions(polys.hall.map(transform))
  const envMaps = [day, evening].map((t) => {
    const small = document.createElement('canvas')
    small.width = 512
    small.height = 256
    small.getContext('2d').drawImage(t.image, 0, 0, 512, 256)
    const env = new T.CanvasTexture(small)
    env.mapping = T.EquirectangularReflectionMapping
    env.colorSpace = T.SRGBColorSpace
    return env
  })
  let dusk = false
  function lighting() {
    scene.background = dusk ? evening : day
    scene.environment = envMaps[+dusk]
    scene.backgroundIntensity = dusk ? 0.82 : 1.15
    scene.environmentIntensity = dusk ? 0.32 : 0.65
    scene.backgroundRotation.y = scene.environmentRotation.y = dusk ? 3.26 : 1.3
    scene.fog = new T.FogExp2(dusk ? 0x625f78 : 0xc4d5e3, dusk ? 0.00088 : 0.00059)
    sun.position.copy(dusk ? local(-115, 36, 30) : local(87, 77, 48))
    sun.color.set(dusk ? 0xffab65 : 0xffe8c7)
    sun.intensity = dusk ? 0.74 : 2.25
    hemi.color.set(dusk ? 0x8e9fea : 0xcde2ff)
    hemi.groundColor.set(dusk ? 0x9e7865 : 0xe4d0b8)
    hemi.intensity = dusk ? 0.64 : 1.4
    renderer.toneMappingExposure = 1.04
    root.traverse((o) => {
      if (!o.isMesh) return
      const mat = o.material
      if (mat.name === 'Cross light') mat.emissiveIntensity = dusk ? 3 : 0
      if (mat.name === 'Tower lettering') mat.emissiveIntensity = dusk ? 2.1 : 0.45
      if (mat.name === 'Turquoise glass') {
        mat.emissive.set(dusk ? 0x147495 : 0x2f6979)
        mat.emissiveIntensity = dusk ? 1.1 : 0.08
      }
      if (mat.name === 'Sky glass' || mat.name === 'Shadow glass') {
        mat.emissive.set(dusk ? 0xffbb65 : 0x18354a)
        mat.emissiveIntensity = dusk ? 0.44 : 0.065
      }
    })
    renderer.shadowMap.needsUpdate = true
    setCity(dusk)
    $('period').textContent = dusk ? '저녁' : '낮'
    $('time').firstElementChild.innerHTML = icon(dusk ? 'moon' : 'sun')
  }
  lighting()
  let index = 0,
    walk = false,
    yaw = 0,
    pitch = 0,
    radius = 1,
    joystick = [0, 0],
    pinch = 0,
    free = false
  const pivot = V(),
    keys = new Set(),
    pointers = new Map()
  const facing = () =>
    V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
  const interior = () => walk && index >= 1 && index <= 3
  function resize() {
    const aspect = innerWidth / innerHeight
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        1.65,
        Math.sqrt((software ? 575000 : 2900000) / (innerWidth * innerHeight)),
      ),
    )
    renderer.setSize(innerWidth, innerHeight)
    camera.aspect = aspect
    camera.fov = walk ? (aspect < 0.82 ? 82 : 64) : clamp(40 / Math.min(1, aspect * 0.88), 40, 84)
    camera.updateProjectionMatrix()
  }
  function hud() {
    document.body.classList.toggle('walking', walk)
    $('fly').classList.toggle('active', !walk)
    $('walk').classList.toggle('active', walk)
    $('tip').textContent = walk
      ? '드래그로 시선 회전   ·   WASD 이동   ·   Shift 달리기'
      : '드래그로 회전   ·   휠로 확대   ·   WASD 이동'
    $('index').textContent = '0' + (index + 1)
    document.querySelector('h1').textContent = free ? '오목천동' : places[index].name
    $('place').textContent = free ? '경기도 수원시 권선구' : places[index].hint
    resize()
  }
  function aim(eye, target) {
    const d = target.clone().sub(eye)
    yaw = Math.atan2(d.x, -d.z)
    pitch = Math.asin(d.y / d.length())
    camera.position.copy(eye)
    pivot.copy(target)
    radius = d.length()
  }
  function jump(i) {
    index = (i + places.length) % places.length
    free = false
    walk = index >= 1 && index <= 3
    const p = places[index]
    aim(p.at, p.look)
    hud()
  }
  function warp(x, z) {
    index = 6
    free = true
    walk = false
    aim(V(x, 96, z + 82), V(x, 0, z))
    hud()
  }
  function toggle(toWalk) {
    if (walk === toWalk) return
    if (interior()) return jump(0)
    walk = toWalk
    if (walk) {
      let eye = free ? V(pivot.x, 1.65, pivot.z) : places[index].walk.clone()
      for (let i = 0; i < 400 && streetHit(eye.x, eye.z); i++) {
        eye.x = pivot.x + Math.cos(i * 2.4) * Math.sqrt(i) * 2
        eye.z = pivot.z + Math.sin(i * 2.4) * Math.sqrt(i) * 2
      }
      aim(
        eye,
        free
          ? eye.clone().add(V(0, 0, -8))
          : index === 0
            ? local(16, 1.9, 4)
            : places[index].look.clone().setY(2),
      )
    } else {
      const focus = camera.position.clone().setY(0)
      aim(focus.clone().add(V(-Math.sin(yaw) * 55, 36, Math.cos(yaw) * 55)), focus)
    }
    hud()
  }
  const updateMap = maps(geo, places, jump, warp)
  jump(0)
  addEventListener('resize', resize)
  $('prev').onclick = () => jump(index - 1)
  $('next').onclick = () => jump(index + 1)
  $('map').onclick = $('mini').onclick = () => $('atlas').showModal()
  $('help').onclick = () => $('info').showModal()
  $('time').onclick = () => {
    dusk = !dusk
    lighting()
  }
  $('expand').onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
  $('fly').onclick = () => toggle(false)
  $('walk').onclick = () => toggle(true)
  for (const dlg of document.querySelectorAll('dialog')) {
    dlg.querySelector('.close').onclick = () => dlg.close()
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close()
    })
  }
  const modal = () => $('info').open || $('atlas').open
  addEventListener('keydown', (e) => {
    if (modal()) {
      if (e.code === 'KeyM') $('atlas').close()
      return
    }
    if (e.ctrlKey || e.altKey || e.metaKey) return
    keys.add(e.code)
    if (e.repeat) return
    if (/^[1-7]$/.test(e.key)) jump(+e.key - 1)
    if (e.code === 'KeyV') toggle(!walk)
    if (e.code === 'KeyH' || (e.key === 'Escape' && document.body.classList.contains('clean')))
      document.body.classList.toggle('clean')
    const id = {
      KeyM: 'map',
      KeyT: 'time',
      KeyF: 'expand',
      ArrowLeft: 'prev',
      ArrowRight: 'next',
      Slash: 'help',
      KeyR: 'go',
    }[e.code]
    if (id && (id !== 'go' || $('go').style.display === 'flex')) $(id).click()
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('blur', () => {
    keys.clear()
    joystick = [0, 0]
  })
  const spread = () => {
    const [a, b] = pointers.values()
    return Math.hypot(a[0] - b[0], a[1] - b[1])
  }
  const zoom = (k) => {
    if (!walk) radius = clamp(radius * k, 4, 2200)
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(Math.exp(clamp(e.deltaY, -300, 300) * 0.0012))
  }
  canvas.onpointerdown = (e) => {
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    canvas.setPointerCapture(e.pointerId)
    if (pointers.size === 2) pinch = spread()
  }
  canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId)
  canvas.onpointermove = (e) => {
    const p = pointers.get(e.pointerId)
    if (!p) return
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    if (pointers.size === 2) {
      const dist = spread()
      if (dist > 0) zoom(pinch / dist)
      pinch = dist
      return
    }
    const s = (walk ? 1 : -1) * 0.004
    yaw += (e.clientX - p[0]) * s
    pitch = clamp(pitch - (e.clientY - p[1]) * s, -1.53, walk ? 1.52 : 0.4)
  }
  const stick = $('stick')
  stick.onpointerdown = (e) => stick.setPointerCapture(e.pointerId)
  stick.onpointermove = (e) => {
    if (!stick.hasPointerCapture(e.pointerId)) return
    const r = stick.getBoundingClientRect(),
      x = e.clientX - r.left - r.width / 2,
      z = e.clientY - r.top - r.height / 2
    const n = Math.max(32, Math.hypot(x, z))
    joystick = [x / n, -z / n]
    stick.firstElementChild.style.transform = 'translate(' + (x / n) * 32 + 'px,' + (z / n) * 32 + 'px)'
  }
  stick.onlostpointercapture = () => {
    joystick = [0, 0]
    stick.firstElementChild.style.transform = ''
  }
  const key = (k) => Number(keys.has('Key' + k))
  const [x0, z0, x1, z1] = geo.bounds
  function update(dt) {
    const pos = walk ? camera.position : pivot
    if (!modal()) {
      const f = key('W') - key('S') + joystick[1],
        s = key('D') - key('A') + joystick[0]
      const step =
        (dt * (walk ? 3.3 : Math.max(10, radius * 0.6)) * (keys.has('ShiftLeft') ? 2.2 : 1)) /
        Math.max(1, Math.hypot(s, f))
      const x = clamp(pos.x + (Math.sin(yaw) * f + Math.cos(yaw) * s) * step, x0, x1)
      const z = clamp(pos.z + (-Math.cos(yaw) * f + Math.sin(yaw) * s) * step, z0, z1)
      const hit = index === 2 ? hallHit : streetHit
      if (!walk || !hit(x, pos.z)) pos.x = x
      if (!walk || !hit(pos.x, z)) pos.z = z
      if (!walk) pivot.y = clamp(pivot.y + (key('E') - key('Q')) * step, 0, 900)
      if (!free && Math.hypot(pos.x - places[index].x, pos.z - places[index].z) > 95) {
        free = true
        hud()
      }
    }
    if (!walk) {
      pitch = Math.min(pitch, Math.asin(clamp((pivot.y - 1.65) / radius, -1, 1)))
      camera.position.copy(pivot).addScaledVector(facing(), -radius)
    }
    camera.rotation.set(pitch, -yaw, 0)
    // Keep depth precision on markings without a fragment-depth write on every pixel.
    camera.near = walk ? 0.105 : Math.max(0.25, camera.position.y * 0.022)
    camera.updateProjectionMatrix()
    district.visible = index !== 2
    const exterior = dusk && index !== 2
    lamps[0].position.copy(exterior ? local(5, 5, 17) : local(0, 16, 0))
    lamps[1].position.copy(exterior ? local(24, 4, 10) : local(-6, 15, 6))
    lamps[0].intensity = exterior ? 84 : 160
    lamps[1].intensity = exterior ? 68 : 100
    const close = walk && pos.length() < 28
    const go = $('go')
    go.style.display = close ? 'flex' : 'none'
    const target = index === 2 ? 1 : 2
    go.textContent = target === 2 ? '3층 대예배실로  ↑' : '1층 로비로  ↓'
    go.onclick = () => jump(target)
  }
  let last = 0,
    mapTime = -500
  function frame(ms) {
    const dt = Math.min(0.05, (ms - last) * 0.001)
    last = ms
    update(dt)
    cars(ms * 0.001, dusk)
    if (ms - mapTime > 68 || modal()) {
      updateMap(camera.position.x, camera.position.z, yaw, index)
      mapTime = ms
    }
    renderer.render(scene, camera)
    if (!$('loading').classList.contains('hidden')) $('loading').classList.add('hidden')
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
start().catch((e) => {
  console.error(e)
  $('message').textContent = '불러올 수 없습니다. WebGL 2 지원 및 연결을 확인하세요.'
  document.querySelector('progress').remove()
})
