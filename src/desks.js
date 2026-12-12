import { windowDesk } from './windowDesk.js'
import * as THREE from 'three'

// Metres. Each station is built with its occupant on +Z and the screen facing +Z.
// Pairing the two sides in this coordinate system also mirrors the pedestal layout.
const bay = 1.4,
  topY = 0.75,
  halfDepth = 0.66
const { PI, sin, cos } = Math
const boxGeo = new THREE.BoxGeometry()
const planeGeo = new THREE.PlaneGeometry()
const sphereGeo = new THREE.SphereGeometry(1, 12, 8)
const tubeGeo = new THREE.CylinderGeometry(1, 1, 1, 10)
const solids = new Map()
const graphics = new Map()
const shapes = new Map()

function cached(id, create) {
  if (!shapes.has(id)) shapes.set(id, create())
  return shapes.get(id)
}

function finish(color, roughness = 0.63, metalness = 0) {
  const id = color + ':' + roughness + ':' + metalness
  if (!solids.has(id)) solids.set(id, new THREE.MeshStandardMaterial({ color, roughness, metalness }))
  return solids.get(id)
}

const white = 0xeae9e5
const body = 0xe1e2df
const reveal = 0x8d908e
const shadow = 0x373a3c
const bezel = finish(0x181b20, 0.42)
const plastic = finish(0x22252a, 0.5)
const wire = 0x18171b
const chrome = finish(0xb9babb, 0.26, 0.78)
const aluminum = finish(0xbcbec2, 0.37, 0.46)
const jade = finish(0xa1c3c1, 0.43)

function randomStream(id) {
  let seed = (id + 147821) >>> 0
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function pick(rand, list) {
  return list[Math.floor(rand() * list.length)]
}

function group(parent, x, y, z, yaw = 0) {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  g.rotation.y = yaw
  parent.add(g)
  return g
}

function add(g, geometry, m, x, y, z, w = 1, h = 1, d = 1) {
  const mesh = new THREE.Mesh(geometry, m.isMaterial ? m : finish(m))
  mesh.scale.set(w, h, d)
  mesh.position.set(x, y, z)
  g.add(mesh)
  return mesh
}

function box(g, m, x, y, z, w, h, d, yaw = 0) {
  const mesh = add(g, boxGeo, m, x, y, z, w, h, d)
  mesh.rotation.y = yaw
  return mesh
}

// Smooth chamfer for the things close enough to touch, with a flat central face.
function easedCube(rx, ry, rz) {
  const geo = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3)
  const { position: p, normal: n } = geo.attributes
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const ax = Math.abs(x) > 0.49 ? Math.sign(x) : 0
    const ay = Math.abs(y) > 0.49 ? Math.sign(y) : 0
    const az = Math.abs(z) > 0.49 ? Math.sign(z) : 0
    const f = 1 / Math.hypot(ax, ay, az)
    p.setXYZ(
      i,
      Math.sign(x) * (0.5 - rx) + ax * rx * f,
      Math.sign(y) * (0.5 - ry) + ay * ry * f,
      Math.sign(z) * (0.5 - rz) + az * rz * f
    )
    n.setXYZ(i, ax * f, ay * f, az * f)
  }
  return geo
}
const softGeo = easedCube(0.052, 0.17, 0.06)
const clothGeo = easedCube(0.245, 0.235, 0.34)
const keyboardGeo = easedCube(0.016, 0.28, 0.04)
const displayGeo = easedCube(0.012, 0.02, 0.22)

function soft(g, m, x, y, z, w, h, d, geo = softGeo) {
  return add(g, geo, m, x, y, z, w, h, d)
}

function cylinder(g, m, x, y, z, r, h, ratio = 1, segments = 16, open = false) {
  const geo = cached(
    'c' + [ratio, segments, open],
    () => new THREE.CylinderGeometry(ratio, 1, 1, segments, 1, open)
  )
  return add(g, geo, m, x, y, z, r, h, r)
}

function disk(g, m, x, y, z, r, h) {
  const mesh = cylinder(g, m, x, y, z, r, h)
  mesh.rotation.x = PI * 0.5
  return mesh
}

function rod(g, m, a, b, r, depth) {
  const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
  const length = v.length()
  const mesh = add(
    g,
    depth ? boxGeo : tubeGeo,
    m,
    a[0] + v.x / 2,
    a[1] + v.y / 2,
    a[2] + v.z / 2,
    r,
    length,
    depth || r
  )
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())
  return mesh
}

function cord(g, m, points, r = 0.002, steps = 16, sides = 4) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  const geo = new THREE.TubeGeometry(curve, steps, r, sides)
  return add(g, geo, m, 0, 0, 0)
}

function graphic(id, w, h, draw, options = {}) {
  if (graphics.has(id)) return graphics.get(id)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  draw(ctx, w, h)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.68, ...options })
  if (options.emissive) mat.emissiveMap = map
  graphics.set(id, mat)
  return mat
}

function face(g, m, x, y, z, w, h, flat = false) {
  const mesh = add(g, planeGeo, m, x, y, z, w, h)
  if (flat) mesh.rotation.x = -PI / 2
  return mesh
}

function rect(c, color, x, y, w, h) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}

function label(c, color, s, x, y, size, family = 'sans-serif') {
  c.font = size + 'px ' + family
  c.fillStyle = color
  c.fillText(s, x, y)
}

function gradient(c, w, h, colors) {
  const g = c.createLinearGradient(0, 0, w * 0.2, h)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  rect(c, g, 0, 0, w, h)
}

// All screen content is synthetic. Small text, dock icons and browser chrome
// keep the same visual scale on a notebook and on an external monitor.
function screen(kind) {
  const asleep = kind === 'sleep'
  return graphic(
    'screen-' + kind,
    asleep ? 256 : 1024,
    asleep ? 144 : 576,
    (c, w, h) => {
      const rand = randomStream(923)
      if (asleep) {
        gradient(c, w, h, ['#10151b', '#171f28', '#0a1015'])
        return
      }
      if (kind === 'clock') {
        gradient(c, w, h, ['#383951', '#35415e', '#4f4559'])
        c.translate(515, 289)
        for (let i = 0; i < 7; i++) {
          c.strokeStyle = ['#272336', '#454557', '#473d4e', '#675668', '#727493', '#494359', '#6e4e4c'][i]
          c.lineWidth = 38
          c.beginPath()
          c.arc(0, 0, 405 - 39 * i, 0, 2 * PI)
          c.stroke()
        }
        for (let i = 0; i < 60; i++) {
          c.rotate(PI / 30)
          rect(c, '#b9a5a2', -1, 128, 2, i % 5 ? 4 : 13)
        }
        c.rotate(-PI / 3)
        rect(c, '#d7985c', -5, -99, 10, 109)
        c.rotate(PI / 3)
        rect(c, '#bfc8d4', -3, -125, 6, 137)
        rect(c, '#d7c4ac', -7, -7, 14, 14)
        return
      }
      const warm = kind === 'amber' || kind === 'blank'
      const paper = warm ? '#ffd9ae' : '#edf1fa'
      const side = warm ? '#eac49a' : '#e2e9f7'
      const ink = warm ? '#4d3f36' : '#475571'
      const colors = ['#169e9e', '#e19243', '#7687df', '#4aa969', '#e57865', '#2a7cd8', '#d45664']
      const projects = ['项目管理', '日程安排', '我的任务', '文档库', '设计资料', '本周计划', '文件归档']
      const bar = (x, y, width, color = ink, height = 3) => {
        for (let i = 0; i < width;) {
          const len = Math.min(width - i, 4 + rand() * 21)
          rect(c, color, x + i, y, len, height)
          i += len + 2 + rand() * 4
        }
      }
      gradient(c, w, h, ['#222939', '#151923'])
      if (kind === 'editor') {
        rect(c, '#1a202a', 0, 0, 194, h)
        rect(c, '#171b22', 0, 0, w, 30)
        label(c, '#ddd', 'File      Edit      Selection      View      Run       Window', 14, 19, 10)
        for (let i = 0; i < 27; i++) {
          const y = 56 + i * 18
          const x = 30 + Math.floor(rand() * 4) * 11
          rect(c, pick(rand, colors), x, y - 2, 6, 7)
          bar(x + 12, y, 22 + rand() * 65, '#bfc5d0', 2)
          label(c, '#7c8495', String(i + 145), 207, y + 4, 10, 'monospace')
          if (i % 6 === 5) continue
          let pos = 245 + (i % 6) * 13
          for (let j = 0, n = 1 + rand() * 5; j < n; j++) {
            const size = 12 + rand() * 65
            bar(pos, y, size, pick(rand, ['#d9d7cc', '#8baae5', '#b984df', '#eab17a', '#87c9ae']), 4)
            pos += size + 7
          }
        }
        for (let i = 0; i < 150; i++) rect(c, '#677184', 940, 42 + i * 2, 2 + rand() * 60, 1)
        rect(c, '#386f9e', 0, h - 16, w, 16)
        return
      }
      rect(c, paper, 0, 42, w, h - 42)
      for (let i = 0; i < 6; i++) {
        rect(c, i === 1 ? '#505562' : '#242632', 8 + i * 105, 4, 102, 18)
        rect(c, colors[i], 15 + i * 105, 9, 7, 7)
        bar(28 + i * 105, 11, 56, '#abb2bc', 2)
      }
      rect(c, '#424651', 65, 25, 876, 13)
      label(
        c,
        '#b9c1c9',
        '‹    ›    ↻       ◈     Workspace   /   ' + (warm ? 'Notes' : 'Home'),
        12,
        35,
        10
      )
      if (kind === 'sheet') {
        rect(c, '#3b7a61', 0, 42, w, 22)
        label(c, 'white', '文件      开始      插入      表格      数据      审阅      视图', 16, 57, 11)
        for (let i = 0; i < 20; i++) rect(c, colors[i % 7], 14 + i * 24, 75, 13, 13)
        rect(c, '#d5deea', 0, 103, w, 18)
        for (let i = 0; i < 13; i++) {
          const x = 31 + i * 83
          rect(c, '#c8cfdd', x, 103, 1, h)
          label(c, ink, String.fromCharCode(65 + i), x + 35, 116, 10)
          for (let j = 0; j < 24; j++) {
            const y = 121 + j * 20
            if (!i) {
              label(c, ink, String(j + 1), 7, y + 15, 10)
              rect(c, '#c8cfdd', 0, y, w, 1)
            }
            if (i > 8 || j > 15 || rand() > 0.92) continue
            if (!j || (j % 6 === 0 && i > 2)) rect(c, j ? '#dfebdf' : '#b5cde5', x + 1, y + 1, 82, 19)
            if (i < 3 || !j) bar(x + 7, y + 10, 16 + rand() * 42, ink, 2)
            else label(c, ink, (rand() * 90).toFixed(2), x + 45, y + 14, 11)
          }
        }
        return
      }
      rect(c, warm ? '#282328' : '#24304a', 0, 42, 156, h)
      if (kind === 'blank') {
        label(c, ink, '今天有什么计划？', 529, 280, 18)
        rect(c, '#edc9a3', 440, 316, 315, 1)
        return
      }
      for (let i = 0; i < 7; i++) {
        const y = 76 + i * 33
        if (i === 0 || i === 2 || i === 4 || i === 5)
          rect(c, ['#d98e45', '', '#b64942', '', '#4e8772', '#be543e'][i], 6, y - 16, 142, 25)
        label(c, '#f3ece4', projects[i], 27, y, 11)
      }
      rect(c, side, 156, 42, 146, h)
      label(c, ink, '工作空间', 173, 76, 15)
      for (let i = 0; i < 13; i++) bar(176, 105 + i * 23, 40 + rand() * 57, ink, 2)
      label(c, ink, '周会记录与进度跟踪', 438, 133, 21)
      for (let i = 0; i < 3; i++) {
        const y = 173 + i * 116
        label(c, ink, ['01   工作计划', '02   讨论事项', '03   待办清单'][i], 438, y, 13)
        for (let j = 0; j < 4; j++) {
          rect(c, ink, 441, y + 16 + j * 16, 3, 3)
          bar(454, y + 16 + j * 16, 72 + rand() * 244, ink, 2)
        }
      }
      rect(c, '#27252a', 0, 551, w, 25)
      for (let i = 0; i < 31; i++) {
        rect(c, colors[(i * i + i * 3) % 7], 225 + i * 19, 555, 15, 15)
        rect(c, '#fff9', 229 + i * 19, 558, 6, 7)
      }
    },
    asleep
      ? { roughness: 0.205, metalness: 0.14 }
      : {
          color: 0x7f8389,
          emissive: 0xffffff,
          emissiveIntensity: 1.08,
          roughness: 0.35
        }
  )
}

const keyColors = {
  charcoal: ['#22262a', '#34373b', '#41444b', '#cccdd1', '#383a40'],
  mist: ['#b9bbc3', '#e5e4e1', '#63656b', '#3f4350', '#83868f'],
  sage: ['#87a084', '#c3d8b2', '#749670', '#42543c', '#6d8c6f'],
  lilac: ['#c4bedb', '#e6e3ee', '#a49cbe', '#6d6787', '#9c8abd'],
  red: ['#d7d1cb', '#323338', '#faf6ee', '#d4d7dc', '#ce3740']
}

// Key widths are measured in 1U. A shared low-poly mould provides true
// depth and spacing for all keys, allowing close, grazing views down the row.
const keyRows = [
  'esc:1.5 F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 del:1.5',
  '~ 1 2 3 4 5 6 7 8 9 0 - = back:2',
  'tab:1.5 Q W E R T Y U I O P [ ] /:1.5',
  "caps:1.8 A S D F G H J K L ; ' enter:2.2",
  'shift:2.2 Z X C V B N M , . / shift:1.8 ↑',
  'ctrl:1.3 fn alt:1.2 space:6 alt:1.3 fn:1.2 ← ↓ →'
]
function keyLayout(visit) {
  for (let i = 0; i < keyRows.length; i++) {
    let x = 0
    for (const word of keyRows[i].split(' ')) {
      const [k, units = '1'] = word.split(':')
      visit(k, i, x / 15, +units / 15)
      x += +units
    }
  }
}

