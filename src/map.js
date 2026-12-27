export const $ = (id) => document.getElementById(id)
const paths = {
  sun: 'M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  moon: 'M21 14A9.5 9.5 0 1 1 10 3a8.5 8.5 0 0 0 11 11Z',
  expand: 'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.3 12 14m0 3v.2',
  fly: 'M2 12l10-6 10 6-10 6zM2 16l10 6 10-6M12 6V1m-2 2 2-2 2 2',
  map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17',
  pin: 'M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  walk: 'M15.5 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0M5 13l2-4 5-2 4 5 4 1M12 7l-2 7 5 3 2 5M10 14l-2 5-4 3',
  close: 'M5 5l14 14M19 5 5 19',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
}
export const icon = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[k] +
  '"/></svg>'
for (const span of document.querySelectorAll('[data-icon]')) span.innerHTML = icon(span.dataset.icon)
export function maps(geo, places, jump, warp) {
  const a = document.createElement('canvas')
  a.width = a.height = 4096
  const c = a.getContext('2d')
  const [x0, z0, x1, z1] = geo.bounds,
    k = a.width / (x1 - x0)
  c.scale(k, k)
  c.translate(-x0, -z0)
  c.fillStyle = '#344947'
  c.fillRect(x0, z0, x1 - x0, x1 - x0)
  function path(points, color, w = 0) {
    c.beginPath()
    for (const p of points) c.lineTo(...p)
    if (w) {
      c.lineWidth = w
      c.strokeStyle = color
      c.stroke()
    } else {
      c.fillStyle = color
      c.fill()
    }
  }
  for (const [kind, poly] of geo.areas)
    path(
      poly,
      { forest: '#224c3b', park: '#32664c', grass: '#45604a', field: '#526550' }[kind] || '#445253',
    )
  for (const poly of geo.water) path(poly, '#396f88')
  for (const [, , poly] of geo.buildings) path(poly, '#687470')
  for (const [w, , points] of geo.roads) path(points, w > 8 ? '#c4bca1' : '#8b9a95', Math.max(3, w))
  const plan = $('plan'),
    radar = $('radar').getContext('2d'),
    atlas = plan.getContext('2d'),
    compass = $('heading').getContext('2d')
  function pointer(c, x, z, angle) {
    c.save()
    c.translate(x, z)
    c.rotate(angle)
    c.fillStyle = '#ffdb8e'
    c.strokeStyle = '#212f36'
    c.lineWidth = 4
    c.beginPath()
    c.moveTo(0, -28)
    c.lineTo(19, 20)
    c.lineTo(0, 12)
    c.lineTo(-19, 20)
    c.closePath()
    c.stroke()
    c.fill()
    c.restore()
  }
  const coords = (x, z) => [((x - x0) * 1100) / (x1 - x0), ((z - z0) * 1100) / (x1 - x0)]
  const markers = places.map((p) => coords(p.x, p.z))
  for (let i = 0; i < places.length; i++) {
    const btn = document.createElement('button')
    btn.innerHTML = '<b>0' + (i + 1) + '</b>' + places[i].name
    btn.onclick = () => {
      jump(i)
      $('atlas').close()
    }
    $('places').append(btn)
  }
  plan.onclick = (e) => {
    const u = (e.offsetX * 1100) / plan.clientWidth,
      v = (e.offsetY * 1100) / plan.clientHeight
    const idx = markers.findIndex(([x, z]) => Math.hypot(u - x, v - z) < 30)
    if (idx >= 0) jump(idx)
    else warp(x0 + (u / 1100) * (x1 - x0), Math.min(z1, z0 + (v / 1100) * (x1 - x0)))
    $('atlas').close()
  }
  return (x, z, angle, num) => {
    radar.fillStyle = '#374c4c'
    radar.fillRect(0, 0, 360, 360)
    radar.drawImage(a, (x - x0) * k - 155, (z - z0) * k - 155, 310, 310, 0, 0, 360, 360)
    radar.fillStyle = '#f5e9bd'
    radar.beginPath()
    radar.arc(180 - (x * k * 360) / 310, 180 - (z * k * 360) / 310, 10, 0, 7)
    radar.fill()
    pointer(radar, 180, 180, angle)
    compass.clearRect(0, 0, 580, 100)
    compass.textAlign = 'center'
    for (let i = -8; i <= 8; i++) {
      const f = (angle * 18) / Math.PI,
        j = Math.round(f) + i,
        t = 290 + 36 * (j - f)
      compass.globalAlpha = Math.max(0, 1 - Math.pow((290 - t) / 285, 4))
      compass.fillStyle = '#fff'
      compass.fillRect(t, 20, 2, j % 9 === 0 ? 20 : 10)
      if (j % 3 === 0) {
        compass.font = j % 9 ? '20px sans-serif' : 'bold 24px sans-serif'
        compass.fillText(j % 9 ? ((j + 360) % 36) * 10 : ['N', 'E', 'S', 'W'][(j / 9 + 40) % 4], t, 69)
      }
    }
    compass.globalAlpha = 1
    compass.fillStyle = '#ffda90'
    compass.beginPath()
    compass.moveTo(280, 0)
    compass.lineTo(300, 0)
    compass.lineTo(290, 14)
    compass.fill()
    if (!$('atlas').open) return
    atlas.drawImage(a, 0, 0, 1100, 1100)
    for (let i = 0; i < markers.length; i++) {
      $('places').children[i].classList.toggle('active', num === i)
      if (i > 0 && i < 4) continue
      const [u, v] = markers[i]
      atlas.fillStyle = '#172526'
      atlas.beginPath()
      atlas.arc(u, v, 22, 0, 7)
      atlas.fill()
      atlas.font = 'bold 24px sans-serif'
      atlas.fillStyle = '#ffdb8e'
      atlas.textAlign = 'center'
      atlas.fillText(i + 1, u, v + 8)
    }
    pointer(atlas, ...coords(x, z), angle)
  }
}
