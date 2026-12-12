import * as THREE from 'three'

const { sin, cos, PI, abs, floor, max, min } = Math
const tau = PI * 2
const vec = (x, y, z) => new THREE.Vector3(x, y, z)
const radial = (angle, radius = 1, y = 0) => vec(radius * cos(angle), y, radius * sin(angle))
const mix = (a, b, t) => a + (b - a) * t
const smooth = (v) => v * v * (3 - 2 * v)
const saturate = (x) => min(1, max(0, x))

function random(seed) {
  let state = Math.imul((seed + 1) ^ 0x25633, 0x7f4a7c15)
  return (lo = 0, hi = 1) => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0
    return mix(lo, hi, (state >>> 0) / 4294967296)
  }
}

// Shared four-tile atlas. Both species use the same coordinates, with u across
// the blade, v from the petiole to the tip. The pigment follows the side veins.
function leafMaterial() {
  const randomValue = random(790)
  const field = Float32Array.from({ length: 65536 }, () => randomValue())
  function noise(x, y) {
    const i = floor(x),
      j = floor(y)
    const f = smooth(x - i)
    const a = i & 255,
      b = (i + 1) & 255,
      c = (j & 255) * 256,
      d = ((j + 1) & 255) * 256
    return mix(mix(field[c + a], field[c + b], f), mix(field[d + a], field[d + b], f), smooth(y - j))
  }
  const size = 512
  const pigment = new Uint8ClampedArray(size * size * 4)
  const relief = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y++) {
    const large = y >= 256
    const t = ((y & 255) + 0.5) / 256
    for (let x = 0; x < size; x++) {
      const variant = x >= 256
      const s = ((x & 255) + 0.5) / 128 - 1
      const u = abs(s)
      const patch = (variant ? 81 : 0) + (s < 0 ? 14 : 0)
      const k = t - u * (large ? 0.105 : 0.22) * (1 - 0.6 * t) - 0.03 * u * u
      const mottling = noise(s * 4 + patch, t * 4)
      const pattern = k + 0.022 * noise(patch + 4 * u, 16 * k) + (s < 0 ? 0.032 : 0)
      const n =
        0.5 * noise(patch + u * 3, k * 13) +
        0.3 * noise(patch + u * 8, pattern * 37) +
        0.14 * noise(patch + u * 21, pattern * 83) +
        0.06 * noise(patch + u * 68, pattern * 162)
      const gold = large ? 0 : saturate((n - (variant ? 0.64 : 0.7)) * 13)
      const phase = large ? k * 34 : pattern * 7.2
      const rib = saturate((0.014 - 0.009 * t - u) * 130)
      const vein = Math.pow(max(0, cos(phase * tau)), large ? 4 : 24) * (1 - 0.77 * u)
      const fine = cos(phase * tau * (large ? 3 : 7))
      const freckles = randomValue(-1, 1)
      const edge = saturate((u - 0.97) * 40)
      const value =
        (mottling - 0.5) * 19 + (n - 0.5) * 23 + 12 * vein + 2 * fine + 39 * rib + 3 * freckles + 12 * edge
      const i = 4 * (y * size + x)
      pigment[i] = (large ? 81 : 107) + value + gold * 82
      pigment[i + 1] = (large ? 134 : 149) + value + gold * 53
      pigment[i + 2] = (large ? 54 : 36) + value * 0.74 + gold * 41
      pigment[i + 3] = 255
      relief[i] =
        relief[i + 1] =
        relief[i + 2] =
          75 + 54 * mottling + 39 * vein + 102 * rib + 11 * fine + 5 * freckles
      relief[i + 3] = 255
    }
  }
  function map(pixels) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    canvas.getContext('2d').putImageData(new ImageData(pixels, size, size), 0, 0)
    const texture = new THREE.CanvasTexture(canvas)
    texture.flipY = false
    texture.anisotropy = 4
    return texture
  }
  const color = map(pigment)
  color.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshStandardMaterial({
    map: color,
    bumpMap: map(relief),
    bumpScale: 0.48,
    roughness: 0.41,
    side: THREE.DoubleSide,
    vertexColors: true
  })
}

let leaf
const stalk = new THREE.MeshStandardMaterial({ roughness: 0.54, vertexColors: true })
const pot = new THREE.MeshStandardMaterial({ roughness: 0.27, vertexColors: true })
const earth = new THREE.MeshStandardMaterial({ roughness: 0.91, vertexColors: true })
const pots = []