function keySurface(id) {
  return graphic('keyboard-' + id, 1020, 408, (c, w, h) => {
    const [base, cap, mod, text, accent] = keyColors[id]
    rect(c, base, 0, 0, w, h)
    keyLayout((k, i, x, units) => {
      const a = x * w,
        b = (i * h) / 6,
        width = units * w
      const modifier = i === 0 || (k.length > 1 && k !== 'space')
      const color = k === 'esc' || '↑←↓→'.includes(k) ? accent : modifier ? mod : cap
      rect(c, '#0005', a + 2, b + 6, width - 4, 61)
      rect(c, color, a + 4, b + 3, width - 8, 59)
      rect(c, '#fff3', a + 5, b + 3, width - 10, 3)
      rect(c, '#0002', a + 5, b + 56, width - 10, 6)
      if (k !== 'space') label(c, id === 'red' && modifier ? '#484950' : text, k, a + 11, b + 28, 19)
    })
  })
}

function makeKeycaps() {
  const positions = [],
    uv = [],
    index = []
  keyLayout((key, row, x, w) => {
    const first = positions.length / 3
    for (const y of [0, 1]) {
      const pad = 0.037 + y * 0.037
      for (const [u, v] of [
        [x + pad / 15, row + pad],
        [x + w - pad / 15, row + pad],
        [x + w - pad / 15, row + 1 - pad],
        [x + pad / 15, row + 1 - pad]
      ]) {
        positions.push(u - 0.5, y, v / 6 - 0.5)
        uv.push(u, 1 - v / 6)
      }
    }
    for (let i = 0; i < 4; i++) {
      const a = first + i,
        b = first + ((i + 1) % 4)
      index.push(a, a + 4, b, b, a + 4, b + 4)
    }
    index.push(first + 4, first + 7, first + 6, first + 4, first + 6, first + 5)
  })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}

function endFrame(g, x, outer) {
  for (const z of [-0.607, 0.607]) {
    box(g, body, x, 0.374, z, 0.044, 0.7, 0.042)
    box(g, shadow, x, 0.008, z, 0.037, 0.016, 0.035)
  }
  box(g, body, x, 0.039, 0, 0.044, 0.03, 1.251)
  box(g, body, x, 0.698, 0, 0.045, 0.042, 1.265)
  if (!outer) return
  box(g, body, x, 0.365, 0, 0.029, 0.644, 0.194)
  for (let i = 0; i < 15; i++) {
    const y = 0.148 + i * 0.033
    box(g, reveal, x + outer * 0.0148, y, 0, 0.001, 0.008, 0.105)
    box(g, white, x + outer * 0.016, y + 0.004, 0, 0.003, 0.002, 0.11)
  }
}

function pedestal(g, rand, hero, column, showFiles) {
  // The pedestal is tucked inside the powder-coated square leg.
  const p = group(g, showFiles && g.rotation.y > 2 ? -0.424 : 0.437, 0, 0.359)
  for (const side of [-1, 1]) {
    box(p, body, side * 0.188, 0.373, 0, 0.016, 0.692, 0.488)
    for (const z of [-0.177, 0.177]) box(p, shadow, side * 0.16, 0.022, z, 0.042, 0.04, 0.046)
  }
  box(p, body, 0, 0.044, 0, 0.37, 0.035, 0.48)
  box(p, body, 0, 0.695, 0, 0.37, 0.041, 0.48)
  box(p, 0xb7b9b5, 0, 0.355, -0.228, 0.37, 0.636, 0.012)
  box(p, reveal, 0, 0.359, 0.205, 0.367, 0.626, 0.037)
  box(p, 0x363a3c, 0, 0.359, 0.229, 0.364, 0.627, 0.007)
  const ajar = rand()
  let y = 0.678
  for (const [i, height] of [0.164, 0.202, 0.251].entries()) {
    const offset = hero
      ? [0.029, 0.026, 0.162][i]
      : showFiles
        ? [0, 0.094, 0.106][i]
        : (ajar < 0.11 && !i) || (ajar > 0.92 && i === 2)
          ? 0.018 + rand() * 0.072
          : 0
    const center = y - height * 0.5
    y -= height + 0.004
    const z = 0.25 + offset
    soft(p, white, 0, center, z, 0.356, height, 0.022, displayGeo)
    for (let side of [-1, 1]) {
      disk(p, chrome, 0.06 * side, center + height * 0.14, z + 0.012, 0.009, 0.004)
    }
    if (offset > 0.001) {
      for (const s of [-1, 1])
        box(p, body, s * 0.165, center - 0.013, z - 0.093, 0.014, height - 0.054, 0.18)
      box(p, body, 0, center - height / 2 + 0.02, z - 0.093, 0.33, 0.016, 0.18)
      if (hero && i === 2) {
        // The drawer is ajar, revealing a soft pack, spare leads, and receipts.
        box(p, 0x252a33, -0.06, center - 0.006, z - 0.094, 0.171, 0.136, 0.156, 0.042)
        soft(p, 0xd5e5e4, 0.061, center + 0.034, z - 0.092, 0.163, 0.137, 0.116, clothGeo).rotation.x = 0.15
        box(p, 0xa1cae4, 0.081, center + 0.104, z - 0.079, 0.077, 0.009, 0.068, -0.13)
        const cable = []
        for (let k = 0; k <= 63; k++) {
          const a = k * 0.32
          cable.push([
            -0.073 + 0.065 * cos(a),
            center + 0.082 + 0.015 * sin(2 * a),
            z - 0.09 + 0.036 * sin(a) + 0.014 * cos(3.2 * a)
          ])
        }
        cord(p, 0xf6f5f2, cable, 0.003, 65, 6)
        for (let k = 0; k < 8; k++) {
          box(
            p,
            k % 3 === 0 ? 0xcde0d5 : 0xf0ecde,
            -0.035 + 0.0015 * k,
            center + 0.091 + k * 0.001,
            z - 0.125,
            0.18,
            0.0009,
            0.066,
            0.085 - 0.024 * k
          )
        }
        for (let s of [-1, 1]) box(p, chrome, s * 0.177, center - 0.092, z - 0.1, 0.006, 0.017, 0.21)
      } else {
        const shade = pick(rand, [0xd3c6a3, 0x7f99a9, 0xaa9783])
        box(p, shade, -0.021, center - 0.018, z - 0.09, 0.247, height - 0.044, 0.133)
        box(p, 0xd7d1c3, -0.039, center + height / 2 - 0.032, z - 0.103, 0.207, 0.023, 0.082, 0.08)
      }
    }
    const hy = center + height * 0.14
    cord(
      p,
      chrome,
      [
        [-0.063, hy, z + 0.007],
        [-0.06, hy, z + 0.025],
        [-0.038, hy, z + 0.031],
        [0.038, hy, z + 0.031],
        [0.06, hy, z + 0.025],
        [0.063, hy, z + 0.007]
      ],
      0.0046,
      9,
      6
    )
    if (!i && column % 3 !== 2) {
      disk(p, chrome, 0.129, center + 0.038, z + 0.012, 0.009, 0.004)
      box(p, shadow, 0.129, center + 0.038, z + 0.0145, 0.0023, 0.008, 0.001)
    }
  }
}

function worktop(g, i, columns) {
  const x = (i - (columns - 1) / 2) * bay
  const panel = group(g, x, 0, 0)
  box(panel, finish(0xebe9e7, 0.56), 0, 0.737, 0, bay - 0.0018, 0.026, halfDepth * 2).userData.desk = true
  // Painted ABS edge strip, fine seam below the rolled lip of the laminate.
  for (let side of [-1, 1]) {
    box(panel, finish(0xe4e2de, 0.48), 0, 0.736, side * 0.6603, bay - 0.002, 0.023, 0.0016)
    box(panel, 0xb8b7b5, 0, 0.725, side * 0.6611, bay - 0.004, 0.00055, 0.0004)
    rod(panel, white, [-0.698, 0.7485, side * 0.6595], [0.698, 0.7485, side * 0.6595], 0.00152)
  }
  for (const s of [-1, 1]) {
    box(panel, 0xc9cbc8, 0, 0.723, s * 0.646, bay - 0.002, 0.003, 0.025)
    box(panel, body, 0, 0.707, s * 0.585, bay - 0.026, 0.033, 0.03)
    box(panel, body, 0, 0.678, s * 0.065, bay - 0.002, 0.094, 0.014)
  }
  box(panel, 0xc1c3c3, 0, 0.641, 0, bay - 0.012, 0.016, 0.144)
  box(panel, jade, 0, 0.902, 0, bay - 0.005, 0.3, 0.009)
  box(panel, 0xc0d6d2, 0, 1.052, 0, bay - 0.007, 0.002, 0.0093)
  for (const s of [-1, 1]) {
    box(panel, 0x79a19f, s * 0.6975, 0.902, 0, 0.002, 0.3, 0.0093)
    box(panel, chrome, s * 0.594, 0.766, 0, 0.034, 0.032, 0.023)
  }
  if (i === 0) endFrame(g, x - 0.677, -1)
  endFrame(g, x + (i === columns - 1 ? 0.677 : 0.7), i === columns - 1 ? 1 : 0)
  return panel
}

function outlet(g, rand, hasTower) {
  cylinder(g, reveal, 0.537, 0.002, 0.079, 0.034, 0.004)
  cylinder(g, 0xc6c9ca, 0.537, 0.004, 0.079, 0.031, 0.002)
  box(g, shadow, 0.526, 0.005, 0.079, 0.023, 0.001, 0.033)
  if (rand() < 0.48) {
    box(g, 0xeeeae3, 0.302, 0.017, 0.045, 0.245, 0.034, 0.062)
    for (let i = 0; i < 5; i++) {
      const x = 0.208 + i * 0.047
      if (i === 1 || i === 3) {
        box(g, i === 1 ? plastic : white, x, 0.06, 0.045, 0.031, 0.052, 0.042)
        cord(
          g,
          i === 1 ? wire : white,
          [
            [x, 0.074, 0.045],
            [x - 0.011, 0.117, 0.04],
            [x - 0.047, 0.085, 0.026],
            [x - 0.08, 0.025, 0.036]
          ],
          0.0027,
          9
        )
      } else {
        for (const dx of [-0.007, 0.007]) box(g, shadow, x + dx, 0.0344, 0.045, 0.002, 0.001, 0.007)
      }
    }
  }
  if (hasTower) {
    const pc = group(g, -0.532, -topY, 0.272)
    box(pc, plastic, 0, 0.226, 0, 0.196, 0.439, 0.406)
    box(pc, bezel, 0, 0.227, 0.207, 0.186, 0.43, 0.013)
    box(pc, 0x303036, 0, 0.389, 0.215, 0.168, 0.048, 0.006)
    disk(pc, reveal, 0, 0.312, 0.216, 0.012, 0.003)
    for (let i = 0; i < 5; i++) box(pc, shadow, 0, 0.069 + i * 0.014, 0.215, 0.145, 0.004, 0.002)
    cord(
      g,
      wire,
      [
        [-0.52, -0.48, 0.092],
        [-0.452, -0.54, 0.047],
        [-0.328, -0.248, 0.083],
        [-0.238, -0.078, 0.073]
      ],
      0.004,
      14
    )
  }
  cord(
    g,
    wire,
    [
      [0.152, -0.089, 0.068],
      [0.107, -0.23, 0.108],
      [-0.095, -0.28 - rand() * 0.25, 0.146],
      [-0.224, -0.236, 0.104],
      [-0.27, -0.07, 0.07]
    ],
    0.003,
    15
  )
}

function rail(g, m, x1, z1, x2, z2, y, w, h) {
  return box(
    g,
    m,
    (x1 + x2) / 2,
    y,
    (z1 + z2) / 2,
    Math.hypot(x2 - x1, z2 - z1),
    h,
    w,
    Math.atan2(z1 - z2, x2 - x1)
  )
}

function monitor(
  g,
  {
    x = -0.1,
    z = 0.158,
    y = 0,
    yaw = 0,
    width = 0.556,
    rise = 0.32,
    kind = 'sleep',
    stand = 0,
    camera = false,
    bar = false
  }
) {
  const m = group(g, x, y, z, yaw)
  const metal = stand === 2 ? aluminum : plastic
  if (stand === 1) {
    for (const side of [-1, 1]) rail(m, plastic, 0, -0.03, side * 0.163, 0.095, 0.008, 0.022, 0.016)
    rail(m, plastic, 0, -0.027, 0, -0.109, 0.008, 0.042, 0.016)
    cylinder(m, bezel, 0, rise * 0.5, -0.037, 0.016, rise)
  } else {
    soft(m, metal, 0, 0.009, 0.008, 0.242, 0.018, 0.178, keyboardGeo)
    box(m, metal, 0, rise * 0.5, -0.042, 0.061, rise, 0.033)
    box(m, stand === 2 ? 0x8b8d95 : 0x343438, 0, rise * 0.51, -0.061, 0.037, rise * 0.87, 0.007)
  }
  const aspect = 9 / 16
  const h = width * aspect + 0.014
  const panel = group(m, 0, rise, 0.005)
  panel.rotation.x = -0.056
  soft(panel, bezel, 0, 0, 0, width, h, 0.023, displayGeo)
  soft(panel, plastic, 0, -0.016, -0.015, width * 0.72, h * 0.62, 0.031, displayGeo)
  box(panel, metal, 0, 0, -0.035, 0.117, 0.117, 0.014)
  box(panel, 0x313437, 0, -h * 0.5 + 0.009, 0.0115, width - 0.004, 0.017, 0.0025)
  face(panel, screen(kind), 0, 0.006, 0.012, width - 0.012, (width - 0.012) * aspect)
  box(panel, 0xacadb0, 0, -h * 0.5 + 0.009, 0.013, 0.023, 0.003, 0.001)
  // Vents, press-fit back, mounting screws and a small specification sticker.
  const sticker = graphic('display-spec', 460, 212, (c, w, h) => {
    rect(c, '#313336', 0, 0, w, h)
    label(c, '#a6a8a9', 'LCD DISPLAY      100-240V    50/60Hz', 19, 31, 19)
    for (let j = 0; j < 5; j++) rect(c, '#8e9092', 19, 52 + j * 13, 258 - (j % 3) * 41, 5)
    for (let j = 0; j < 47; j++) rect(c, '#b2b3b5', 19 + j * 5, 132, 1 + (j % 4), 55)
    label(c, '#b2b3b5', 'CE     FCC', 294, 161, 32)
  })
  face(panel, sticker, -width * 0.211, -0.048, -0.0311, 0.091, 0.045).rotation.y = PI
  for (let j = -10; j <= 10; j++) box(panel, 0x101114, j * 0.011, 0.049, -0.03105, 0.005, 0.016, 0.001)
  for (let u of [-1, 1])
    for (let v of [-1, 1]) disk(panel, 0x08090a, 0.049 * u, 0.047 * v, -0.043, 0.0035, 0.002)
  if (kind !== 'sleep') box(panel, 0xafd1eb, width * 0.45, -h * 0.5 + 0.009, 0.013, 0.005, 0.002, 0.001)
  if (camera || bar) {
    box(panel, plastic, 0, h / 2, -0.004, 0.06, 0.018, 0.049)
    if (camera) {
      soft(panel, bezel, 0, h / 2 + 0.013, 0.019, 0.069, 0.024, 0.021)
      disk(panel, shadow, 0, h / 2 + 0.013, 0.031, 0.01, 0.003)
      disk(panel, 0x101823, 0, h / 2 + 0.013, 0.034, 0.007, 0.004)
    }
    if (bar) {
      cylinder(panel, bezel, 0, h / 2 + 0.009, 0.026, 0.011, 0.401).rotation.z = PI / 2
      box(panel, 0xdfdfd8, 0, h / 2 + 0.0003, 0.03, 0.385, 0.002, 0.009)
    }
  }
  cord(
    m,
    wire,
    [
      [0, rise - 0.074, -0.029],
      [0.023, rise * 0.43, -0.049],
      [0.074, 0.046, -0.075],
      [0.175, 0.005, -0.052],
      [0.189, 0.004, 0.032],
      [0.13, 0.004, 0.055]
    ],
    0.0028,
    13
  )
  return m
}

