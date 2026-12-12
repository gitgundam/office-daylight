import * as T from 'three'
import { group, paint, box, round, plane, print, text, half, pi, random, mesh, cable } from './model.js'
const { sin, cos, pow, abs } = Math

function carton(parent) {
  const boxGroup = group(parent, 10.252, 0.178, -3.109, -half - 0.032)
  const board = paint(0x796145, 0.86)
  const w = 0.397,
    d = 0.266,
    h = 0.253
  const kraft = print(
    768,
    510,
    (c, w, h) => {
      const rng = random(324)
      c.fillStyle = '#826949'
      c.fillRect(0, 0, w, h)
      for (let i = 0; i < w; i++) {
        c.fillStyle = 'rgba(82,56,32,' + (0.018 + 0.017 * cos(i * 0.88) + 0.016 * rng()) + ')'
        c.fillRect(i, 0, 1, h)
      }
      for (let i = 0; i < 18000; i++) {
        c.fillStyle = rng() > 0.5 ? '#6345221f' : '#fff1e91c'
        c.fillRect(rng() * w, rng() * h, rng() * 2, rng() * 2)
      }
      c.fillStyle = '#176373'
      c.fillRect(0, h - 47, w, 46)
      c.fillStyle = '#d2a878'
      c.fillRect(0, h - 39, w, 3)
      c.strokeStyle = '#274a58'
      c.lineWidth = 2
      c.beginPath()
      c.ellipse(346, 219, 172, 199, -0.53, 0, 2 * pi)
      c.stroke()
      c.fillStyle = '#2e3955'
      c.beginPath()
      c.arc(330, 158, 84, 0, 2 * pi)
      c.fill()
      text(c, '纯净', 330, 127, 26, '#c5b697')
      text(c, '优选', 330, 176, 53, '#b99f7f', 720)
      text(c, 'EVERY DAY', 330, 213, 12, '#cbb993')
      text(c, '自然好物   日常相伴', 372, 346, 13, '#373534', 440)
      for (let i = 0; i < 5; i++) {
        c.strokeRect(49 + i * 35, 397, 28, 29)
        text(c, ['↑', '↕', '☂', '♲', '⑥'][i], 63 + i * 35, 411, 21, '#38322f')
      }
      for (let i = 0; i < 48; i++) {
        c.fillStyle = '#494338'
        c.fillRect(621 + i * 2.3, 371, 0.3 + rng() * 1.9, 44 + rng() * 4)
      }
      text(c, '6  9 3 4  5 5 4  4 7  0 2  6', 674, 424, 8, '#34302c')
    },
    { roughness: 0.89 }
  )
  round(boxGroup, board, 0, h / 2, 0, w, h, d, 0.004)
  plane(boxGroup, kraft, 0, h / 2, d * 0.5 + 0.0002, w - 0.004, h - 0.004)
  for (let s of [-1, 1]) {
    box(boxGroup, board, 0, h + 0.002, s * (d * 0.25 + 0.0009), w - 0.003, 0.004, d / 2 - 0.002)
    box(boxGroup, 0x296676, s * w * 0.5, 0.014, 0, 0.001, 0.021, d - 0.002)
    plane(boxGroup, kraft, s * (w * 0.5 + 0.0006), h * 0.5, 0, d - 0.004, h - 0.006, s * half)
  }
  let tape = new T.MeshStandardMaterial({
    color: 0xc7a675,
    roughness: 0.26,
    transparent: true,
    opacity: 0.55
  })
  box(boxGroup, tape, 0, h + 0.004, 0, w + 0.002, 0.001, 0.059)
  for (let s of [-1, 1]) box(boxGroup, tape, s * (w / 2 + 0.0011), h - 0.027, 0, 0.001, 0.059, 0.059)
  const blue = paint(0x283951, 0.59)
  const seal = new T.Mesh(new T.CircleGeometry(0.034, 36), blue)
  boxGroup.add(seal)
  seal.position.set(-0.112, h + 0.005, 0.037)
  seal.rotation.x = -half
  const label = print(256, 128, (c, w, h) => {
    c.fillStyle = '#d0ceb9'
    c.fillRect(0, 0, w, h)
    text(c, 'CN  ·  707', 61, 34, 20, '#393932')
    for (let i = 0; i < 61; i++) {
      c.fillStyle = '#41413a'
      c.fillRect(7 + 3.78 * i, 58, (i % 3) + 0.7, 49)
    }
  })
  plane(boxGroup, label, 0.074, h + 0.0056, -0.036, 0.119, 0.057).rotation.set(-half, 0, -0.054)
}

