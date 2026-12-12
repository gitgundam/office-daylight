import { group, box, plane, cyl, rod, strip, paint, print, text, rand, pi, half } from './model.js'

const black = paint(0x272930, 0.84),
  beam = paint(0x34353a, 0.83),
  tube = paint(0x38393f, 0.45, 0.22)
const trim = paint(0xb6b5af, 0.47),
  grill = paint(0x565755, 0.56, 0.18)
function cassette(p, x, z) {
  const g = group(p, x, 3.03, z)
  box(g, 0x82827f, 0, 0.17, 0, 0.85, 0.32, 0.85)
  box(g, trim, 0, 0, 0, 0.945, 0.067, 0.945)
  box(g, 0xd5d5d1, 0, -0.035, 0, 0.63, 0.029, 0.63)
  for (let i = 0; i < 4; i++) {
    const side = group(g, 0, 0, 0, i * half)
    box(side, grill, 0, -0.037, 0.381, 0.76, 0.012, 0.097)
    box(side, 0xccccca, 0, -0.051, 0.393, 0.745, 0.012, 0.065).rotation.x = 0.26
    rod(side, tube, 0.008, 0.427, 0.05, 0.427, 0.427, 0.5, 0.427)
    for (let j = 0; j < 5; j++) box(side, 0x888986, 0, -0.052, 0.194 + j * 0.021, 0.386, 0.005, 0.009)
  }
  box(g, 0x494e48, 0.388, -0.04, 0.39, 0.079, 0.015, 0.046)
  box(g, 0x9fc869, 0.391, -0.05, 0.389, 0.011, 0.005, 0.008)
}
const posters = [
  ['快乐工作', '幸福生活', '#fa8753', '#e62541'],
  ['心怀热爱  奔赴山海', 'KEEP MOVING', '#f48536', '#dc275c'],
  ['一起努力  共同成长', 'BETTER TOGETHER', '#e5b425', '#ea2946'],
  ['创新无止境', '专注每一天', '#3ca88a', '#ea533f'],
  ['全力以赴', '不负热爱', '#ed5035', '#f77328'],
  ['简单高效  协作共赢', 'WORK AS ONE', '#da426c', '#e73964']
].map(([a, b, q, v], i) =>
  print(
    512,
    224,
    (c, w, h) => {
      c.fillStyle = '#fffef5'
      c.fillRect(0, 0, w, h)
      c.fillStyle = v
      c.beginPath()
      c.moveTo(0, 188)
      c.bezierCurveTo(220, 237, 350, 107, w, 152)
      c.lineTo(w, h)
      c.lineTo(0, h)
      c.fill()
      for (let [x, y, r, col] of [
        [20, 0, 62, q],
        [14, 215, 41, '#98b343'],
        [452, 34, 75, '#ffda58'],
        [398, 102, 74, q],
        [398, 102, 56, '#fff4c3'],
        [374, 96, 5, '#532f39'],
        [420, 96, 5, '#532f39']
      ]) {
        c.beginPath()
        c.arc(x, y, r, 0, pi * 2)
        c.fillStyle = col
        c.fill()
      }
      c.lineWidth = 5
      c.strokeStyle = '#ae5224'
      c.beginPath()
      c.arc(397, 109, 17, 0, pi)
      c.stroke()
      text(c, a, 171, 89, 36, '#222a31', 700, 'center', 274)
      text(c, b, 171, 136, i === 0 ? 31 : 21, q, 800)
    },
    { roughness: 0.58 }
  )
)
function sign(p, x, z, material, side = false) {
  let g = group(p, x, 2.59, z, side ? half : 0)
  for (let i of [-1, 1]) {
    rod(g, 0xc3c3bd, 0.0018, 0.19 * i, 0.112, 0, 0.19 * i, 0.88, 0)
    plane(g, material, 0, 0, 0.006 * i, 0.532, 0.226, i < 0 ? pi : 0)
  }
  box(g, 0xdddcd9, 0, 0, 0, 0.535, 0.228, 0.01)
}
function department(p, x, z, s) {
  sign(
    p,
    x,
    z,
    print(512, 224, (c, w, h) => {
      c.fillStyle = '#ac946c'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#faf8f0'
      c.fillRect(0, 15, w, h - 24)
      text(c, s, 256, 115, 72, '#252423', 600)
    })
  )
}
export function ceiling(p) {
  box(p, black, 5.3, 3.62, -7.25, 10.6, 0.12, 35.35)
  box(p, 0xf3f2f0, 1.12, 3.17, -8.9, 2.28, 0.55, 23.25)
  box(p, 0xf3f2f0, 4.06, 3.17, 6.492, 5.94, 0.55, 7.805)
  for (let x of [2.6, 4.45, 6.75, 8.6, 9.91]) {
    let start = x > 7 ? 10.31 : 2.6
    box(p, beam, x, 3.415, (start - 24.87) / 2, 0.168, 0.268, start + 24.87)
    rod(p, tube, 0.027, x + 0.19, 3.33, start, x + 0.19, 3.33, -24.87)
    rod(p, tube, 0.016, x + 0.257, 3.33, start, x + 0.257, 3.33, -24.87)
  }
  for (let i = -2; i < 14; i++) {
    let z = 2.48 - 1.85 * i,
      x = i < 0 ? 7 : 2.26
    box(p, beam, (x + 10.6) / 2, 3.38, z, 10.6 - x, 0.274, 0.14)
    rod(p, tube, 0.039, x, 3.29, z - 0.19, 10.55, 3.29, z - 0.19)
    if (i % 2 === 0) {
      box(p, tube, (x + 10.6) / 2, 3.206, z - 0.46, 10.6 - x, 0.118, 0.224)
      for (let u = x + 0.46; u < 10.42; u += 1.18) {
        box(p, 0x55565a, u, 3.21, z - 0.46, 0.025, 0.141, 0.258)
        rod(p, tube, 0.009, u, 3.24, z - 0.607, u, 3.56, z - 0.607)
      }
    }
  }
  for (let i = 0; i < 12; i++) {
    let z = 0.946 - i * 1.83
    strip(p, 6.34, 2.84, z, 8.1)
    if (i % 2 === 0) {
      cassette(p, 4.07, z - 0.85)
      cassette(p, 8.33, z - 0.85)
      sign(p, 3.67, z - 0.68, posters[(i / 2 + 1) % 6])
      sign(p, 7.78, z - 0.68, posters[(i / 2) % 6])
      sign(p, 6.28, z - 0.86, posters[(i / 2 + 3) % 6], true)
      cyl(p, 0xcdcbc7, 6.12, 3.27, z - 0.52, 0.056, 0.038)
      cyl(p, 0xdfdfd6, 1.45, 2.875, z, 0.062, 0.039)
    }
  }
  strip(p, 8.64, 2.84, 3.76, 3.23)
  strip(p, 8.64, 2.84, 6.84, 3.23)
  strip(p, 8.64, 2.84, 9.04, 3.23)
  strip(p, 2.52, 2.84, -22.24, 4.83, true)
  strip(p, 5.79, 2.84, -22.24, 4.83, true)
  cassette(p, 4.09, -22.23)
  department(p, 1.91, 1.89, '技术中心')
  department(p, 2.57, -20.06, '腾也科技')
}