function laptop(g, x, z, yaw, kind, raised = false, dark = false) {
  const l = group(g, x, 0, z, yaw)
  const m = dark ? finish(0x5a5d64, 0.41, 0.33) : aluminum
  const pitch = raised ? 0.29 : 0.036
  const height = 0.015 + 0.112 * sin(pitch)
  const base = group(l, 0, height, 0)
  base.rotation.x = pitch
  soft(base, m, 0, 0, 0, 0.324, 0.013, 0.226, keyboardGeo)
  face(base, keySurface('charcoal'), 0, 0.007, -0.034, 0.294, 0.116, true)
  box(base, dark ? shadow : 0x98999d, 0, 0.0069, 0.064, 0.112, 0.0008, 0.071)
  box(base, m, 0, 0.0074, 0.064, 0.11, 0.0008, 0.069)
  box(base, plastic, 0, 0, -0.111, 0.268, 0.011, 0.006)
  for (const side of [-1, 1]) {
    box(base, bezel, side * 0.162, 0, -0.07, 0.001, 0.003, 0.011)
    box(base, bezel, side * 0.162, 0, -0.049, 0.001, 0.003, 0.011)
    if (raised) {
      box(l, chrome, side * 0.11, 0.033, -0.079, 0.019, 0.064, 0.026)
      box(l, chrome, side * 0.11, 0.004, -0.015, 0.021, 0.008, 0.176)
    }
  }
  const tilt = -0.254
  const panel = group(
    l,
    0,
    height + 0.109 * sin(pitch) + 0.102 * cos(tilt),
    -0.109 * cos(pitch) + 0.102 * sin(tilt)
  )
  panel.rotation.x = tilt
  soft(panel, m, 0, 0, 0, 0.324, 0.211, 0.006, displayGeo)
  box(panel, bezel, 0, 0, 0.0028, 0.322, 0.208, 0.0018)
  face(panel, screen(kind), 0, 0.004, 0.0044, 0.311, 0.184)
  disk(panel, 0x40464e, 0, 0.101, 0.0046, 0.0018, 0.0005)
  box(l, 0xdadbdc, -0.174, height + 0.06 * sin(pitch), -0.057, 0.025, 0.006, 0.012)
  cord(
    l,
    0xd9d9d9,
    [
      [-0.18, height + 0.06 * sin(pitch), -0.057],
      [-0.199, 0.005, -0.058],
      [-0.184, 0.004, -0.122],
      [-0.161, 0.004, -0.151],
      [-0.119, 0.004, -0.144],
      [-0.084, 0.004, -0.2]
    ],
    0.0019,
    12
  )
}

function keyboard(g, { x = -0.115, z = 0.503, yaw = 0, id = 'charcoal', coiled = false }) {
  const k = group(g, x, 0, z, yaw)
  const bodyColor = { charcoal: plastic, mist: 0xdad8d3, red: 0xf4eee9, sage: 0x8ca388, lilac: 0xd5d0eb }[
    id
  ]
  const board = group(k, 0, 0.013, 0)
  board.rotation.x = 0.054
  soft(board, bodyColor, 0, 0, 0, 0.359, 0.018, 0.15, keyboardGeo)
  add(board, cached('keycaps', makeKeycaps), keySurface(id), 0, 0.008, 0, 0.341, 0.011, 0.136)
  if (coiled) {
    cord(
      k,
      wire,
      [
        [-0.02, 0.015, -0.074],
        [-0.021, 0.012, -0.126],
        [-0.041, 0.01, -0.151]
      ],
      0.0025,
      9
    )
    const coils = []
    for (let i = 0; i <= 120; i++) {
      const theta = i * 0.4 * PI
      coils.push([-0.041 - i * 0.00115, 0.009 + sin(theta) * 0.0075, -0.158 + cos(theta) * 0.0075])
    }
    cord(k, wire, coils, 0.0025, 120, 5)
    cord(
      k,
      wire,
      [coils[120], [-0.215, 0.004, -0.161], [-0.267, 0.003, -0.233], [-0.23, 0.003, -0.339]],
      0.002,
      11
    )
  } else if (id === 'charcoal') {
    cord(
      k,
      wire,
      [
        [-0.038, 0.011, -0.074],
        [-0.038, 0.003, -0.132],
        [-0.137, 0.003, -0.184],
        [-0.177, 0.004, -0.266],
        [-0.115, 0.009, -0.38]
      ],
      0.0019,
      13
    )
  }
}

function mouse(g, x, z, light = false, mat = false, yaw = 0, color, pad = 0x242830) {
  const base = group(g, x, mat ? 0.003 : 0, z, yaw)
  const m = color ? finish(color, 0.35) : light ? finish(0xe1e1df, 0.42) : plastic
  if (mat) box(base, pad, 0.009, -0.0015, -0.01, 0.22, 0.003, 0.193)
  soft(base, light ? reveal : bezel, 0, 0.008, 0, 0.063, 0.016, 0.108, clothGeo)
  add(base, sphereGeo, m, 0, 0.013, 0.008, 0.032, 0.023, 0.05)
  soft(base, m, 0, 0.018, -0.017, 0.059, 0.019, 0.071, clothGeo).rotation.x = -0.19
  box(base, light ? reveal : bezel, 0, 0.027, -0.034, 0.001, 0.003, 0.029).rotation.x = -0.19
  cylinder(base, light ? 0xbabab8 : 0x35373a, 0, 0.031, -0.019, 0.009, 0.008, 1, 10).rotation.z = PI / 2
  if (mat && !light)
    cord(
      base,
      wire,
      [
        [0, 0.013, -0.052],
        [-0.011, 0.003, -0.081],
        [0.025, 0.002, -0.135],
        [0.074, 0.001, -0.203],
        [0.056, 0.001, -0.269],
        [0.003, 0.002, -0.326]
      ],
      0.0017,
      13
    )
}

function basket(g, rand, color, liner, stuffed, x = 0.48, z = 0.821) {
  const p = group(g, x, 0, z, rand() * PI)
  if (color === 0xc6152a) p.scale.set(0.937, 1, 0.937)
  const red = color === 0xc6152a
  const holes = graphic(
    'perforations' + color,
    512,
    128,
    (c, w, h) => {
      rect(c, '#' + color.toString(16).padStart(6, '0'), 0, 0, w, h)
      const nx = red ? 86 : 48,
        ny = red ? 24 : 13
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const a = w / nx,
            b = (h - 10) / ny
          c.clearRect(a * (i + 0.19), 5 + j * b, a * 0.64, b * 0.66)
        }
    },
    { side: THREE.DoubleSide, alphaTest: 0.42, roughness: 0.52 }
  )
  holes.userData.perforated = true
  cylinder(p, holes, 0, 0.126, 0, 0.094, 0.237, 1.34, 32, true)
  cylinder(p, color, 0, 0.009, 0, 0.095, 0.017, 1, 24)
  cylinder(p, color, 0, 0.246, 0, 0.128, 0.015, 1, 48, true)
  const rim = cached('basketRim', () => new THREE.TorusGeometry(0.126, 0.005, 9, 54))
  add(p, rim, finish(color, 0.34), 0, 0.252, 0).rotation.x = PI / 2
  const foot = cached('basketFoot', () => new THREE.TorusGeometry(0.094, 0.004, 7, 36))
  add(p, foot, color, 0, 0.015, 0).rotation.x = PI / 2
  if (liner) {
    const m = finish(0x252426, 0.37)
    cylinder(p, m, 0, 0.193, 0, 0.112, 0.095, 1.12, 24, true)
    cylinder(p, wire, 0, 0.186, 0, 0.116, 0.013, 1, 24)
    const bag = cached('liner', () => {
      const geo = new THREE.TorusGeometry(0.125, 0.012, 6, 40)
      const p = geo.attributes.position
      for (let i = 0; i < p.count; i++) {
        const t = Math.atan2(p.getY(i), p.getX(i))
        const r = 1 + 0.021 * sin(t * 11) + 0.009 * cos(t * 17)
        p.setXYZ(i, p.getX(i) * r, p.getY(i) * r, p.getZ(i) * 1.8 + 0.008 * sin(6 * t))
      }
      geo.computeVertexNormals()
      return geo
    })
    add(p, bag, m, 0, 0.232, 0).rotation.x = PI / 2
  }
  if (!stuffed) return
  if (red) {
    // Crushed water bottle below loose tissues, beside the partly open drawer.
    const bottle = group(p, 0.012, 0.11, 0.024, -0.46)
    bottle.rotation.z = 0.26
    const pet = new THREE.MeshStandardMaterial({
      color: 0xa7d8d1,
      roughness: 0.23,
      transparent: true,
      opacity: 0.31,
      depthWrite: false,
      side: THREE.DoubleSide
    })
    cylinder(bottle, pet, 0, 0.014, 0, 0.03, 0.143, 1, 19)
    cylinder(bottle, pet, 0, 0.096, 0, 0.012, 0.038, 2.5, 21)
    cylinder(bottle, 0x51987b, 0, 0.12, 0, 0.013, 0.011, 1, 18)
    for (let j = 0; j < 5; j++) cylinder(bottle, pet, 0, -0.032 + j * 0.012, 0, 0.032, 0.004, 1, 21)
    const tissue = new THREE.MeshStandardMaterial({
      color: 0xe3ded5,
      roughness: 0.89,
      side: THREE.DoubleSide
    })
    for (let j = 0; j < 8; j++) {
      const g = new THREE.PlaneGeometry(1, 1, 16, 13)
      const a = g.attributes.position
      for (let k = 0; k < a.count; k++) {
        const u = a.getX(k),
          v = a.getY(k)
        const ridge = 0.039 * Math.abs(sin(u * 5 + v * 3 + j * 2)) + 0.011 * cos(v * 19 + u * 7 + j)
        const folded = 0.015 * sin(u * 19 + v * 7 + j * 4)
        a.setXYZ(
          k,
          0.096 * u + folded * 0.72,
          ridge + 0.031 * u + 0.019 * sin(v * 8 + j * 2),
          0.074 * v + folded
        )
      }
      g.computeVertexNormals()
      const theta = j * 2.31
      add(p, g, tissue, 0.058 * sin(theta), 0.112 + j * 0.008, 0.061 * cos(theta)).rotation.y = theta
    }
    return
  }
  const scrap = cached('paper', () => {
    const geo = new THREE.IcosahedronGeometry(1, 2)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i)
      const r = 0.89 + 0.17 * sin(x * 14 + y * 12 + z * 13) + 0.12 * cos(y * 8 - z * 12)
      pos.setXYZ(i, x * r, y * r, z * r)
    }
    geo.computeVertexNormals()
    return geo
  })
  for (let i = 0; i < 7; i++) {
    const theta = i * 2.34
    add(
      p,
      scrap,
      i === 2 ? 0xe4d7be : white,
      0.061 * sin(theta),
      0.202 + i * 0.006,
      0.061 * cos(theta),
      0.06,
      0.035,
      0.051
    ).rotation.y = theta
  }
}

function miniFan(g, x, z, yaw, m = white) {
  const fan = group(g, x, 0, z, yaw)
  cylinder(fan, m, 0, 0.012, 0, 0.073, 0.023, 0.81, 24)
  box(fan, m, 0, 0.072, -0.036, 0.039, 0.119, 0.031)
  const motor = group(fan, 0, 0.14, 0)
  motor.rotation.x = -0.16
  disk(motor, m, 0, 0, 0, 0.092, 0.059)
  disk(motor, 0x17191d, 0, 0, 0.029, 0.086, 0.005)
  const lip = cached('fan-rim', () => new THREE.TorusGeometry(0.089, 0.0031, 5, 28))
  add(motor, lip, m, 0, 0, 0.037)
  const cage = cached('fan-grille', () => new THREE.TorusGeometry(0.058, 0.0013, 4, 24))
  add(motor, cage, m, 0, 0, 0.039)
  for (let i = 0; i < 16; i++) {
    const vent = box(motor, 0x17191d, 0, 0, -0.03, 0.0026, 0.158, 0.0016)
    vent.rotation.z = (i * PI) / 16
  }
  disk(motor, m, 0, 0, -0.032, 0.036, 0.007)
  disk(motor, 0xababaa, 0, 0, -0.035, 0.023, 0.003)
  for (let i = 0; i < 5; i++) {
    const a = i * 1.25664
    add(
      motor,
      sphereGeo,
      m === white ? 0xbdc1c3 : 0x53575e,
      0.043 * cos(a),
      0.043 * sin(a),
      0.031,
      0.038,
      0.017,
      0.004
    ).rotation.z = a - 0.32
  }
  for (let i = 0; i < 16; i++) {
    const a = (PI * i) / 16
    box(motor, m, 0, 0, 0.039, 0.0026, 0.176, 0.0026).rotation.z = a
  }
  disk(motor, m, 0, 0, 0.041, 0.025, 0.009)
  for (const s of [-1, 1]) {
    soft(fan, m, 0.091 * s, 0.083, 0, 0.012, 0.145, 0.046)
    cylinder(fan, shadow, 0.098 * s, 0.133, 0, 0.016, 0.005, 1, 12).rotation.z = PI / 2
  }
}