// One indexed mesh per material, regardless of leaf and stem count.
class Surface {
  xyz = []
  color = []
  uv = []
  index = []
  point(p, c, u = 0, v = 0, brightness = 1) {
    this.xyz.push(p.x, p.y, p.z)
    this.color.push(c.r * brightness, c.g * brightness, c.b * brightness)
    this.uv.push(u, v)
  }
  strip(first, width, previous, flip = false) {
    for (let i = first; i < first + width; i++) {
      const j = previous + (i - first)
      if (flip) this.index.push(j, i, j + 1, j + 1, i, i + 1)
      else this.index.push(j, j + 1, i, j + 1, i + 1, i)
    }
  }
  mesh(material) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.xyz, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.index)
    g.computeVertexNormals()
    const mesh = new THREE.Mesh(g, material)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}

// Pot profiles include the rolled lip and either a water reservoir or foot.
// The rows are radius, height in metres and sRGB tint.
function planter(parent, large) {
  const slot = Number(large)
  if (!pots[slot]) {
    const sections = large ? 36 : 24
    const profile = large
      ? [
          [0.12, 0, 0x6d7171],
          [0.131, 0.004, 0x9d9f9c],
          [0.134, 0.018, 0xa2a4a3],
          [0.143, 0.019, 0xc8cacf],
          [0.146, 0.025, 0xd5d7d3],
          [0.171, 0.301, 0xd7d9d5],
          [0.172, 0.324, 0xdbdcd9],
          [0.17, 0.329, 0xeeeeeb],
          [0.16, 0.329, 0xe8e8e6],
          [0.157, 0.325, 0xbfc2c2],
          [0.155, 0.3, 0x898885],
          [0.153, 0.287, 0x59544f]
        ]
      : [
          [0.056, 0, 0x382a22],
          [0.064, 0.002, 0x826450],
          [0.066, 0.006, 0xc5b18c],
          [0.066, 0.017, 0x63402e],
          [0.066, 0.021, 0x4a1e14],
          [0.067, 0.025, 0x731c1a],
          [0.079, 0.138, 0x992220],
          [0.082, 0.14, 0xaa2d25],
          [0.082, 0.145, 0xb52e2b],
          [0.08, 0.147, 0xcc5140],
          [0.077, 0.147, 0x912523],
          [0.076, 0.141, 0x5a160d],
          [0.074, 0.128, 0x3f1a0c]
        ]
    const vessel = new Surface()
    for (const [r, h, c] of profile) {
      const first = vessel.xyz.length / 3
      for (let i = 0; i <= sections; i++)
        vessel.point(radial((tau * i) / sections, r, h), new THREE.Color(c), i / sections, h)
      if (first) vessel.strip(first, sections, first - sections - 1, true)
    }
    const soil = new Surface()
    const [r, h] = profile.at(-1)
    const rng = random(124)
    soil.point(vec(0, h + 0.004, 0), new THREE.Color(0x2e251e))
    for (let i = 0; i <= sections; i++) {
      soil.point(radial((tau * i) / sections, r + 0.001, h), new THREE.Color(0x292119))
      if (i) soil.index.push(0, i + 1, i)
    }
    for (let i = 0; i < (large ? 48 : 15); i++) {
      const center = radial(rng(0, tau), r * Math.sqrt(rng(0, 0.78)), h + 0.003)
      const size = (large ? 0.012 : 0.005) * rng(0.45, 1.25)
      const color = new THREE.Color(i % 4 ? 0x443126 : 0x977b5d)
      const first = soil.xyz.length / 3
      soil.point(center.clone().add(vec(0, size * 0.74, 0)), color)
      for (let k = 0; k < 5; k++) {
        const point = radial((tau * k) / 5, size * rng(0.76, 1.25), -0.004).add(center)
        soil.point(point, color, 0, 0, 0.52)
        soil.index.push(first, first + 1 + ((k + 1) % 5), first + 1 + k)
      }
    }
    pots[slot] = [vessel.mesh(pot), soil.mesh(earth)]
  }
  for (const piece of pots[slot]) parent.add(piece.clone())
}

