import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { collisions } from '../src/collision.js'

const data = (name) => JSON.parse(readFileSync('public/' + name + '.json'))
const { ground, hall } = data('collision')
const blocked = collisions(ground),
  pews = collisions(hall)

test('Doorways connect street to lobby and café, walls still stop visitors', () => {
  for (let z = 21; z > 1; z -= 0.05) {
    assert.equal(blocked(16, z), false, 'lobby z=' + z)
    if (z > 10) assert.equal(blocked(3.5, z), false, 'café z=' + z)
  }
  assert.equal(blocked(14, 8), true)
  assert.equal(blocked(8.85, 9), true)
  assert.equal(blocked(3.5, 5.64), true)
})
test('Sanctuary aisle is walkable, pews and stage block movement', () => {
  for (let x = 6.45; x >= -5; x -= 0.05) assert.equal(pews(x, -x), false, 'aisle ' + x)
  assert.equal(pews(3, -5), true)
  assert.equal(pews(-5.3, 5.3), true)
})
test('District covers the legal-dong envelope and contains measured layers', () => {
  const geo = data('geo'),
    [l, n, r, s] = geo.bounds
  assert.ok(l <= -653 && n <= -1456 && r >= 2348 && s >= 1766)
  assert.ok(geo.buildings.length >= 2400 && geo.roads.length >= 1200)
  for (const [v, , line] of [...geo.buildings, ...geo.roads]) {
    assert.ok(v > 0 && line.length > 1)
    assert.ok(line.every(([x, z]) => x >= l && z >= n && x <= r && z <= s))
  }
  const t = data('terrain')
  assert.ok(t.length === 201 && t.every((a) => a.length === 201 && a.every(Number.isFinite)))
  assert.equal(t[100][100], 0)
})
test('GLB embeds church geometry and all maps', () => {
  const file = readFileSync('public/church.glb')
  assert.equal(file.toString('ascii', 0, 4), 'glTF')
  assert.equal(file.readUInt32LE(8), file.length)
  const model = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)))
  assert.ok(model.images.length >= 20 && model.images.every((i) => Number.isInteger(i.bufferView)))
  for (const name of ['Cross light', 'Church name', 'Beech pews', 'Cafe sign', 'Welcome sign'])
    assert.ok(
      model.materials.some((m) => m.name === name),
      name,
    )
})