function mug(g, x, z, color, yaw) {
  const p = group(g, x, 0, z, yaw)
  const mat = finish(color, 0.26)
  const interior = cached(
    'mugInterior',
    () => new THREE.MeshStandardMaterial({ color: 0xede8df, roughness: 0.3, side: THREE.BackSide })
  )
  cylinder(p, mat, 0, 0.05, 0, 0.039, 0.098, 1.07, 24, true)
  cylinder(p, interior, 0, 0.093, 0, 0.039, 0.012, 1, 24, true)
  cylinder(p, finish(0x684635, 0.19), 0, 0.089, 0, 0.041, 0.003, 1, 24)
  const ring = cached('mug', () => new THREE.TorusGeometry(0.041, 0.002, 5, 24))
  add(p, ring, mat, 0, 0.099, 0).rotation.x = PI / 2
  cord(
    p,
    mat,
    [
      [0.036, 0.081, 0],
      [0.058, 0.079, 0],
      [0.07, 0.065, 0],
      [0.068, 0.041, 0],
      [0.057, 0.026, 0],
      [0.036, 0.023, 0]
    ],
    0.006,
    10,
    6
  )
}

function drink(g, x, z, type) {
  if (type === 'coffee') {
    const sleeve = graphic('cupLabel', 384, 224, (c, w, h) => {
      gradient(c, w, h, ['#b33926', '#752a26', '#341e1d', '#c28135'])
      rect(c, '#fac641', 0, 202, w, 22)
      for (const dx of [24, 206]) {
        label(c, '#f9e0c2', '醇 香 咖 啡', dx, 63, 24)
        label(c, '#faf2df', 'COFFEE', dx, 103, 29)
        for (let j = 0; j < 8; j++) rect(c, '#f1ebdb', dx, 130 + j * 6, 88 - (j % 3) * 9, 2)
      }
    })
    cylinder(g, sleeve, x, 0.066, z, 0.032, 0.132, 1.34, 24)
    cylinder(g, white, x, 0.132, z, 0.046, 0.011, 1, 24)
    cylinder(g, 0xf1f0ed, x, 0.141, z, 0.043, 0.013, 0.95, 24)
    box(g, 0x68676c, x, 0.1478, z + 0.034, 0.014, 0.001, 0.004)
  } else if (type === 'water') {
    const bottle = finish(0xb8cfd6, 0.23, 0.12)
    cylinder(g, bottle, x, 0.086, z, 0.032, 0.17, 1, 16)
    cylinder(g, bottle, x, 0.185, z, 0.032, 0.028, 0.49, 16)
    cylinder(g, 0xbd3735, x, 0.208, z, 0.017, 0.021)
    cylinder(g, white, x, 0.113, z, 0.0324, 0.058)
    cylinder(g, 0xb43730, x, 0.132, z, 0.0327, 0.013)
    cylinder(g, 0x658e83, x, 0.095, z, 0.0327, 0.006)
  } else {
    const m = finish(type, 0.36, 0.18)
    cylinder(g, m, x, 0.095, z, 0.036, 0.19, 1, 20)
    cylinder(g, aluminum, x, 0.191, z, 0.0365, 0.008, 1, 20)
    cylinder(g, plastic, x, 0.209, z, 0.037, 0.028, 1, 20)
    cylinder(g, shadow, x, 0.225, z, 0.028, 0.007)
    box(g, 0xb5b2ac, x, 0.044, z + 0.036, 0.012, 0.006, 0.001)
  }
}

function pens(g, x, z, rand) {
  const holder = finish(0x909397, 0.52, 0.21)
  cylinder(g, holder, x, 0.046, z, 0.039, 0.091, 1, 18, true)
  cylinder(g, shadow, x, 0.084, z, 0.039, 0.002)
  for (let i = 0; i < 8; i++) {
    const t = i * 2.38
    const r = 0.03 + rand() * 0.029
    const dx = r * sin(t),
      dz = r * cos(t)
    const h = 0.116 + rand() * 0.058
    const col = pick(rand, [wire, plastic, 0x334e80, 0xcd523e, 0xe8dad2])
    rod(g, col, [x, 0.03, z], [x + dx, h, z + dz], 0.0047)
    rod(g, chrome, [x + dx * 0.956, h - 0.005, z + dz * 0.956], [x + dx, h, z + dz], 0.0052)
  }
}

function notebook(g, x, z, yaw, rand, count = 1) {
  const p = group(g, x, 0, z, yaw)
  const colors = [0x882b2e, 0x313d50, 0xb59870, 0x637959, 0x25292e]
  let last
  for (let i = 0; i < count; i++) {
    const a = group(p, rand() * 0.013, 0.024 * i, rand() * 0.013, rand() * 0.29 - 0.14)
    last = a
    const m = pick(rand, colors)
    box(a, m, 0, 0.0012, 0, 0.15, 0.0024, 0.209)
    box(a, m, 0, 0.0228, 0, 0.15, 0.0024, 0.209)
    box(a, 0xe3dccc, 0.001, 0.012, 0, 0.145, 0.019, 0.205)
    soft(a, m, -0.073, 0.012, 0, 0.006, 0.024, 0.21)
    for (const h of [0.006, 0.008, 0.013, 0.018]) {
      box(a, 0xc9bfae, 0.0736, h, 0, 0.0004, 0.00033, 0.204)
      box(a, 0xd3c8ba, 0.002, h, 0.1026, 0.143, 0.00032, 0.0004)
    }
    box(a, 0x45403f, 0.059, 0.0245, 0, 0.005, 0.0011, 0.21)
    box(a, 0x45403f, 0.059, 0.012, 0.1048, 0.005, 0.024, 0.001)
    box(a, 0xad5241, -0.023, 0.012, 0.105, 0.004, 0.001, 0.029, -0.11)
    if (i + 1 === count) {
      const id = colors.indexOf(m)
      const inside = graphic('bookplate' + id, 240, 104, (c, w, h) => {
        rect(c, '#ece7db', 0, 0, w, h)
        c.lineWidth = 2
        c.strokeStyle = '#a39884'
        c.strokeRect(5, 5, w - 10, h - 10)
        label(c, '#3b3c40', ['工作手册', '项目笔记', '记录本', '计划笔记', '工作日志'][id], 17, 45, 25)
        rect(c, '#afa08a', 16, 55, 203, 2)
        label(c, '#72665d', 'NOTES   /   VOL. 0' + (id + 1), 18, 84, 16)
      })
      face(a, inside, -0.009, 0.02425, -0.047, 0.091, 0.04, true)
    }
  }
  const y = 0.029
  rod(last, plastic, [-0.054, y, 0.075], [0.024, y, -0.036], 0.0048)
  rod(last, chrome, [-0.054, y, 0.075], [-0.06, y, 0.083], 0.003)
  rod(last, chrome, [0.01, y + 0.005, -0.017], [0.023, y + 0.005, -0.036], 0.0014)
  rod(last, chrome, [0.024, y, -0.036], [0.026, y, -0.039], 0.0037)
}

function pagePrint(left) {
  return graphic('spread-' + left, 368, 506, (c, w, h) => {
    rect(c, '#f1ede4', 0, 0, w, h)
    for (let i = 0; i < 32; i++) {
      if (i % 9 === 0) continue
      label(
        c,
        '#696258',
        i % 9 === 1 ? '笔记  /  ' + (i + 12) : '记录  计划   ·   行动     进度',
        32,
        19 + i * 14,
        10
      )
      rect(c, '#8c8279', 204, 17 + i * 14, 64 + 51 * sin(i), 1)
    }
    rect(c, '#baac99', left ? w - 14 : 8, 8, 2, 489)
    label(c, '#695d53', left ? '118' : '119', 164, 486, 14)
  })
}

function documents(g, x, z, rand) {
  const p = group(g, x, 0, z, rand() * 0.19 - 0.09)
  const print = graphic('sheet', 384, 540, (c, w, h) => {
    const digit = randomStream(91)
    rect(c, '#f7f5ee', 0, 0, w, h)
    label(c, '#414854', '项目进度计划表', 28, 43, 19)
    label(c, '#717581', '11  /  2026', 286, 43, 13)
    rect(c, '#38576b', 28, 59, w - 56, 4)
    rect(c, '#668394', 28, 87, w - 56, 24)
    label(c, '#f3f7f8', '编号      工作内容                 状态               时间', 37, 104, 12)
    for (let i = 0; i < 15; i++) {
      const y = 124 + i * 21
      if (i % 2 === 0) rect(c, '#e4ebef', 28, y - 12, w - 56, 21)
      label(c, '#5f676d', String(101 + i), 37, y + 1, 10)
      rect(c, '#82858a', 82, y - 5, 33 + 47 * digit(), 3)
      rect(c, '#9ba2aa', 82, y + 1, 24 + 40 * digit(), 2)
      label(c, '#51565c', i < 6 ? '完成' : i < 10 ? '进行中' : '待确认', 202, y, 10)
      rect(c, '#d3d6d8', 266, y - 5, 72, 6)
      rect(c, i < 8 ? '#74a9a1' : '#c0b080', 266, y - 5, i < 6 ? 72 : 12 + 44 * digit(), 6)
    }
    for (const i of [28, 73, 184, 252, 355]) rect(c, '#b9c2c9', i, 111, 1, 316)
    rect(c, '#bbc2c7', 28, 426, w - 56, 1)
    label(c, '#65656b', '备注', 28, 465, 12)
    rect(c, '#bbc2c7', 70, 467, 282, 1)
    label(c, '#9b9ea1', '1 / 2', 177, 508, 11)
  })
  box(p, 0xd8d7d2, 0, 0.003, 0, 0.183, 0.006, 0.253)
  for (let i = 0; i < 3; i++) {
    const sheet = group(
      p,
      0.005 * sin(i * 3),
      0.006 + 0.0013 * i,
      0.007 * cos(i),
      [0.061, -0.035, 0.022][i]
    )
    box(sheet, 0xeeeae1, 0, 0.0006, 0, 0.18, 0.0012, 0.251)
    if (i === 2) {
      face(sheet, print, 0, 0.0014, 0, 0.18, 0.251, true)
      box(sheet, 0x34383d, -0.067, 0.001, -0.119, 0.021, 0.009, 0.018)
      for (const d of [-1, 1])
        cord(
          sheet,
          chrome,
          [
            [-0.075, 0.001 + d * 0.004, -0.115],
            [-0.073, 0.001 + d * 0.005, -0.092],
            [-0.063, 0.001 + d * 0.005, -0.092],
            [-0.059, 0.001 + d * 0.004, -0.115]
          ],
          0.0008,
          8
        )
    }
  }
}

function tissueFold(p, y) {
  box(p, 0xd1cbc4, 0, y, 0, 0.102, 0.002, 0.015)
  const tissue = cached(
    'tissue',
    () =>
      new THREE.MeshStandardMaterial({
        side: THREE.DoubleSide,
        roughness: 0.95,
        vertexColors: true
      })
  )
  fabricGrid(p, tissue, 14, 6, (s, t) => {
    const x = (s - 0.5) * (0.095 + 0.021 * t)
    const z = (0.004 + 0.011 * t) * cos(25 * s - 1.3 * t) - 0.018 * s * t
    const h = y + 0.003 + t * (0.059 + 0.012 * cos(9 * s) + 0.006 * sin(19 * s))
    return [[x, h, z], new THREE.Color(0xf5f2e9).multiplyScalar(0.81 + 0.19 * t)]
  })
}

function tissues(g, x, z, color, yaw) {
  const t = group(g, x, 0, z, yaw)
  soft(t, color, 0, 0.034, 0, 0.143, 0.066, 0.09)
  tissueFold(t, 0.067)
}