function branch(surface, path, steps, sides, r0, r1, shade) {
  const side = vec(1, 0, 0)
  let previous
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const first = surface.xyz.length / 3
    const center = path(t)
    const tangent = path(min(1, t + 0.005))
      .sub(path(max(0, t - 0.005)))
      .normalize()
    const cross = new THREE.Vector3().crossVectors(tangent, side).normalize()
    side.crossVectors(cross, tangent).normalize()
    for (let k = 0; k <= sides; k++) {
      const a = (tau * k) / sides
      const radius = mix(r0, r1, t)
      const p = center
        .clone()
        .addScaledVector(side, cos(a) * radius)
        .addScaledVector(cross, sin(a) * radius)
      surface.point(p, shade, k / sides, t, (0.48 + 0.52 * t) * (0.86 + 0.14 * cos(2 * a)))
    }
    if (i) surface.strip(first, sides, previous)
    previous = first
  }
}

// Sweep transverse ribs along a bent midrib. Each side cups, curls and twists
// toward the blade tip independently, preserving volume from oblique views.
const heart = [0.06, 0.79, 0.98, 1, 0.9, 0.71, 0.48, 0.23, 0.009]
function blade(surface, rng, large, origin, azimuth, pitch, length, halfWidth, tint) {
  const rows = large ? 22 : 8
  const cols = large ? 8 : 4
  const side = radial(azimuth + PI / 2)
  const bend = large ? rng(0.34, 0.94) : rng(0.5, 1.19)
  const roll = rng(-0.62, 0.62)
  const twist = rng(-0.87, 0.87)
  const wave = rng(0, tau)
  const bendSide = rng(-0.87, 0.87)
  const offsetU = rng() < 0.5 ? 0.25 : 0.75
  const flipU = rng() < 0.5 ? 1 : -1
  const offsetV = large ? 0.5 : 0
  const split = large && rng() < 0.29 ? floor(rng(8, 20)) : -1
  const tornSide = rng() < 0.5 ? -1 : 1
  const start = pitch + 0.5 * bend
  let previous
  for (let i = 0; i <= rows; i++) {
    const t = i / rows
    const first = surface.xyz.length / 3
    const angle = start - bend * t
    const mid = origin
      .clone()
      .add(
        radial(
          azimuth,
          (length * (sin(start) - sin(angle))) / bend,
          (length * (cos(angle) - cos(start))) / bend
        )
      )
      .addScaledVector(side, halfWidth * bendSide * t * t)
    const direction = radial(azimuth, cos(angle), sin(angle))
    const normal = radial(azimuth, -sin(angle), cos(angle))
    const width = large
      ? 0.026 + 0.974 * Math.pow(max(0, sin(PI * t)), 0.52) * (0.95 + 0.05 * sin(wave + t * 5))
      : heart[i]
    const theta = roll + twist * t + 0.08 * sin(t * 7 + wave)
    const across = side.clone().multiplyScalar(cos(theta)).addScaledVector(normal, sin(theta))
    const up = normal.multiplyScalar(cos(theta)).addScaledVector(side, -sin(theta))
    for (let j = 0; j <= cols; j++) {
      const u = (j * 2) / cols - 1
      const e = abs(u)
      const ripples = sin(wave + 17 * t + 2 * u) + 0.48 * sin(30 * t - u)
      const torn = i === split && u * tornSide > 0
      const span = u * width * (1 + e * (0.035 * ripples + 0.045 * u)) * (torn ? 0.28 : 1)
      const fold = large ? 0.49 * e - 0.33 * e * e : 0.4 * e - 0.58 * e * e
      const rise = fold + 0.077 * e * e * ripples
      const pinch = split >= 0 && abs(i - split) === 1 && u * tornSide > 0 ? (split - i) * 0.034 * u * u : 0
      const lobes = large ? 0.017 * e * ripples + pinch : -e * 0.13 * max(0, 1 - abs(8 * t - 1) * 0.68)
      const p = mid
        .clone()
        .addScaledVector(across, span * halfWidth)
        .addScaledVector(up, halfWidth * width * rise)
        .addScaledVector(direction, length * lobes)
      if (!large && p.y < 0.004) p.y = 0.004
      const ao = (0.58 + 0.42 * Math.sqrt(t)) * (1 - 0.06 * e)
      surface.point(p, tint, offsetU + 0.244 * flipU * u, offsetV + 0.007 + 0.486 * t, ao)
    }
    if (i) surface.strip(first, cols, previous)
    previous = first
  }
}

function foliage(parent, stems, blades) {
  leaf ??= leafMaterial()
  parent.add(stems.mesh(stalk), blades.mesh(leaf))
}

