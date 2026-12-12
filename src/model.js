import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const pi = Math.PI,
  half = pi / 2
export function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
export const rand = random(33651)
const materials = new Map(),
  shapes = new Map()
export function paint(color, roughness = 0.69, metalness = 0) {
  if (color?.isMaterial) return color
  let k = color + '_' + roughness + '_' + metalness
  if (!materials.has(k)) materials.set(k, new T.MeshStandardMaterial({ color, roughness, metalness }))
  return materials.get(k)
}
export function light(color, power = 1) {
  return new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power) })
}
export function at(parent, node, x = 0, y = 0, z = 0, angle = 0) {
  node.position.set(x, y, z)
  node.rotation.y = angle
  parent.add(node)
  return node
}
export const group = (p, ...args) => at(p, new T.Group(), ...args)
const cube = new T.BoxGeometry(),
  sheet = new T.PlaneGeometry()
export function mesh(p, g, m, ...args) {
  return at(p, new T.Mesh(g, paint(m)), ...args)
}
export function box(p, m, x, y, z, w, h, d, a = 0) {
  let b = mesh(p, cube, m, x, y, z, a)
  b.scale.set(w, h, d)
  return b
}
export function round(p, m, x, y, z, w, h, d, r = 0.012) {
  let k = [w, h, d, r].join()
  if (!shapes.has(k)) shapes.set(k, new RoundedBoxGeometry(w, h, d, 1, r))
  return mesh(p, shapes.get(k), m, x, y, z)
}
export function plane(p, m, x, y, z, w, h, a = 0) {
  let b = mesh(p, sheet, m, x, y, z, a)
  b.scale.set(w, h, 1)
  return b
}
export function cyl(p, m, x, y, z, r, h, n = 16, bottom = 1) {
  let key = n + 'c' + bottom
  if (!shapes.has(key)) shapes.set(key, new T.CylinderGeometry(1, bottom, 1, n))
  let c = mesh(p, shapes.get(key), m, x, y, z)
  c.scale.set(r, h, r)
  return c
}
export function rod(p, m, r, ...pts) {
  const a = new T.Vector3(...pts.slice(0, 3)),
    b = new T.Vector3(...pts.slice(3))
  const c = cyl(p, m, ...a.clone().lerp(b, 0.5).toArray(), r, a.distanceTo(b), 8)
  c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize())
  return c
}
export function cable(p, m, r, pts) {
  let path = new T.CatmullRomCurve3(pts.map((pt) => new T.Vector3(...pt)))
  return mesh(p, new T.TubeGeometry(path, pts.length * 3, r, 6, false), m)
}
export function texture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
export function print(w, h, draw, params = {}) {
  return new T.MeshStandardMaterial({ map: texture(w, h, draw), ...params })
}
export function text(c, s, x, y, h, color = '#222', weight = 600, align = 'center', width = 2000) {
  c.fillStyle = color
  c.font = weight + ' ' + h + 'px "Helvetica Neue", "PingFang SC", "Microsoft YaHei", sans-serif'
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillText(s, x, y, width)
}
export function wood(color = 0xbaa994) {
  return print(
    512,
    512,
    (c, w, h) => {
      const r = random(71)
      c.fillStyle = '#faf9f8'
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 1600; i++) {
        c.globalAlpha = r() * 0.038
        c.fillStyle = r() > 0.5 ? '#483429' : '#ffffff'
        c.fillRect(r() * w, 0, 1 + r() * 3, h)
      }
      for (let i = 0; i < 3500; i++) {
        c.globalAlpha = r() * 0.092
        c.fillStyle = '#624d39'
        c.fillRect(r() * w, r() * h, 0.6, r() * 60)
      }
    },
    { color, roughness: 0.45 }
  )
}
export const white = paint(0xf0efeb, 0.49),
  ash = wood(),
  trim = paint(0x242628, 0.31, 0.38),
  chrome = paint(0xd5d7d6, 0.22, 0.88)
export const obstacles = []
export function block(x, z, w, d, r = 0) {
  obstacles.push({ x, z, w: w / 2, d: d / 2, r })
}
export const lamps = []
export function strip(parent, x, y, z, len, alongZ = false) {
  let g = group(parent, x, y, z, alongZ ? half : 0)
  box(g, 0x37373b, 0, 0.036, 0, len + 0.012, 0.078, 0.081)
  box(g, light(0xfff5ea, 14), 0, -0.004, 0, len, 0.012, 0.072).userData.noBake = true
  for (let i = -1; i <= 1; i += 2)
    rod(g, 0x555459, 0.003, i * len * 0.385, 0.06, 0, i * len * 0.385, 3.57 - y, 0)
  lamps.push(x, y - 0.02, z, alongZ ? 0 : len, alongZ ? len : 0)
}