// A shared construction for soft shells// A shared construction for soft shells and ribbons. UVs follow the fabric
// around the object so the weave, light seams and buckles stay in register.
function fabricGrid(g, material, across, along, sample) {
  const pos = [],
    uv = [],
    colors = [],
    index = []
  for (let j = 0; j <= along; j++) {
    for (let i = 0; i <= across; i++) {
      const s = i / across,
        t = j / along
      const [point, tint, u = s, v = t] = sample(s, t)
      pos.push(...point)
      colors.push(tint.r, tint.g, tint.b)
      uv.push(u, v)
      const a = j * (across + 1) + i
      if (i && j) index.push(a - across - 2, a - across - 1, a, a - across - 2, a, a - 1)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return add(g, geo, material, 0, 0, 0)
}

function woven(webbing = false) {
  const mat = graphic(
    webbing ? 'webbing' : 'twill',
    256,
    256,
    (c, w, h) => {
      const rand = randomStream(208)
      rect(c, '#cfcfcf', 0, 0, w, h)
      for (let i = 0; i < h; i += 2) {
        rect(c, '#0001', i, 0, 1, h)
        for (let j = 0; j < w; j += 3) {
          const x = j + (i % 4) / 2
          rect(c, rand() > 0.5 ? '#0002' : '#fff8', x, i, webbing ? 1 : 2, 2)
        }
      }
      if (webbing) {
        for (const x of [12, 239]) {
          rect(c, '#0005', x - 5, 0, 12, h)
          for (let y = 1; y < h; y += 8) rect(c, '#fff9', x, y, 3, 6)
        }
      }
    },
    { vertexColors: true, roughness: 0.83, side: THREE.DoubleSide }
  )
  mat.map.wrapS = mat.map.wrapT = THREE.RepeatWrapping
  return mat
}

function strap(g, points, width, color, axis = [1, 0, 0], steps = 20) {
  const curve = new THREE.CatmullRomCurve3(points.map((v) => new THREE.Vector3(...v)))
  const repeats = curve.getLength() / 0.113
  const tint = new THREE.Color(color)
  const side = new THREE.Vector3(...axis)
  const normal = new THREE.Vector3()
  fabricGrid(g, woven(true), 4, steps, (s, t) => {
    const tangent = curve.getTangent(t)
    normal.crossVectors(tangent, side).normalize()
    side.crossVectors(normal, tangent).normalize()
    const bulge = (0.5 - Math.abs(s - 0.5)) * width * 0.16
    const p = curve
      .getPoint(t)
      .addScaledVector(side, (s - 0.5) * width)
      .addScaledVector(normal, bulge)
    return [p.toArray(), tint, s, t * repeats]
  })
}

// Non-rigid cross sections, a folded base and twin seams. Reuse the same
// pattern for travel packs but change fullness, lean and the pocket flap.
function pack(g, x, z, color, yaw, style = 'day') {
  const p = group(g, x, 0, z, yaw)
  const travel = style === 'travel'
  const cocoa = style === 'cocoa'
  const rand = randomStream(Math.round(1000 * x + 4200 * z + color))
  const height = travel ? 0.434 : cocoa ? 0.405 : 0.372 + 0.069 * rand()
  const width = travel ? 0.169 : cocoa ? 0.159 : 0.138 + 0.018 * rand()
  const depth = travel ? 0.109 : 0.084 + rand() * 0.009
  const lean = cocoa ? 0.126 : travel ? 0.114 : 0.066 + rand() * 0.028
  const phase = 6.28 * rand()
  const piping = cocoa ? 0x423330 : 0x1b1d24
  const fabric = new THREE.Color(color)
  const shell = (a, t) => {
    const ux = Math.sign(sin(a)) * Math.abs(sin(a)) ** 0.61
    const uz = Math.sign(cos(a)) * Math.abs(cos(a)) ** 0.62
    const rounded = Math.sqrt(Math.max(0.00001, 1 - Math.max(0, (t - 0.73) / 0.27) ** 3))
    const floor = 1 - 0.22 * Math.exp(-t * 70)
    const dart = Math.abs(ux) ** 3
    const crease =
      0.003 * sin(25 * t + 4 * ux + phase) * (1 - t) +
      0.007 * cos(49 * t - 7 * ux - phase) * dart * Math.exp(-4 * t) -
      0.011 * Math.exp(-((18 * (t - 0.48 - 0.22 * ux)) ** 2)) * (0.21 + 0.79 * dart) +
      0.003 * sin(10 * a - 5 * t)
    const w = width * rounded * floor * (1 + 0.05 * sin(6 * t + phase))
    const d = depth * rounded * floor * (1.03 - 0.18 * t)
    const pocket =
      Math.max(0, uz) *
      (cocoa ? 0.012 : 0.033) *
      (1 / (1 + Math.exp(58 * (t - 0.594 - 0.045 * ux)))) *
      (1 - Math.exp(-23 * t))
    const xx = ux * (w + crease * rounded) + 0.008 * sin(t * 6) + 0.011 * t * Math.cos(phase)
    const yy = height * t + sin(PI * t) * (0.006 * sin(5 * a + phase) - 0.013 * uz * uz)
    const zz = lean * (0.54 - t) + uz * (d + crease * rounded + pocket)
    return [xx, yy, zz]
  }
  fabricGrid(p, woven(), 48, 32, (s, t) => {
    const a = (s - 0.5) * 2 * PI
    const front = cos(a)
    const crease = 0.11 * cos(13 * a + 4 * t) * Math.exp(-3 * t)
    const tint = (front < -0.17 ? new THREE.Color(0x282a30) : fabric.clone()).multiplyScalar(
      (0.57 + 0.54 * Math.min(1, 7 * t) + crease * 0.45) * (front < 0.2 ? 0.8 : 1)
    )
    return [shell(a, t), tint, 4 * s, 2 * t]
  })

  if (cocoa || travel) {
    // The foam back of the pack bears against the partition.
    const back = group(p, 0, height * 0.415, -0.08)
    back.rotation.x = -0.236
    const m = cached('pack-foam', () => {
      const material = new THREE.MeshStandardMaterial({ color: 0x22252c, roughness: 0.82 })
      material.userData.nylon = true
      return material
    })
    soft(back, m, 0, 0, 0, 0.256, height * 0.795, 0.077, clothGeo)
  }
  const hardware = finish(0x757677, 0.32, 0.65)
  const line = (material, points, radius) => cord(p, material, points, radius, points.length * 2, 5)
  for (const sign of [-1, 1]) {
    const zip = [],
      pipingLine = []
    for (let i = 0; i <= 20; i++) {
      const t = 0.07 + (0.93 * i) / 20
      zip.push(shell(sign * 1.38, t))
      pipingLine.push(shell(sign * 0.625, t * 0.962))
    }
    line(0x191b21, zip, 0.0042)
    line(piping, pipingLine, cocoa ? 0.004 : 0.0026)
    const [ax, ay, az] = zip[sign < 0 ? 14 : 12]
    box(p, hardware, ax, ay, az, 0.012, 0.018, 0.009)
    rod(p, chrome, [ax, ay, az], [ax + 0.014 * sign, ay - 0.028, az + 0.007], 0.004, 0.003)
    // The lower ends of the straps are loose on the worktop.
    strap(
      p,
      [
        [sign * 0.052, height * 0.923, -0.061],
        [sign * 0.096, height * 0.81, -0.118],
        [sign * 0.124, height * 0.58, -0.125],
        [sign * 0.13, 0.109, -0.113],
        [sign * 0.124, 0.037, -0.06],
        [sign * 0.117, 0.019, -0.016]
      ],
      cocoa ? 0.057 : 0.046,
      0x24272b
    )
    strap(
      p,
      [
        [sign * 0.128, 0.069, -0.076],
        [sign * 0.145, 0.019, -0.06],
        [sign * 0.157, 0.004, -0.013],
        [sign * 0.174, 0.003, 0.067],
        [sign * 0.205, 0.003, 0.123],
        [sign * (0.205 + rand() * 0.065), 0.002, 0.152 + rand() * 0.066]
      ],
      0.018,
      0x272a30,
      [0, 0, 1]
    )
    box(p, bezel, sign * 0.145, 0.022, -0.061, 0.027, 0.012, 0.014, sign * 0.12)
  }
  const arch = []
  for (let i = -8; i <= 8; i++) arch.push(shell((i * 0.625) / 8, 0.962 - 0.043 * cos((PI * i) / 16)))
  line(piping, arch, cocoa ? 0.004 : 0.0026)
  const front = []
  for (let i = -10; i <= 10; i++) front.push(shell(i * 0.075, 0.59 + 0.044 * sin(i * 0.075)))
  line(piping, front, 0.0032)
  const [bx, by, bz] = front[16]
  box(p, hardware, bx, by, bz + 0.002, 0.013, 0.009, 0.004)
  rod(p, hardware, [bx, by, bz], [bx - 0.009, by - 0.022, bz + 0.008], 0.0045, 0.003)
  strap(
    p,
    [
      [-0.065, height * 0.935, -0.041],
      [-0.047, height + 0.018, -0.052],
      [0.018, height + 0.029, -0.048],
      [0.054, height + 0.022, -0.05],
      [0.07, height * 0.926, -0.036]
    ],
    0.023,
    0x29292c,
    [0, 0, 1]
  )
  if (travel) {
    // Pink luggage tag and a blue charm hanging from the heavy black pack.
    const tag = group(p, 0.179, 0.214, 0.085, 0.91)
    tag.rotation.z = -0.23
    soft(tag, 0xdf779b, 0, 0, 0, 0.058, 0.111, 0.012)
    box(tag, 0xf2a4bb, 0, 0.012, 0.006, 0.047, 0.055, 0.002)
    disk(tag, hardware, 0, 0.04, 0.007, 0.004, 0.003)
    cord(tag, 0xa44e69, [
      [0, 0.042, 0],
      [0.004, 0.083, -0.012],
      [-0.012, 0.101, -0.035],
      [-0.02, 0.093, -0.064]
    ])
    cord(
      p,
      chrome,
      [
        [-0.054, 0.34, 0.046],
        [-0.069, 0.292, 0.095],
        [-0.084, 0.212, 0.155],
        [-0.082, 0.15, 0.162]
      ],
      0.002
    )
    soft(p, 0x637998, -0.083, 0.127, 0.166, 0.043, 0.056, 0.019, clothGeo)
    box(p, 0xbab8b3, 0, 0.113, 0.165, 0.031, 0.006, 0.002)
  }
}

function laptopCase(g, x, z, yaw, hanging) {
  const p = group(g, x, 0, z, yaw)
  const tint = new THREE.Color(0x2a2e36)
  // Separate top, gusset and shoulder strap. Creases gather at the corners.
  function top(u, v) {
    const s = 2 * u - 1,
      t = 2 * v - 1
    const corner = Math.max(0, Math.abs(s) + Math.abs(t) - 1.77)
    const xx = s * (0.207 - 0.26 * corner ** 2)
    const zz = t * (0.15 - 0.26 * corner ** 2)
    const edge = 0.019 * (s ** 10 + t ** 10 - 0.71 * (s * t) ** 10)
    const fold = 0.003 * sin(11 * s - 15 * t) * s ** 4 + 0.002 * sin(12 * t + 5 * s)
    const h = 0.064 + 0.006 * s - 0.007 * t - edge + fold + 0.004 * sin(4 * s - 2 * t)
    return [xx, h, zz]
  }
  fabricGrid(p, woven(), 22, 18, (u, v) => [top(u, v), tint, 2 * u, 1.5 * v])
  const border = (t) => {
    t *= 4
    if (t < 1) return top(t, 0)
    if (t < 2) return top(1, t - 1)
    if (t < 3) return top(3 - t, 1)
    return top(0, 4 - t)
  }
  const side = (u, v) => {
    const [x, y, z] = border(u)
    return [x * (1 + 0.024 * sin(v * PI)), y * v, z * (1 + 0.028 * sin(v * PI))]
  }
  fabricGrid(p, woven(), 88, 6, (u, v) => [side(u, v), tint, u * 6, v * 0.24])
  const zipper = Array.from({ length: 89 }, (_, i) => side(i / 88, 0.56))
  cord(p, 0x16191e, zipper, 0.0032, 100, 5)
  box(p, chrome, 0.212, 0.029, 0.029, 0.012, 0.007, 0.018, 0.14)
  rod(p, bezel, [0.213, 0.029, 0.029], [0.237, 0.017, 0.049], 0.009, 0.004)
  const pocket = (u, v) => {
    const a = top(0.028 + 0.944 * u, 0.458 + 0.5 * v)
    a[1] += 0.001 + 0.008 * Math.sin(v * PI) * Math.sin(u * PI)
    return a
  }
  fabricGrid(p, woven(), 22, 10, (u, v) => [pocket(u, v), new THREE.Color(0x31363e), u * 2, v])
  cord(
    p,
    0x181a1e,
    Array.from({ length: 23 }, (_, i) => pocket(i / 22, 0)),
    0.003,
    30
  )
  for (const side of [-1, 1]) box(p, bezel, side * 0.121, 0.032, 0.151, 0.056, 0.028, 0.013)
  if (hanging) {
    // The strap crosses the lip of the table and hangs in the aisle.
    strap(
      p,
      [
        [-0.131, 0.038, 0.134],
        [-0.103, 0.028, 0.198],
        [-0.086, -0.073, 0.233],
        [-0.039, -0.146, 0.268],
        [0.072, -0.193, 0.273],
        [0.141, -0.119, 0.221],
        [0.15, -0.012, 0.189],
        [0.119, 0.028, 0.153]
      ],
      0.057,
      0x252b32,
      [1, 0, 0],
      36
    )
  } else {
    strap(
      p,
      [
        [-0.132, 0.035, 0.15],
        [-0.088, 0.018, 0.216],
        [0.034, 0.022, 0.202],
        [0.12, 0.032, 0.153]
      ],
      0.025,
      0x1c2026
    )
  }
}

function mobile(g, x, z, yaw) {
  const p = group(g, x, 0, z, yaw)
  soft(p, aluminum, 0, 0.005, 0, 0.075, 0.009, 0.148, keyboardGeo)
  soft(p, bezel, 0, 0.009, 0, 0.074, 0.002, 0.145, keyboardGeo)
  face(p, screen('sleep'), 0, 0.0102, 0, 0.07, 0.14, true)
}

function riser(g, x, z, color) {
  box(g, color, x, 0.076, z, 0.578, 0.017, 0.208)
  for (const s of [-1, 1]) box(g, color, x + s * 0.269, 0.035, z, 0.017, 0.07, 0.197)
}

function aisleEntrance(g, rand) {
  monitor(g, { x: -0.154, z: 0.173, width: 0.52, yaw: 0.044 })
  keyboard(g, { x: -0.17, z: 0.504, yaw: 0.047 })
  mouse(g, 0.184, 0.483, false, true, 0.054, 0x263242)
  mobile(g, -0.472, 0.482, -0.32)
  drink(g, -0.528, 0.196, 0x43494d)
  cablePile(g, -0.12, 0.216, 0.19, rand, 2)
}

function developerDesk(g) {
  monitor(g, { x: -0.035, z: 0.156, yaw: -0.062, stand: 1, width: 0.535 })
  laptop(g, -0.451, 0.292, 0.369, 'sleep', true)
  keyboard(g, { id: 'mist', x: -0.113, z: 0.515, yaw: -0.046 })
  // Rounded gel mouse rest and a lanyard between the keyboard and stand.
  soft(g, 0x272831, 0.202, 0.005, 0.44, 0.199, 0.011, 0.218, clothGeo)
  add(g, sphereGeo, 0x2f3034, 0.218, 0.011, 0.531, 0.087, 0.02, 0.043)
  mouse(group(g, 0, 0.011, 0), 0.19, 0.419)
  strap(
    g,
    [
      [-0.286, 0.007, 0.257],
      [-0.207, 0.009, 0.28],
      [-0.158, 0.01, 0.334],
      [-0.141, 0.006, 0.293],
      [-0.216, 0.008, 0.305],
      [-0.239, 0.01, 0.36],
      [-0.173, 0.012, 0.322]
    ],
    0.011,
    0xbb2a39
  )
  box(g, chrome, -0.287, 0.009, 0.258, 0.022, 0.008, 0.016, 0.16)
  const fan = group(g, 0.463, 0, 0.155, -0.32)
  miniFan(fan, 0, 0, -0.1, 0x33353a)
  cylinder(fan, 0xddd7c7, 0, 0.015, 0, 0.082, 0.028, 0.76, 24)
  for (const s of [-1, 1]) {
    soft(fan, 0xddd7c7, s * 0.096, 0.082, 0, 0.013, 0.136, 0.053)
    cylinder(fan, plastic, s * 0.106, 0.126, 0, 0.017, 0.006, 1, 12).rotation.z = PI / 2
  }
  const stand = group(g, 0.55, 0, 0.335, -0.421)
  soft(stand, 0x9eafb8, 0, 0.108, 0, 0.15, 0.203, 0.009, displayGeo).rotation.x = -0.21
  for (const s of [-1, 1]) {
    rod(stand, plastic, [s * 0.045, 0.134, 0.004], [s * 0.045, 0.004, 0.071], 0.004)
    rod(stand, plastic, [s * 0.045, 0.008, 0.071], [s * 0.045, 0.008, -0.052], 0.004)
  }
  box(stand, plastic, 0, 0.004, 0.067, 0.112, 0.008, 0.027)
  cablePile(g, 0.244, 0.154, 0.39, randomStream(98), 2)
  box(g, 0xe8ddc8, 0.434, 0.003, 0.473, 0.301, 0.006, 0.093, -0.05)
  box(g, 0xf3e8d4, 0.434, 0.006, 0.473, 0.292, 0.004, 0.09, -0.05)
  const tin = group(g, 0.16, 0, 0.279, 0.154)
  box(tin, 0xdcc987, 0, 0.02, 0, 0.094, 0.039, 0.073)
  const print = graphic('tea-label', 256, 190, (c, w, h) => {
    gradient(c, w, h, ['#d4c36f', '#c8aa57', '#d8c574'])
    label(c, '#705225', '乌 龙 茶', 48, 94, 38)
    label(c, '#6a482c', 'O O L O N G', 71, 129, 16)
    c.strokeStyle = '#f2dd90'
    c.lineWidth = 3
    c.strokeRect(11, 11, w - 22, h - 22)
  })
  face(tin, print, 0, 0.04, 0, 0.094, 0.073, true)
}

function deskWithBag(g, rand, aisle = false) {
  if (!aisle && rand() < 0.39) {
    laptopCase(g, -0.152, 0.245, 0.091, false)
    notebook(g, 0.433, 0.439, 0.13, rand, 2)
    mug(g, 0.204, 0.251, 0x9eafb6, 1.22)
    charging(g, -0.51, 0.386, 0.14)
    return
  }
  const shift = aisle ? 0 : rand() * 0.19 - 0.12
  const bag = aisle ? 0x887069 : pick(rand, [0x4f4e56, 0x323138, 0x70635c])
  pack(
    g,
    0.105 + shift,
    aisle ? 0.178 : 0.19,
    bag,
    aisle ? -0.067 : -0.16 + rand() * 0.23,
    aisle ? 'cocoa' : 'day'
  )
  const pad = graphic('mousemat', 384, 256, (c, w, h) => {
    gradient(c, w, h, ['#191e29', '#233343', '#1c202c'])
    for (let i = 0; i < 28; i++) {
      c.strokeStyle = 'rgba(99,179,191,.28)'
      c.beginPath()
      c.ellipse(200, 118, 85 - i * 2, 40 + i, 1.5 + i * 0.15, 0, PI * 2)
      c.stroke()
    }
    c.setLineDash([2, 3])
    c.strokeStyle = '#9fa6ad'
    c.strokeRect(4, 4, 376, 248)
  })
  const mat = group(g, -0.099 + shift, 0, 0.503, -0.051 + shift)
  box(mat, 0x252931, 0, 0.0015, 0, 0.29, 0.003, 0.207)
  face(mat, pad, 0, 0.0032, 0, 0.289, 0.206, true)
  if (aisle) {
    const packets = group(g, 0.484, 0, 0.177, -0.173)
    cylinder(packets, 0x343236, 0, 0.014, 0, 0.113, 0.027, 1.04, 24)
    drink(group(packets, 0, 0.026, 0), -0.058, 0, 0xbe363a)
    snack(group(packets, 0, 0.026, 0), 0.045, 0.031, -0.156)
    box(packets, 0xba9a76, 0.052, 0.114, -0.026, 0.092, 0.176, 0.034, 0.19)
    cylinder(g, 0xeae6df, 0.534, 0.088, 0.382, 0.034, 0.176, 0.97, 20)
    cylinder(g, aluminum, 0.534, 0.173, 0.382, 0.033, 0.009, 1, 20)
    cylinder(g, 0xf2eee6, 0.534, 0.195, 0.382, 0.036, 0.033, 0.94, 20)
    const cup = group(g, 0.407, 0, 0.385, 0.124)
    cylinder(cup, 0xe0dbca, 0, 0.057, 0, 0.034, 0.114, 1.28, 24)
    cylinder(cup, 0xb6603c, 0, 0.069, 0, 0.038, 0.05, 1.14, 24)
    cylinder(cup, 0x48413b, 0, 0.117, 0, 0.046, 0.01, 1, 24)
    cylinder(cup, 0x56504b, 0, 0.124, 0, 0.043, 0.009, 0.96, 24)
    const paper = group(g, -0.466, 0, 0.319, 0.127)
    for (let i = 0; i < 4; i++)
      box(paper, i % 2 ? 0xf4f0e7 : 0xe7e4dc, 0, 0.003 + i * 0.005, 0, 0.151, 0.005, 0.213, 0.025 * i)
    box(paper, 0xd6cebd, 0, 0.021, -0.084, 0.149, 0.001, 0.006, 0.037)
  } else {
    pens(g, 0.452, 0.197, rand)
    if (rand() < 0.54) drink(g, 0.46 + rand() * 0.08, 0.364 + rand() * 0.153, 0xe7e5de)
    else mobile(g, 0.474, 0.469, 0.09)
    mug(g, 0.286 + rand() * 0.051, 0.494 + rand() * 0.075, 0xae6944, 2.54)
    if (rand() < 0.6) documents(g, -0.47, 0.242, rand)
    else notebook(g, -0.483, 0.256, 0.18, rand)
  }
}

function breakDesk(g, rand) {
  laptop(g, -0.14, 0.426, -0.045, 'notes', false, true)
  notebook(g, -0.511, 0.354, 0.09, rand, 1)
  drink(g, 0.217 + rand() * 0.16, 0.2 + rand() * 0.171, 'water')
  mobile(g, 0.398, 0.493, -0.29)
  cord(
    g,
    wire,
    [
      [0.024, 0.014, 0.423],
      [0.083, 0.005, 0.46],
      [0.203, 0.004, 0.332],
      [0.248, 0.002, 0.386],
      [0.12, 0.005, 0.347],
      [0.13, 0.01, 0.129],
      [0.321, 0.01, 0.071]
    ],
    0.0018,
    25
  )
}

function occupiedDesk(g, rand, profile, variant = 0) {
  const display = () => (variant || rand() < 0.59 ? 'sleep' : pick(rand, ['notes', 'sheet', 'editor']))
  const style = pick(rand, [0, 0, 1, 1, 2])
  const palette =
    g.userData.seat === '3:1:0'
      ? [0xe6e6e2, 0xcdc2af, 0xdbada5, 0xd3dfa1, 0xa35842, 0xdad6ca]
      : [0xbad5da, 0xe4ddd2, 0xd39d9b, 0xe4d097, 0x46545a, 0x86a2b4]
  let keyboardColor = pick(rand, ['charcoal', 'charcoal', 'charcoal', 'mist', 'sage', 'lilac'])
  if (g.userData.seat === '2:-1:1') keyboardColor = 'charcoal'
  if (g.userData.seat === '3:1:2') keyboardColor = 'mist'
  const hasCompanion = profile === 'laptop'
  const secondary = profile === 'dual'
  const shelf = !secondary && (rand() < 0.23 || variant === 1)
  const deskKind = display()
  if (shelf)
    riser(
      g,
      hasCompanion ? 0.046 : -0.041,
      0.151,
      variant === 1 ? 0xe7b9ac : pick(rand, [0x353436, 0xeee0cd, 0xe8e7df])
    )
  const width = pick(rand, [0.516, 0.541, 0.58, 0.606])
  const primaryX = secondary ? -0.193 : hasCompanion ? -0.012 : -0.112 + rand() * 0.077
  monitor(g, {
    x: primaryX,
    z: 0.144 + rand() * 0.044,
    y: shelf ? 0.0845 : 0,
    yaw: rand() * 0.123 - 0.052,
    width,
    rise: 0.28 + rand() * 0.078,
    kind: deskKind,
    stand: style,
    camera: rand() < 0.17,
    bar: rand() < 0.12
  })
  if (secondary) {
    const x = primaryX + width / 2 + 0.265
    monitor(g, {
      x,
      z: 0.241,
      yaw: -0.321,
      width: 0.505,
      rise: 0.277 + rand() * 0.056,
      kind: deskKind === 'sleep' ? 'sleep' : display(),
      stand: pick(rand, [0, 1])
    })
  }
  if (hasCompanion)
    laptop(g, -0.461, 0.265, 0.348, variant === 1 ? 'sleep' : display(), rand() < 0.62, rand() < 0.39)
  if (profile === 'lap-front') laptop(g, -0.118, 0.489, -0.06, display(), false, rand() < 0.36)
  else
    keyboard(g, {
      x: -0.11 + (rand() - 0.5) * 0.076,
      z: 0.495 + rand() * 0.046,
      yaw: rand() * 0.174 - 0.087,
      id: variant === 1 ? 'sage' : keyboardColor
    })
  mouse(
    g,
    0.198 + rand() * 0.031,
    0.477 + rand() * 0.051,
    keyboardColor !== 'charcoal',
    rand() < 0.64,
    rand() * 0.28 - 0.14
  )

  // Reserve the back corners for larger items and the right-hand strip for
  // papers and drinks so randomised props stay clear of the keyboard and LCD.
  if (!secondary) {
    const feature = rand()
    if (feature < 0.27) miniFan(g, 0.486, 0.203, -0.45)
    else if (feature < 0.52) {
      pens(g, 0.378, 0.181, rand)
      tissues(g, 0.536, 0.188, pick(rand, palette), -0.085)
    } else if (feature < 0.68) pack(g, 0.458, 0.212, pick(rand, [0x272831, 0x4d4c50, 0x4e4442]), -0.1)
    else snack(g, 0.415 + rand() * 0.15, 0.131 + rand() * 0.107, -0.64 + rand() * 0.7, rand() < 0.42)
  }
  if (!hasCompanion) {
    const x = -0.615 + rand() * 0.144
    const z = 0.204 + rand() * 0.149
    const t = rand()
    if (t < 0.32) drink(g, x, z, pick(rand, ['coffee', 'water', 0xa58b6a, 0x3f4045]))
    else if (t < 0.68) mug(g, x, z, pick(rand, palette), 2.22 + rand() * 1.47)
    else if (t < 0.83) pens(g, x, z, rand)
    if (rand() < 0.47) mobile(g, -0.405 - rand() * 0.136, 0.469 + rand() * 0.083, rand() * 0.89 - 0.41)
  }
  const paperwork = rand()
  if (paperwork < 0.25) documents(g, 0.492, 0.492, rand)
  else if (paperwork < 0.56) notebook(g, 0.502, 0.503, rand() * 0.27 - 0.14, rand, rand() < 0.5 ? 1 : 3)
  else if (paperwork < 0.86) {
    if (rand() < 0.4) tissues(g, 0.46, 0.439, pick(rand, palette), 0.176)
    else mug(g, 0.402 + rand() * 0.116, 0.391 + rand() * 0.13, pick(rand, palette), rand() * 1.8)
    if (rand() < 0.51) snack(g, 0.601, 0.447 + rand() * 0.109, -0.68 + rand() * 0.67, rand() < 0.5)
  }
  if (rand() < 0.59 && !secondary) {
    box(
      g,
      pick(rand, [0xf0d681, 0xa9ccda, 0xf1b795]),
      0.34,
      0.004,
      0.342,
      0.069,
      0.008,
      0.069,
      rand() * 0.38
    )
    box(g, 0xb8a581, 0.343, 0.0085, 0.332, 0.039, 0.001, 0.002, 0.083)
  }
  if (variant === 2 || rand() < 0.6)
    cablePile(g, -0.166 + rand() * 0.241, 0.17 + rand() * 0.081, 0.11, rand, 2)
  if (!hasCompanion && (variant === 2 || rand() < 0.53))
    scraps(g, -0.354 + rand() * 0.08, 0.311 + rand() * 0.039, rand)
  if (rand() < 0.47)
    cord(
      g,
      0xdedbd1,
      [
        [0.514, 0.01, 0.077],
        [0.251, 0.012, 0.038],
        [0.18, 0.004, 0.154],
        [0.243, 0.004, 0.225],
        [0.324, 0.003, 0.178],
        [0.226, 0.004, 0.144],
        [0.168, 0.004, 0.216],
        [0.18, 0.003, 0.337]
      ],
      0.002,
      22
    )
}

function cablePile(g, x, z, yaw, rand, count = 3) {
  const p = group(g, x, 0, z, yaw)
  for (let i = 0; i < count; i++) {
    const line = []
    const scale = 0.074 + rand() * 0.063
    const t = rand() * PI * 2
    for (let j = 0; j <= 21; j++) {
      const a = t + j * 0.57
      line.push([
        cos(a) * scale + 0.041 * sin(j * 0.39 + i),
        0.003 + 0.002 * i + 0.001 * sin(a * 3),
        sin(a) * 0.078 + 0.046 * cos(j * 0.31 + i)
      ])
    }
    cord(p, i === 2 && count > 3 ? 0x3c4855 : wire, line, 0.002, 36)
    const [dx, y, dz] = line.at(-1)
    const [u, , v] = line.at(-2)
    const plug = group(p, dx, y + 0.003, dz, Math.atan2(v - dz, dx - u))
    const jacket = i === 0 && count > 2 ? 0x923939 : plastic
    box(plug, jacket, 0.009, 0, 0, 0.023, 0.01, 0.014)
    box(plug, chrome, 0.026, 0, 0, 0.011, 0.005, 0.011)
    box(plug, 0x1e2022, 0.0315, 0, 0, 0.0004, 0.003, 0.009)
    for (let k = 0; k < 3; k++) box(plug, jacket, -0.003 - k * 0.0028, 0, 0, 0.0015, 0.007, 0.008)
  }
}

// Small overlapping papers, stationery and chargers fill the gaps around
// electronics. Their rotations are independent of the alignment of the bays.

function scraps(g, x, z, rand) {
  const p = group(g, x, 0, z, (rand() - 0.5) * 0.61)
  const colors = [0xf3eddf, 0xf6d69d, 0xe7e5e0, 0xcae0e3, 0xf0e7df]
  for (let i = 0; i < 4; i++) {
    const page = group(
      p,
      (rand() - 0.5) * 0.047,
      0.002 + i * 0.0025,
      (rand() - 0.5) * 0.059,
      rand() * 0.5 - 0.25
    )
    const w = 0.068 + rand() * 0.066
    box(page, pick(rand, colors), 0, 0, 0, w, 0.0024, 0.086)
    if (i === 3) {
      box(page, 0x5b738e, -0.008, 0.0016, -0.025, w * 0.62, 0.0007, 0.006)
      for (let j = 0; j < 5; j++)
        box(page, 0x9c9285, -0.004, 0.0016, -0.009 + j * 0.008, w * (0.58 + rand() * 0.31), 0.0007, 0.002)
    }
  }
  if (rand() < 0.5) rod(p, 0x3c485d, [-0.054, 0.015, 0.036], [0.046, 0.015, -0.051], 0.004)
}

function snack(g, x, z, yaw, blue = false) {
  const p = group(g, x, 0, z, yaw)
  const print = graphic(blue ? 'mintPacket' : 'fruitPacket', 160, 226, (c, w, h) => {
    gradient(c, w, h, blue ? ['#224691', '#51b2bf', '#3364b1'] : ['#b94730', '#e3984e', '#e4b75b'])
    rect(c, '#ffffff9c', 0, 11, w, 3)
    rect(c, '#ffffff9c', 0, 208, w, 3)
    label(c, '#fff9dd', blue ? '清  凉' : '鲜 果', 23, 75, 37)
    label(c, '#fff9dd', blue ? 'SUGAR FREE' : 'NATURAL', 24, 100, 15)
    for (let i = 0; i < 3; i++) {
      c.fillStyle = blue ? '#baceb3' : '#efdfaa'
      c.beginPath()
      c.ellipse(54 + i * 29, 149 + sin(i * 4) * 12, 15, 23, i, 0, PI * 2)
      c.fill()
    }
  })
  const film = cached('film-' + blue, () => {
    const material = print.clone()
    material.side = THREE.DoubleSide
    material.vertexColors = true
    material.roughness = 0.48
    return material
  })
  const seam = blue ? 0x3e74a4 : 0xc47444
  for (const sign of [-1, 1]) {
    fabricGrid(p, film, 10, 10, (u, v) => {
      const edge = Math.sin(u * PI)
      const puff = Math.sqrt(edge * Math.max(0, sin(v * PI)))
      const fold = 0.002 * sin(14 * u - 17 * v) + 0.001 * cos(36 * u + 7 * v)
      const z = sign * ((0.021 + fold) * puff + 0.009 * edge * (1 - v) ** 8)
      const tint = new THREE.Color(0xffffff).multiplyScalar(0.83 + 0.15 * edge + 0.04 * sin(u * 29 + v * 7))
      return [[(u - 0.5) * (0.098 - 0.011 * puff), 0.139 * v, z], tint, u, v]
    })
  }
  for (let i = 0; i < 4; i++) box(p, seam, 0, 0.135 + i * 0.002, 0, 0.099, 0.0014, 0.003)
}

function charging(g, x, z, yaw) {
  const p = group(g, x, 0, z, yaw)
  soft(p, 0xe9e6e0, 0, 0.014, 0, 0.081, 0.028, 0.042)
  cord(
    p,
    0xd7d4cd,
    [
      [-0.035, 0.013, 0],
      [-0.082, 0.005, -0.013],
      [-0.076, 0.003, -0.061],
      [0.04, 0.003, -0.074],
      [0.123, 0.003, 0.009],
      [0.031, 0.002, 0.075],
      [-0.021, 0.003, 0.051],
      [0.061, 0.005, 0.06],
      [0.121, 0.004, -0.041]
    ],
    0.0021,
    30
  )
  box(p, 0xe3e1d7, 0.117, 0.005, -0.046, 0.011, 0.007, 0.023, 0.13)
}

function cardboard(g) {
  const p = group(g, 0.977, -topY, 0.356, 0.062)
  const kraft = finish(0xb38f65, 0.9)
  const tape = finish(0xb19064, 0.34)
  box(p, kraft, 0, 0.221, 0, 0.402, 0.44, 0.495)
  for (const s of [-1, 1]) {
    box(p, 0xc09d73, s * 0.101, 0.443, 0, 0.199, 0.005, 0.493)
    box(p, tape, 0, 0.354, s * 0.248, 0.051, 0.174, 0.002)
    box(p, 0x77513b, 0, 0.43, s * 0.2492, 0.001, 0.023, 0.001)
  }
  box(p, tape, 0, 0.446, 0, 0.051, 0.001, 0.498)
  box(p, 0x956e4b, 0, 0.4466, 0, 0.002, 0.0005, 0.493)
  const labelMap = graphic('shippingSlip', 320, 238, (c, w, h) => {
    const rand = randomStream(40)
    rect(c, '#eae5d9', 0, 0, w, h)
    rect(c, '#353438', 12, 10, 87, 31)
    label(c, '#e7e5df', '快 递', 29, 34, 23)
    label(c, '#353438', 'OFFICE  /  21', 125, 33, 22)
    for (let y = 0; y < 2; y++) {
      for (let i = 0; i < 5; i++) rect(c, '#76716a', 17, 55 + 53 * y + 7 * i, 115 + 88 * rand(), 3)
    }
    for (let x = 19; x < 297; x += 2 + Math.floor(rand() * 5))
      rect(c, '#262527', x, 158, 1 + rand() * 3, 45)
    label(c, '#39353a', '0 8   36   2 7   5 0   1 8   0 4    A', 41, 223, 13)
  })
  face(p, labelMap, -0.106, 0.447, 0.108, 0.125, 0.093, true).rotation.set(-PI / 2, 0.081, 0, 'YXZ')
  const mark = graphic('parcelStamp', 256, 116, (c, w, h) => {
    rect(c, '#b28f66', 0, 0, w, h)
    c.strokeStyle = '#874432'
    c.lineWidth = 4
    c.strokeRect(5, 5, w - 10, h - 10)
    label(c, '#874432', '↑↑   向上', 25, 63, 42)
    label(c, '#874432', 'THIS SIDE UP', 74, 91, 17)
  })
  face(p, mark, 0.202, 0.093, 0.102, 0.135, 0.063).rotation.y = PI / 2
  // A smaller carton tucked into the leg space under the following desk.
  const inner = group(g, 0.483, -topY, 0.237, -0.084)
  box(inner, kraft, 0, 0.15, 0, 0.337, 0.298, 0.347)
  box(inner, tape, 0, 0.15, 0.174, 0.045, 0.3, 0.002)
  box(inner, tape, 0, 0.301, 0, 0.045, 0.003, 0.35)
  face(inner, labelMap, 0.089, 0.216, 0.175, 0.109, 0.079)
}

// The side of the first bench facing the long window aisle, from the
// cabinets out towards the window. The second bay is conspicuously empty.
function aisleRight(g, index, rand) {
  if (index === 0) {
    riser(g, 0.082, 0.167, 0xe5b6a8)
    monitor(g, { x: 0.071, y: 0.0845, z: 0.145, yaw: -0.052, width: 0.552, rise: 0.272 })
    laptop(g, -0.415, 0.323, 0.33, 'sleep', true)
    keyboard(g, { id: 'sage', x: -0.067, z: 0.511, yaw: 0.012 })
    // A pastel mouse on the indigo print at the very end of the desk.
    const pad = graphic('night-sky', 384, 304, (c, w, h) => {
      gradient(c, w, h, ['#4a4865', '#373467', '#302546'])
      for (let i = 0; i < 44; i++) {
        c.strokeStyle = i % 3 ? '#ebbf8780' : '#efdbbb95'
        c.beginPath()
        c.ellipse(219, 171, 110 + 2 * i, 64 + i * 0.82, 0.48 + 0.01 * i, -0.32, 3.63)
        c.stroke()
      }
      for (let i = 0; i < 62; i++) rect(c, '#f1d289', 190 + 176 * sin(i), 150 + 141 * cos(i * 2.3), 3, 3)
      label(c, '#fccc96', '✧   10    ✧', 32, 54, 19)
    })
    box(g, 0x38344c, 0.273, 0.0018, 0.51, 0.249, 0.0036, 0.207, -0.058)
    face(g, pad, 0.273, 0.0038, 0.51, 0.248, 0.206).rotation.set(-PI / 2, -0.058, 0, 'YXZ')
    mouse(group(g, 0, 0.004, 0), 0.252, 0.521, true, false, 0.06, 0xe7bcb3)
    const note = group(g, 0.451, 0, 0.332, -0.11)
    box(note, 0xf1c376, 0, 0.006, 0, 0.081, 0.012, 0.077)
    box(note, 0xffdfa1, 0, 0.013, 0, 0.078, 0.002, 0.076, 0.029)
    add(g, sphereGeo, 0xeaa646, 0.219, 0.118, 0.183, 0.026, 0.026, 0.023)
    add(g, sphereGeo, 0xfacc69, 0.221, 0.147, 0.189, 0.021, 0.022, 0.02)
    box(g, 0xd76b3b, 0.22, 0.143, 0.209, 0.021, 0.008, 0.012)
    // Wrist lanyard dangling from the top drawer.
    strap(
      g,
      [
        [0.532, -0.141, 0.63],
        [0.545, -0.192, 0.653],
        [0.517, -0.292, 0.659],
        [0.512, -0.239, 0.653],
        [0.526, -0.145, 0.633]
      ],
      0.011,
      0xa92837
    )
    cablePile(g, -0.537, 0.176, 0.43, rand, 2)
    return
  }
  if (index === 1) {
    cardboard(g)
    return
  }
  if (index === 2) {
    monitor(g, { x: 0.008, z: 0.196, yaw: -0.142, width: 0.531, rise: 0.297, stand: 1 })
    laptop(g, -0.468, 0.285, 0.337, 'sleep', false, true)
    keyboard(g, { x: -0.172, z: 0.49, id: 'mist', yaw: 0.034 })
    mouse(g, 0.113, 0.526, false, true, -0.038, 0xe8537f, 0xc11d42)
    const thermos = group(g, 0.285, 0, 0.297)
    thermos.scale.set(0.93, 0.94, 0.93)
    drink(thermos, 0, 0, 0x1b1e24)
    laptopCase(g, 0.488, 0.498, -0.105, true)
    cablePile(g, 0.132, 0.186, -0.29, rand, 2)
    cord(
      g,
      wire,
      [
        [0.542, 0.008, 0.078],
        [0.507, 0.004, 0.125],
        [0.289, 0.011, 0.102],
        [0.118, 0.015, 0.15],
        [0.05, 0.032, 0.264],
        [0.132, 0.012, 0.308],
        [0.206, 0.014, 0.206],
        [0.149, 0.026, 0.11],
        [0.047, 0.007, 0.045],
        [-0.058, 0.028, 0.076],
        [-0.114, 0.143, 0.123]
      ],
      0.0025,
      36
    )
    box(g, 0x33353a, -0.152, 0.015, 0.599, 0.132, 0.011, 0.064, 0.07)
    return
  }
  if (index === 3) {
    monitor(g, { x: 0.065, z: 0.175, width: 0.532, stand: 1, yaw: -0.063 })
    laptop(g, -0.432, 0.253, 0.344, 'sleep', true)
    keyboard(g, { x: -0.148, z: 0.504, yaw: 0.061 })
    mouse(g, 0.114, 0.518, false, false, -0.12)
    scraps(g, 0.194, 0.507, rand)
    // Cables coil around the power brick, mug, riser and the laptop ports.
    cablePile(g, -0.063, 0.208, 0.3, rand, 3)
    cablePile(g, 0.351, 0.148, -0.27, rand, 2)
    const plug = group(g, 0.367, 0, 0.257, 0.138)
    soft(plug, 0x27292f, 0, 0.019, 0, 0.11, 0.038, 0.058)
    rectifierLead(plug)
    mug(g, 0.441, 0.438, 0xede2da, -0.22)
    const jar = group(g, 0.296, 0, 0.552)
    cylinder(jar, aluminum, 0, 0.07, 0, 0.041, 0.14, 1, 20)
    cylinder(jar, 0x323640, 0, 0.063, 0, 0.042, 0.106, 1, 20)
    cylinder(jar, plastic, 0, 0.14, 0, 0.043, 0.018, 1, 20)
    cylinder(jar, aluminum, 0, 0.149, 0, 0.036, 0.007, 1, 20)
    box(jar, 0xc4c6c5, 0, 0.07, 0.042, 0.012, 0.096, 0.002)
    const planner = group(g, 0.578, 0, 0.314, 0.08)
    box(planner, 0xe8e2d4, 0, 0.005, 0, 0.119, 0.01, 0.182)
    const list = graphic('todo-pad', 190, 288, (c, w, h) => {
      rect(c, '#efe9db', 0, 0, w, h)
      label(c, '#697f99', 'MON     /     周一', 21, 40, 17)
      for (let i = 0; i < 8; i++) {
        const y = 64 + i * 26
        rect(c, '#b8ced0', 17, y + 11, 158, 1)
        c.strokeStyle = '#90a4a8'
        c.strokeRect(16, y - 6, 9, 9)
        if (i < 4) {
          label(c, '#425b69', ['文档', '整理笔记', '部门例会', 'Review'][i], 37, y + 4, 14)
          if (i < 2) label(c, '#395066', '✓', 18, y + 4, 17)
        }
      }
    })
    face(planner, list, 0, 0.0103, 0, 0.118, 0.181, true)
    tissues(g, -0.546, 0.527, 0xf4a6a1, 0.061)
    // A book propped against the keyboard on its little folding stand.
    const book = group(g, -0.398, 0.109, 0.275, 0.333)
    book.rotation.x = 0.51
    box(book, 0x89807a, 0, -0.009, 0, 0.318, 0.011, 0.212)
    for (const s of [-1, 1]) {
      rod(book, aluminum, [s * 0.149, -0.01, 0.093], [s * 0.149, -0.062, 0.111], 0.011, 0.016)
      rod(book, aluminum, [s * 0.149, -0.062, 0.111], [s * 0.149, -0.072, 0.073], 0.012, 0.013)
      box(book, aluminum, s * 0.119, 0.003, 0.103, 0.024, 0.025, 0.008)
    }
    for (const q of [-1, 1]) {
      const spread = group(book, q * 0.075, 0, 0)
      spread.rotation.z = q * 0.065
      box(spread, 0xe8e4de, 0, 0.004, 0, 0.151, 0.014, 0.204)
      face(spread, pagePrint(q < 0), 0, 0.0114, 0, 0.148, 0.202, true)
    }
    return
  }

  // The far workstation has two bags leaning against the divider.
  monitor(g, { x: -0.324, z: 0.163, yaw: 0.026, width: 0.519, rise: 0.346, stand: 1 })
  box(g, 0x282a30, -0.254, 0.0015, 0.468, 0.528, 0.003, 0.308, -0.02)
  laptop(group(g, 0, 0.003, 0), -0.289, 0.423, 0.022, 'sleep', false, true)
  pack(g, 0.428, 0.206, 0x32343a, -0.113, 'travel')
  const coat = group(g, 0.136, 0, 0.169, 0.087)
  const nylon = cached('quilted-shell', () => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.7, vertexColors: true, side: THREE.DoubleSide })
    m.userData.nylon = true
    return m
  })
  const coal = new THREE.Color(0x20232b)
  fabricGrid(coat, nylon, 35, 42, (u, t) => {
    const a = 2 * PI * u,
      s = sin(a),
      c = cos(a)
    const gather =
      (0.105 + 0.013 * sin(7 * a + 4 * t) + 0.007 * sin(31 * t + 6 * c)) *
      Math.min(1, Math.sqrt(Math.max(0.001, (1 - t) * 5)))
    const ridge = Math.abs(sin(PI * (5 * t + 0.26 * s - 0.08 * cos(4 * a)))) ** 0.4
    const radius = gather * (0.761 + 0.239 * ridge)
    return [
      [radius * s - 0.041 * t, 0.36 * t + 0.023 * s * t, radius * c + 0.013 * t],
      coal.clone().multiplyScalar(0.53 + 0.62 * ridge),
      u,
      t
    ]
  })
  cord(
    coat,
    0x15171b,
    [
      [0.079, 0.37, 0.106],
      [0.034, 0.324, 0.137],
      [0.059, 0.263, 0.141],
      [0.052, 0.196, 0.132],
      [0.032, 0.14, 0.113]
    ],
    0.004,
    15
  )
  mug(g, 0.183, 0.475, 0xe7d389, 0.54)
  mug(g, 0.049, 0.531, 0xc1c9cb, 2.847)
  snack(g, 0.044, 0.305, 0.328)
  drink(g, -0.541, 0.427, 'water')
  miniFan(g, -0.598, 0.186, 0.47)
  scraps(g, 0.37, 0.513, rand)
  charging(g, 0.533, 0.469, 0.042)
  const coaster = group(g, 0.167, 0, 0.579)
  cylinder(coaster, aluminum, 0, 0.004, 0, 0.042, 0.008)
  cylinder(coaster, 0xe7dfce, 0, 0.008, 0, 0.036, 0.002)
}

