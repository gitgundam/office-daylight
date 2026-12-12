import * as T from 'three'
import {
  box,
  round,
  plane,
  group,
  paint,
  light,
  text,
  print,
  rod,
  cyl,
  wood,
  ash,
  chrome,
  white,
  trim,
  pi,
  half,
  block,
  strip,
  rand
} from './model.js'

const wall = paint(0xeeedeb, 0.93),
  steel = paint(0x242728, 0.27, 0.62),
  bronze = paint(0x433737, 0.38, 0.63)
export const clear = new T.MeshStandardMaterial({
  color: 0xa9d2dd,
  roughness: 0.1,
  metalness: 0.38,
  side: T.DoubleSide,
  transparent: true,
  opacity: 0.19,
  depthWrite: false
})
clear.userData.glass = true
clear.userData.interiorGlass = true
const frost = new T.MeshStandardMaterial({
  color: 0xc1d4d7,
  roughness: 0.51,
  side: T.DoubleSide,
  transparent: true,
  opacity: 0.82,
  depthWrite: false
})
function partition(p, x, z, w, d) {
  box(p, wall, x, 1.8, z, w, 3.6, d)
  box(p, trim, x, 0.037, z, w + 0.021, 0.074, d + 0.021)
  block(x, z, w, d)
}
function honors(p) {
  const g = group(p, 0.006, 0, 0.58, half)
  const title = print(
    768,
    896,
    (c, w, h) => {
      text(c, '25项', 680, 142, 156, '#1b2025', 530, 'right')
      text(c, '软 著 认 证', 680, 282, 83, '#23282b', 600, 'right')
      text(c, 'HONOR', 678, 477, 226, '#113781', 860, 'right', 615)
      text(c, '浙江省创新型中小企业', 676, 676, 51, '#25252a', 500, 'right')
      text(c, '浙江省专精特新中小企业', 676, 756, 51, '#25252a', 500, 'right')
    },
    { alphaTest: 0.45 }
  )
  plane(g, title, 0.48, 1.42, 0.008, 0.99, 1.43)
  const cert = print(
    256,
    360,
    (c, w, h) => {
      c.fillStyle = '#d9eced'
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < 60; i++) {
        c.beginPath()
        c.ellipse(128, 179, 45, 111, i * 0.052, 0, 2 * pi)
        c.strokeStyle = '#a8cdd050'
        c.stroke()
      }
      c.strokeStyle = '#729da7'
      c.lineWidth = 4
      c.strokeRect(9, 9, 237, 341)
      c.strokeStyle = '#92bebc'
      c.strokeRect(16, 16, 224, 328)
      text(c, '中华人民共和国国家版权局', 128, 51, 14)
      text(c, '计算机软件著作权登记证书', 128, 75, 16)
      for (let j = 0; j < 15; j++) {
        c.fillStyle = '#617578'
        c.fillRect(34, 106 + 11 * j, 21, 3)
        c.fillRect(70, 106 + 11 * j, 75 + rand() * 68, 3)
      }
      c.strokeStyle = '#ce594f'
      c.lineWidth = 3
      c.beginPath()
      c.arc(177, 290, 30, 0, pi * 2)
      c.stroke()
      text(c, '★', 177, 290, 23, '#c55d50')
    },
    { roughness: 0.18 }
  )
  let gold = cert.clone()
  gold.color.set(0xffe8ac)
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 4; j++) {
      let x = 1.14 + i * 0.314,
        y = 2.028 - j * 0.398
      box(g, 0xd6e2e2, x, y, 0.015, 0.246, 0.337, 0.021).userData.noBake = true
      plane(g, j === 0 && i < 2 ? gold : cert, x, y, 0.027, 0.242, 0.334)
      for (let a of [-1, 1])
        for (let b of [-1, 1])
          cyl(g, chrome, x + a * 0.109, y + b * 0.152, 0.03, 0.005, 0.005, 8).rotation.x = half
    }
}
function values(p) {
  const mat = print(
    2048,
    1280,
    (c, w, h) => {
      const blue = '#316ba8',
        green = '#80a845'
      c.lineWidth = 3
      for (let k = 0; k < 3; k++) {
        c.beginPath()
        c.ellipse(w * 0.49, h * 0.51, 380 + 260 * k, 327 + 76 * k, 0.12, k * 0.62, 4.95 + k * 0.86)
        c.strokeStyle = '#727b8e'
        c.stroke()
      }
      const nodes = [
        [976, 645, 252, '同 心 同 行', '#a12532'],
        [515, 728, 110, '专注', blue],
        [700, 232, 104, '共赢', green],
        [245, 486, 135, '服务', green],
        [570, 1021, 99, '负责', green],
        [984, 185, 90, '诚信', blue],
        [1190, 1000, 120, '成长', blue],
        [1495, 598, 125, '创新', green],
        [1790, 875, 99, '未来', blue],
        [1637, 241, 129, '协同', green],
        [320, 1000, 75, '开放', blue],
        [1334, 315, 83, '高效', blue]
      ]
      for (let [x, y, r, s, t] of nodes) {
        c.beginPath()
        c.arc(x, y, r, 0, pi * 2)
        c.fillStyle = r > 114 ? '#f3f3f1' : t
        c.strokeStyle = '#616777'
        c.lineWidth = 4
        c.shadowBlur = 12
        c.shadowColor = '#18243d55'
        c.shadowOffsetX = -6
        c.shadowOffsetY = 10
        c.fill()
        c.shadowColor = 'transparent'
        c.stroke()
        c.beginPath()
        c.arc(x, y, r - 10, 0, pi * 2)
        c.strokeStyle = r > 114 ? '#d1d4da' : '#eee'
        c.stroke()
        text(c, s, x, y - 12, r > 200 ? 62 : 43, r > 114 ? t : '#fff')
        if (r > 200) {
          c.fillStyle = t
          c.fillRect(x - 166, y + 46, 332, 40)
          text(c, 'TOGETHER   WE   GROW', x, y + 67, 19, '#fff')
        }
      }
    },
    { alphaTest: 0.5 }
  )
  plane(p, mat, 0.009, 1.485, -9.47, 3.67, 2.33, half)
}
function feature(p) {
  const g = group(p, 0, 0, -5.57, half)
  box(g, bronze, 0, 1.45, 0.105, 3.98, 2.9, 0.21)
  for (let i = -4; i < 4; i++) {
    box(g, ash, i * 0.49 + 0.245, 1.457, 0.219, 0.488, 2.884, 0.024)
  }
  for (let i of [-1, 1]) {
    box(g, bronze, i * 0.634, 1.081, 0.236, 0.012, 2.162, 0.012)
    box(g, bronze, i * 1.962, 1.451, 0.234, 0.022, 2.89, 0.018)
    box(g, ash, i * 0.31, 1.083, 0.244, 0.614, 2.138, 0.022)
  }
  box(g, bronze, 0, 2.157, 0.236, 1.272, 0.009, 0.013)
  box(g, bronze, 0, 1.08, 0.237, 0.009, 2.15, 0.01)
  for (let i = 0; i < 5; i++) {
    box(g, white, 0.91 + i * 0.093, 1.238, 0.241, 0.091, 0.091, 0.024)
    box(g, 0x66625b, 0.91 + i * 0.093, 1.238, 0.255, 0.065, 0.062, 0.009)
  }
  block(0.13, -5.57, 0.26, 4)
}
const fortune = print(
  384,
  384,
  (c, w, h) => {
    c.fillStyle = '#be231e'
    c.translate(192, 192)
    c.rotate(pi / 4)
    c.fillRect(-133, -133, 266, 266)
    c.strokeStyle = '#ffd46f'
    c.lineWidth = 5
    c.strokeRect(-125, -125, 250, 250)
    c.rotate(-pi / 4)
    text(c, '福', 0, 7, 188, '#ffd783', 800)
  },
  { alphaTest: 0.4, side: T.DoubleSide }
)
export function fu(p, x, y, z, size, a = 0) {
  plane(p, fortune, x, y, z, size, size, a)
}
function lobby(p, z, open) {
  const g = group(p, 0, 0, z, half)
  box(g, wall, 0, 3.02, -0.092, 2, 1.16, 0.185)
  for (let i of [-1, 1]) {
    box(g, steel, i * 0.956, 1.23, -0.01, 0.088, 2.46, 0.21)
    box(g, wall, i * 1.041, 1.62, -3, 0.112, 3.25, 6)
    box(g, trim, i * 0.977, 0.046, -3, 0.032, 0.092, 6)
  }
  box(g, steel, 0, 2.424, 0, 1.93, 0.081, 0.197)
  box(g, steel, 0, 0.004, 0, 1.92, 0.008, 0.231)
  box(g, trim, 0, 2.535, 0.023, 0.293, 0.115, 0.062)
  plane(g, light(0x38e776, 2), 0, 2.536, 0.056, 0.192, 0.072)
  box(g, 0xb8b4ac, 0, 2.57, -3, 2, 0.12, 6)
  box(g, light(0xfff6e8, 3), 0.846, 2.504, -3, 0.074, 0.02, 5.97)
  box(g, paint(0x6b6861, 0.18, 0.3), 0, 0.009, -3.14, 1.96, 0.016, 6)
  box(g, trim, 0, 1.26, -6, 1.98, 2.52, 0.08)
  plane(g, light(0x879fa4, 1.24), 0, 1.18, -5.949, 1.81, 2.26)
  box(g, 0x404044, 0, 0.331, -5.8, 1.86, 0.677, 0.16)
  for (let x of [-0.61, 0.17, 0.81]) {
    box(g, steel, x, 1.2, -5.789, 0.037, 2.399, 0.059)
    box(g, steel, x, 1.19, -3.849, 0.04, 2.379, 0.061)
  }
  box(g, trim, 0, 2.349, -3.85, 1.98, 0.087, 0.11)
  box(g, trim, 0, 0.027, -3.85, 1.98, 0.045, 0.11)
  plane(g, clear, 0, 1.17, -3.85, 1.95, 2.36)
  plane(g, frost, 0, 1.14, -3.824, 1.95, 0.195)
  for (let u of [-0.098, 0.098]) rod(g, chrome, 0.015, 0.17 + u, 0.68, -3.786, 0.17 + u, 1.46, -3.786)
  for (let z of [-1.75, -3.32, -4.78]) {
    cyl(g, light(0xf6f4ed, 4), 0, 2.496, z, 0.105, 0.02, 20)
    box(g, steel, 0.974, 1.122, z, 0.043, 2.244, 1.04)
    box(g, 0x484643, 0.948, 1.114, z, 0.024, 2.216, 0.961)
    box(g, trim, 0.942, 0.993, z + 0.37, 0.048, 0.21, 0.052)
  }
  box(g, trim, 0, 2.254, -3.63, 0.23, 0.149, 0.061)
  box(g, light(0x47c760, 1.4), 0, 2.254, -3.593, 0.136, 0.083, 0.018)
  for (let j of [-1, 1]) {
    let leaf = group(g, j * 0.903, 0, 0, open && j > 0 ? -half : 0)
    plane(leaf, clear, -j * 0.449, 1.18, 0, 0.897, 2.35)
    plane(leaf, frost, -j * 0.449, 1.05, 0.003, 0.897, 0.108)
    box(leaf, trim, -j * 0.809, 1.112, 0.05, 0.033, 0.723, 0.039)
    box(leaf, chrome, -j * 0.733, 2.29, 0.03, 0.27, 0.069, 0.05)
    if (j > 0) fu(leaf, -0.436, 1.64, 0.014, 0.43)
  }
  block(-0.04, z, 0.12, 2)
}
function glassWall(p, x, z, n, w, meeting) {
  const g = group(p, x, 0, z)
  for (let i = 0; i <= n; i++) {
    const u = -w / 2 + (w / n) * i
    box(g, steel, u, 1.36, 0, 0.041, 2.72, 0.061)
    if (i === n) break
    const mid = u + (w / n) * 0.5
    plane(g, clear, mid, 1.36, 0, w / n - 0.018, 2.68)
    plane(g, frost, mid, 1.33, 0.006, w / n - 0.018, 1.11)
    if (meeting) plane(g, paint(0xbc5354), mid, 0.803, 0.009, w / n - 0.038, 0.013)
  }
  for (let y of [0.021, 2.705]) box(g, steel, 0, y, 0, w, 0.042, 0.068)
  box(g, wall, 0, 3.137, 0, w, 0.834, 0.11)
  if (meeting) {
    let mat = print(
      512,
      512,
      (c) => {
        text(c, '武汉', 256, 159, 163, '#c22d28', 650)
        text(c, 'W U H A N', 256, 291, 54, '#c53932')
        c.fillStyle = '#c53932'
        c.fillRect(84, 342, 344, 12)
        text(c, '会议室', 354, 392, 39, '#ab342f')
      },
      { alphaTest: 0.5 }
    )
    plane(g, mat, w / 2 - (w / n) * 0.5, 1.323, 0.014, 0.542, 0.542)
  }
  block(x, z, w, 0.07)
}
function boardroom(p) {
  box(p, wall, -4, 3.098, -22.38, 8, 0.71, 5.04)
  partition(p, -4.05, -19.826, 7.98, 0.165)
  partition(p, 0.214, -23.155, 0.438, 3.49)
  glassWall(p, -4.46, -21.47, 6, 6.98, true)
  strip(p, -4.1, 2.727, -20.64, 7.11)
  for (let z of [-22.32, -23.92]) strip(p, -4.13, 2.704, z, 5.82)
  const maple = wood(0xdcc5aa)
  box(p, maple, -4.01, 0.008, -23.18, 7.96, 0.016, 3.428)
  box(p, trim, -4, 0.74, -23.151, 4.86, 0.091, 1.29)
  box(p, wood(0xb99479), -4, 0.796, -23.151, 4.892, 0.031, 1.317)
  block(-4, -23.151, 4.92, 1.32)
  for (let x of [-5.8, -4, -2.2]) box(p, trim, x, 0.36, -23.151, 0.16, 0.71, 1.055)
  for (let i = -2; i <= 2; i++) {
    let x = -4 + i * 0.937
    box(p, trim, x, 0.812, -23.15, 0.25, 0.01, 0.106)
    for (let j of [-1, 1]) {
      let z = -23.15 + j * 0.955
      let g = group(p, x, 0.015, z, (j > 0 ? 0 : pi) + rand() * 0.13)
      block(x, z, 0, 0, 0.298)
      round(g, 0x25262a, 0, 0.449, 0, 0.47, 0.079, 0.492, 0.034)
      round(g, 0x282b2d, 0, 0.761, 0.225, 0.462, 0.573, 0.064, 0.032).rotation.x = 0.134
      for (let k of [-0.222, 0.222]) {
        rod(g, chrome, 0.012, k, 0.02, 0.236, k, 0.02, -0.205)
        rod(g, chrome, 0.012, k, 0.02, -0.205, k, 0.65, -0.177)
        rod(g, chrome, 0.012, k, 0.65, -0.177, k, 0.65, 0.214)
        box(g, trim, k, 0.658, 0, 0.042, 0.032, 0.292)
      }
      rod(g, chrome, 0.012, -0.222, 0.02, 0.236, 0.222, 0.02, 0.236)
      if (rand() < 0.6) {
        box(g, white, 0, 0.801, -0.524, 0.215, 0.006, 0.25, rand() * 0.25)
        cyl(g, white, 0.188, 0.852, -0.574, 0.036, 0.093, 16, 0.85)
      }
    }
  }
  partition(p, 7.04, -23.05, 0.158, 3.7)
  partition(p, 8.83, -24.91, 3.53, 0.113)
  glassWall(p, 8.84, -21.205, 4, 3.535, false)
  box(p, wall, 8.85, 3.09, -23.05, 3.51, 0.72, 3.7)
  box(p, ash, 8.61, 1.208, -24.792, 0.918, 2.414, 0.074)
  box(p, 0xdbd4c9, 8.87, 0.394, -23.1, 2.04, 0.79, 0.823)
}
export function walls(p) {
  partition(p, 2.81, 2.7, 5.79, 0.165)
  partition(p, 5.62, 6.532, 0.17, 7.765)
  partition(p, -0.092, -5.457, 0.184, 12.144)
  partition(p, -0.092, -14.68, 0.184, 2.302)
  partition(p, -0.092, -19.08, 0.184, 1.56)
  partition(p, -0.624, -17.065, 0.14, 2.49)
  for (let z of [-15.831, -18.297]) partition(p, -0.293, z, 0.586, 0.063)
  lobby(p, 1.615, false)
  lobby(p, -12.529, true)
  feature(p)
  honors(p)
  values(p)
  boardroom(p)
  box(p, 0xc02418, 0.026, 1.285, -14.63, 0.052, 0.116, 0.107)
  cyl(p, white, 0.056, 1.286, -14.63, 0.03, 0.013).rotation.z = half
}