export function pothos(parent, seed = 0) {
  planter(parent, false)
  const stems = new Surface()
  const blades = new Surface()
  const rng = random(seed + 75)
  const phase = rng(0, tau)
  const scale = rng(0.97, 1.16)
  const clusters = floor(rng(17, 22))
  const trailing = floor(rng(5, 9))
  for (let i = 0; i < clusters; i++) {
    const a = phase + i * 2.39996 + rng(-0.31, 0.31)
    const drape = i < trailing
    const height = (i - trailing) / (clusters - 1 - trailing)
    const spread = scale * (drape ? rng(0.148, 0.224) : mix(0.149, 0.058, height) * rng(0.79, 1.25))
    const end = drape ? rng(0.059, 0.128) : 0.128 + scale * mix(0.035, 0.206, height) * rng(0.85, 1.12)
    const arch = rng(0.042, 0.083) * (drape ? 1.16 : 1 - height * 0.83)
    const yaw = rng(-0.82, 0.82)
    const vine = (t) =>
      radial(a + yaw * t, mix(0.025, spread, t), mix(0.129, end, t) + arch * 4 * t * (1 - t))
    const shade = new THREE.Color(i % 3 ? 0x61802a : 0x79993e)
    branch(stems, vine, 6, 5, 0.0031, 0.0016, shade)
    for (let j = 0; j < 4; j++) {
      const t = 0.325 + j * 0.225
      const node = vine(t)
      const turn = (j % 2 ? -1 : 1) * rng(0.58, 1.73)
      const heading = a + yaw * t + turn
      const petiole = radial(heading, rng(0.026, 0.06) * scale, rng(0.021, 0.056) * scale)
      const branchPath = (m) =>
        node
          .clone()
          .addScaledVector(petiole, m)
          .add(vec(0, 0.024 * m * (1 - m), 0))
      branch(stems, branchPath, 3, 4, 0.00185, 0.00112, shade)
      const length = rng(0.093, 0.149) * scale
      const pitch = rng(-1.03, 0.32) + max(0, height) * 0.71 - (drape ? 0.49 : 0.12)
      const tint = new THREE.Color(rng() < 0.2 ? 0xfff6cc : rng() < 0.6 ? 0xbedbbc : 0x8ec196)
      tint.multiplyScalar(rng(0.84, 1.22) * (j === 0 ? 0.59 : 1))
      blade(
        blades,
        rng,
        false,
        branchPath(1),
        heading + rng(-0.51, 0.51) - turn * 0.38,
        pitch,
        length,
        length * rng(0.3, 0.43),
        tint
      )
    }
  }
  foliage(parent, stems, blades)
}

export function strelitzia(parent, seed = 0) {
  planter(parent, true)
  const stems = new Surface()
  const blades = new Surface()
  const rng = random(seed + 673)
  const height = rng(0.88, 1.09)
  const count = floor(rng(12, 16))
  const azimuth = rng(-0.13, 0.13)
  for (let i = 0; i < count; i++) {
    // The taller, more upright leaves emerge from the centre of the fan.
    const t = i / (count - 1)
    const a = PI / 2 + azimuth + (i % 2) * PI + (0.55 + 0.69 * t) * sin(i * 2.4 + seed) + rng(-0.18, 0.18)
    const radius = (1 - 0.84 * t) * rng(0.28, 0.47)
    const reach = 0.32 + height * mix(0.36, 1.14, t) * rng(0.91, 1.07)
    const base = radial(a, rng(0.022, 0.082), 0.286)
    const tip = radial(a, radius, reach)
    const control = radial(a + rng(-0.32, 0.32), 0.32 * radius, mix(0.32, reach, 0.72))
    const curve = (m) =>
      base
        .clone()
        .multiplyScalar((1 - m) ** 2)
        .addScaledVector(control, 2 * m * (1 - m))
        .addScaledVector(tip, m * m)
    branch(stems, curve, 10, 8, rng(0.012, 0.018), 0.005, new THREE.Color(i % 3 ? 0x6b8844 : 0x55703f))
    const length = height * mix(0.41, 0.69, t) * rng(0.85, 1.13)
    const pitch = mix(0.23, 1.43, t) + rng(-0.29, 0.31)
    const tint = new THREE.Color(i % 4 === 0 ? 0xedf5a5 : i % 3 === 0 ? 0x9dbdab : 0xc4d6c5)
    tint.multiplyScalar(rng(0.72, 1))
    blade(blades, rng, true, tip, a + rng(-0.24, 0.24), pitch, length, length * rng(0.158, 0.254), tint)
  }
  foliage(parent, stems, blades)
}