function rectifierLead(g) {
  cord(
    g,
    wire,
    [
      [0.054, 0.016, 0],
      [0.074, 0.016, 0.005],
      [0.112, 0.003, -0.024],
      [0.111, 0.005, -0.115],
      [0.06, 0.011, -0.138],
      [0.005, 0.012, -0.083],
      [0.144, 0.01, -0.094],
      [0.178, 0.013, -0.158],
      [0.14, 0.008, -0.181]
    ],
    0.0027,
    26
  )
  cord(
    g,
    wire,
    [
      [-0.052, 0.013, 0],
      [-0.147, 0.014, 0.038],
      [-0.237, 0.012, -0.014],
      [-0.287, 0.026, -0.026],
      [-0.414, 0.015, 0.036],
      [-0.565, 0.005, 0.054],
      [-0.632, 0.055, 0.001]
    ],
    0.0022,
    22
  )
}

function entryRow(g, i, rand) {
  if (i === 0) {
    breakDesk(g, rand)
    charging(g, 0.078, 0.206, 0.54)
    scraps(g, 0.02, 0.235, rand)
    snack(g, 0.515, 0.217, -0.28)
    return
  }
  if (i === 1) {
    monitor(g, { x: -0.111, z: 0.147, yaw: -0.04, stand: 1, rise: 0.323 })
    monitor(g, { x: -0.546, z: 0.304, yaw: 1.09, width: 0.466, rise: 0.31 })
    keyboard(g, { x: -0.098, z: 0.507, yaw: 0.048 })
    mouse(g, 0.196, 0.537, false, true, 0.12)
    cablePile(g, -0.301, 0.25, 0.04, rand, 2)
    miniFan(g, 0.268, 0.17, -0.37)
    mug(g, 0.367, 0.427, 0xd4d9b4, 0.33)
    notebook(g, 0.535, 0.48, 0.14, rand)
    tissues(g, -0.489, 0.517, 0x5585b4, -0.316)
    charging(g, 0.512, 0.204, -0.19)
    return
  }
  if (i === 2) {
    monitor(g, { x: 0.054, z: 0.164, yaw: -0.13, width: 0.478, rise: 0.287, stand: 2 })
    laptop(g, -0.184, 0.491, 0.046, 'sleep', false, true)
    mouse(g, 0.12, 0.523, true, false, 0.036)
    tissues(g, -0.483, 0.352, 0xf0c0b0, -0.12)
    documents(g, -0.584, 0.186, rand)
    snack(g, -0.379, 0.158, 0.24)
    cablePile(g, 0.26, 0.212, -0.42, rand, 2)
    pens(g, 0.483, 0.18, rand)
    scraps(g, 0.311, 0.478, rand)
    mobile(g, 0.534, 0.358, -0.37)
    box(g, 0xeaa467, 0.562, 0.006, 0.54, 0.155, 0.012, 0.073, 0.073)
    return
  }
  if (i === 3) {
    monitor(g, { x: -0.111, z: 0.192, yaw: 0.061, width: 0.57, stand: 1 })
    keyboard(g, { x: -0.174, z: 0.448, yaw: -0.044 })
    mouse(g, 0.163, 0.473, false, true)
    cablePile(g, -0.347, 0.189, 0.28, rand, 2)
    mug(g, -0.465, 0.374, 0xf0ddc0, 1.37)
    drink(g, -0.572, 0.286, 0xa8785b)
    documents(g, 0.44, 0.467, rand)
    tissues(g, 0.466, 0.273, 0xb3c6a6, 0.024)
    scraps(g, -0.48, 0.521, rand)
    snack(g, 0.353, 0.139, -0.051)
    return
  }
  laptop(g, -0.111, 0.357, 0.146, 'sleep', true)
  drink(g, -0.384, 0.226, 0xd7ceb2)
  pens(g, -0.563, 0.252, rand)
  charging(g, -0.47, 0.49, 0.33)
  laptopCase(g, 0.379, 0.246, -0.127, false)
  scraps(g, 0.22, 0.448, rand)
}

