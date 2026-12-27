// Index walls and footprints into a broad-phase grid for pedestrian movement.
export function collisions(polygons) {
  const cells = new Map(),
    key = (x, z) => Math.floor(x / 25) + Math.floor(z / 25) * 1000
  for (const p of polygons) {
    const x = p.map((a) => a[0]),
      z = p.map((a) => a[1])
    for (
      let i = Math.floor((Math.min(...x) - 1) / 25);
      i <= Math.floor((Math.max(...x) + 1) / 25);
      i++
    ) {
      for (
        let j = Math.floor((Math.min(...z) - 1) / 25);
        j <= Math.floor((Math.max(...z) + 1) / 25);
        j++
      ) {
        const k = i + j * 1000
        if (!cells.has(k)) cells.set(k, [])
        cells.get(k).push(p)
      }
    }
  }
  return (x, z) => {
    for (const p of cells.get(key(x, z)) || []) {
      let inside = false
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const [a, b] = p[j],
          [c, d] = p[i],
          u = c - a,
          v = d - b
        const t = Math.min(1, Math.max(0, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)))
        if ((a + u * t - x) ** 2 + (b + v * t - z) ** 2 < 0.044) return true
        if (b > z !== d > z && x < a + ((z - b) * u) / v) inside = !inside
      }
      if (inside) return true
    }
    return false
  }
}