// A knotted grocery bag. Each fold runs from the gathered neck toward a
// different side of the load; the printed layer follows the deformed mesh.
function grocery(parent) {
  const g = group(parent, 10.247, 0.18, -2.715, -half + 0.18)
  const white = paint(0xd9e6e1, 0.42)
  const material = print(
    1024,
    512,
    (c, w, h) => {
      c.fillStyle = '#e1e7df'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#3baf6d'
      for (let i = 0; i < 4; i++) {
        c.beginPath()
        c.ellipse(562 + i * 31, 201 + 24 * cos(i * 3.1), 17, 49, 0.53 * i - 0.86, 0, 2 * pi)
        c.fill()
      }
      c.fillStyle = '#e7c42c'
      c.beginPath()
      c.ellipse(593, 302, 67, 42, 0.3, 0, 2 * pi)
      c.fill()
      text(c, '优鲜', 596, 297, 36, '#eee7c9')
      text(c, '生活', 464, 390, 54, '#5b6f64', 800)
      for (let j = 0; j < 4; j++) {
        c.fillStyle = '#778982'
        c.fillRect(324, 350 + j * 13, 75 + j * 5, 4)
      }
    },
    { roughness: 0.4, side: T.DoubleSide }
  )
  const shape = new T.PlaneGeometry(1, 1, 128, 55),
    pos = shape.attributes.position
  const col = [],
    sg = (x) => Math.sign(x) * pow(abs(x), 0.69)
  for (let j = 0, i = 0; j <= 55; j++)
    for (let k = 0; k <= 128; k++, i++) {
      const u = k / 128,
        v = 1 - j / 55,
        t = (u - 0.5) * pi * 2,
        phase = t * 12 + 4 * v + sin(5 * t + v)
      const body = pow(Math.max(0.0001, sin(pi * v)), 0.274) * (1.07 - 0.19 * v)
      const gather = 1 - 0.89 * pow(v, 5)
      const wrinkle =
        0.041 * sin(phase) +
        0.033 * sin(23 * t - 5 * v) +
        0.019 * cos(t * 37 + v * 16) +
        0.017 * sin(t * 4 + v * 29)
      const a = body * gather * (1 + wrinkle)
      const x = 0.19 * a * sg(sin(t)) + 0.032 * v * v
      const y = 0.235 * v + 0.011 * sin(t * 5 + 2 * v) * sin(pi * v) + 0.01 * wrinkle
      const z = 0.146 * a * sg(cos(t)) + 0.013 * sin(t * 6 + v * 3) * body
      pos.setXYZ(i, x, y, z)
      const l = 0.9 + 0.09 * wrinkle + 0.09 * sin(v * 2.61) + 0.026 * sin(t * 26 - v * 6)
      col.push(l, l, l)
    }
  material.vertexColors = true
  shape.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  shape.computeVertexNormals()
  mesh(g, shape, material)
  round(g, white, 0.035, 0.23, 0, 0.053, 0.041, 0.041, 0.018)
  for (let s of [-1, 1]) {
    const ear = new T.PlaneGeometry(1, 1, 34, 10),
      a = ear.attributes.position
    for (let j = 0, i = 0; j <= 10; j++)
      for (let k = 0; k <= 34; k++, i++) {
        const t = (2 * pi * k) / 34,
          u = j / 10 - 0.5
        const fold = (0.02 + u * 0.018) * sin(t * 3) + 0.003 * cos(u * 15 + t * 2)
        a.setXYZ(
          i,
          0.035 + s * (0.062 * (1 - cos(t)) + 0.011 * u),
          0.235 + 0.027 * sin(t) + 0.012 * u + fold * 0.43,
          0.048 * u + fold + 0.018 * (1 - cos(t)) * s
        )
      }
    ear.computeVertexNormals()
    mesh(g, ear, new T.MeshStandardMaterial({ color: 0xd8e7e0, roughness: 0.42, side: T.DoubleSide }))
  }
}
export function ledge(p) {
  carton(p)
  grocery(p)
}