function clockDesk(g, rand) {
  monitor(g, { x: 0.111, z: 0.176, kind: 'clock', width: 0.595, rise: 0.33, stand: 1, yaw: -0.056 })
  laptop(g, -0.362, 0.297, 0.35, 'notes', false, true)
  const mat = group(g, 0.035, 0, 0.479, -0.021)
  soft(mat, 0x262a30, 0, 0.002, 0, 0.632, 0.004, 0.314, keyboardGeo)
  keyboard(group(g, 0, 0.004, 0), { id: 'charcoal', x: -0.041, z: 0.467, yaw: -0.014 })
  soft(g, 0x202328, -0.045, 0.015, 0.584, 0.36, 0.023, 0.069, clothGeo).rotation.y = -0.019
  mouse(group(g, 0, 0.004, 0), 0.258, 0.507, false, false, 0.126)
  box(g, 0xe0c58f, -0.559, 0.002, 0.544, 0.102, 0.004, 0.1, 0.12)
  drink(group(g, 0, 0.004, 0), -0.556, 0.548, 0xbaa177)
  const tissue = group(g, 0.469, 0, 0.218, -0.193)
  box(tissue, 0x325897, 0, 0.035, 0, 0.162, 0.07, 0.098)
  const wrapper = graphic('blue-box', 328, 136, (c, w, h) => {
    gradient(c, w, h, ['#22468a', '#428fc5', '#1b488f'])
    for (let i = 0; i < 10; i++) {
      c.fillStyle = '#dddfe92e'
      c.beginPath()
      c.ellipse(264, 79, 52, 14, i * 0.65, 0, PI * 2)
      c.fill()
    }
    label(c, '#f7f1e8', '柔  纸  巾', 25, 73, 32)
    label(c, '#c1d6e6', 'PURE TISSUES', 28, 101, 14)
  })
  face(tissue, wrapper, 0, 0.035, 0.0494, 0.162, 0.069)
  tissueFold(tissue, 0.069)
  scraps(g, 0.473, 0.371, rand)
  box(g, 0xefd99f, 0.335, 0.004, 0.368, 0.089, 0.008, 0.075, 0.127)
  charging(g, -0.387, 0.53, 0.217)
  cablePile(g, 0.151, 0.214, 0.18, rand, 2)
  // Splitter and black charging bricks beside the laptop.
  const strip = group(g, -0.59, 0, 0.139, 0.213)
  box(strip, 0xe8e5df, 0, 0.014, 0, 0.159, 0.028, 0.055)
  for (const x of [-0.054, 0, 0.054]) {
    box(strip, plastic, x, 0.05, 0, 0.039, 0.046, 0.044)
    cord(
      strip,
      x ? wire : white,
      [
        [x, 0.068, 0],
        [x + 0.007, 0.124, 0.043],
        [x + 0.084, 0.029, 0.073],
        [x + 0.102, 0.005, 0.013],
        [x + 0.169, 0.005, -0.031]
      ],
      0.0022,
      14
    )
  }
  cord(
    g,
    0xf4f1ea,
    [
      [-0.621, 0.078, 0.137],
      [-0.647, 0.103, 0.23],
      [-0.61, 0.011, 0.333],
      [-0.628, 0.006, 0.421],
      [-0.548, 0.003, 0.439],
      [-0.43, 0.003, 0.455],
      [-0.409, 0.013, 0.52]
    ],
    0.0024,
    23
  )
}

function serviceDesk(g, rand) {
  const tower = group(g, 0.166, 0, 0.274, -0.082)
  box(tower, 0x252830, 0, 0.199, 0, 0.414, 0.398, 0.184)
  box(tower, plastic, 0, 0.195, 0.093, 0.392, 0.367, 0.005)
  box(tower, 0x4d4f55, 0, 0.196, 0.097, 0.33, 0.294, 0.002)
  box(tower, 0x21252d, 0, 0.196, 0.099, 0.323, 0.287, 0.002)
  box(tower, aluminum, 0.208, 0.198, 0, 0.004, 0.376, 0.18)
  for (let j = 0; j < 13; j++) box(tower, shadow, 0.211, 0.069 + j * 0.009, 0, 0.002, 0.004, 0.137)
  for (let j = 0; j < 3; j++) box(tower, 0x666970, 0.211, 0.246 + j * 0.03, 0, 0.002, 0.024, 0.143)
  cablePile(g, -0.302, 0.227, 0.47, rand, 5)
  cablePile(g, -0.091, 0.197, -0.25, rand, 3)
  cord(
    g,
    wire,
    [
      [-0.05, 0.221, 0.236],
      [-0.129, 0.077, 0.234],
      [-0.225, 0.013, 0.303],
      [-0.459, 0.004, 0.278],
      [-0.538, 0.004, 0.104],
      [-0.395, 0.004, 0.081],
      [-0.246, 0.004, 0.141],
      [-0.071, 0.005, 0.113]
    ],
    0.003,
    23
  )
  cord(
    g,
    wire,
    [
      [0.194, 0.016, 0.186],
      [0.249, 0.003, 0.468],
      [0.424, 0.003, 0.47],
      [0.567, 0.003, 0.148],
      [0.491, 0.003, 0.068],
      [0.294, 0.003, 0.103]
    ],
    0.003,
    22
  )
  box(g, 0xb92930, -0.459, 0.012, 0.38, 0.092, 0.024, 0.022, -0.37)
  rod(g, chrome, [-0.42, 0.012, 0.394], [-0.328, 0.012, 0.43], 0.003)
}

function furnish(panel, seed, index, count, side) {
  const rand = randomStream(seed * 23517 + index * 7141 + side * 34183)
  const base = group(panel, 0, 0, 0, side > 0 ? 0 : PI)
  const g = group(base, 0, topY, 0)
  g.userData.seat = [seed, side, index].join(':')
  const finalRow = side > 0 && seed === 1
  const firstRow = side > 0 && seed === 0
  const opposite = side < 0 && seed === 0
  const special = finalRow && index === count - 1
  const service = seed === 6 && side < 0
  pedestal(base, rand, special, index, (opposite && index === 1) || (finalRow && index === 1))
  const tower = rand() < 0.27
  if (!special)
    outlet(g, rand, (service && index === count - 1) || (tower && !special && !firstRow && !opposite))
  if (special)
    windowDesk(g, { group, add, box, soft, cylinder, rod, cord, face, graphic, finish, randomStream })
  else if (finalRow && index === count - 2) developerDesk(g)
  else if (finalRow && index === count - 3) deskWithBag(g, rand, true)
  else if (finalRow && index === 0) aisleEntrance(g, rand)
  else if (finalRow && index === 1) clockDesk(g, rand)
  else if (firstRow) entryRow(g, index, rand)
  else if (opposite) aisleRight(g, index, rand)
  else if (service && index === count - 1) serviceDesk(g, rand)
  else {
    const profile = pick(rand, [
      'single',
      'single',
      'single',
      'single',
      'dual',
      'dual',
      'laptop',
      'laptop',
      'lap-front',
      'notebook',
      'away'
    ])
    if (profile === 'away') deskWithBag(g, rand)
    else if (profile === 'notebook') breakDesk(g, rand)
    else {
      occupiedDesk(g, rand, profile)
      if (g.userData.seat === '3:1:1') {
        // The lanyard and clip left beside the development monitor.
        cord(
          g,
          0x173d57,
          [
            [0.143, 0.005, 0.146],
            [0.232, 0.012, 0.202],
            [0.335, 0.005, 0.235],
            [0.48, 0.003, 0.291],
            [0.59, 0.004, 0.224],
            [0.466, 0.009, 0.183],
            [0.379, 0.004, 0.272],
            [0.21, 0.004, 0.242],
            [0.143, 0.005, 0.146]
          ],
          0.0032,
          32,
          5
        )
        box(g, chrome, 0.132, 0.008, 0.139, 0.036, 0.008, 0.017, 0.18)
        box(g, 0x94abb6, 0.075, 0.005, 0.132, 0.086, 0.004, 0.055, -0.095)
      }
    }
  }
  if (firstRow) {
    if (index === 0 || index === 2)
      basket(base, rand, index === 0 ? 0x4c987e : 0x75bba7, true, true, 0.461, 0.844)
  } else if (special) basket(base, rand, 0xc6152a, false, true, 0.604, 0.945)
  else if (finalRow && index === count - 3) basket(base, rand, 0x9bd4df, false, false, -0.587, 0.921)
  else if (rand() < 0.28)
    basket(
      base,
      rand,
      pick(rand, [0x75bba7, 0x83c0cc, 0x73b894, 0x845569]),
      rand() < 0.69,
      rand() < 0.58,
      0.418 + rand() * 0.145,
      0.797 + rand() * 0.089
    )
}

export function desks(parent, seed, cols = 5) {
  const row = group(parent, 0, 0, 0)
  row.name = 'Workstations ' + seed
  for (let i = 0; i < cols; i++) {
    const panel = worktop(row, i, cols)
    furnish(panel, seed, i, cols, 1)
    furnish(panel, seed, i, cols, -1)
  }
  return row
}
