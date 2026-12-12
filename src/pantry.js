import { ledge } from './ledge.js'
import {
  box,
  round,
  plane,
  group,
  paint,
  print,
  text,
  rod,
  cyl,
  cable,
  ash,
  chrome,
  white,
  trim,
  pi,
  half,
  block,
  rand
} from './model.js'

const ceramic = paint(0xf6f5f1, 0.27),
  black = paint(0x15171a, 0.23, 0.33),
  inox = paint(0xb6b4ae, 0.36, 0.67),
  bakelite = paint(0x453736, 0.32)
function pull(g, x, y, z) {
  for (let dy of [-0.057, 0.057]) rod(g, bakelite, 0.007, x, y + dy, z, x, y + dy, z + 0.033)
  rod(g, bakelite, 0.007, x, y - 0.057, z + 0.033, x, y + 0.057, z + 0.033)
}
function counter(p, x, z, w, n) {
  const g = group(p, x, 0, z, half)
  box(g, 0x473f35, 0, 0.422, 0.272, w, 0.767, 0.544)
  box(g, 0x625449, 0, 0.048, 0.256, w - 0.046, 0.096, 0.494)
  box(g, 0x534438, 0, 1.999, 0.144, w, 0.737, 0.288)
  for (let i = 0; i < n; i++) {
    const dx = w / n,
      u = -w / 2 + (i + 0.5) * dx
    for (let sign of [-1, 1]) {
      box(g, ash, u + sign * dx * 0.25, 0.42, 0.558, dx / 2 - 0.003, 0.764, 0.024)
      box(g, ash, u + sign * dx * 0.25, 1.999, 0.302, dx / 2 - 0.003, 0.74, 0.024)
      pull(g, u + sign * 0.044, 0.693, 0.57)
      pull(g, u + sign * 0.044, 1.728, 0.314)
    }
  }
  for (let side of [-1, 1]) {
    box(g, ash, (side * w) / 2, 0.409, 0.286, 0.016, 0.8, 0.572)
    box(g, ash, (side * w) / 2, 1.999, 0.156, 0.015, 0.74, 0.312)
  }
  box(g, 0xe1ddd6, 0, 0.819, 0.296, w + 0.034, 0.031, 0.599)
  box(g, 0xe4ded7, 0, 0.878, 0.019, w, 0.089, 0.028)
  for (let i of [-0.26, 0.24]) {
    box(g, ceramic, w * i, 1.172, 0.017, 0.108, 0.098, 0.031)
    for (let j of [-1, 1]) box(g, trim, w * i + j * 0.014, 1.174, 0.034, 0.005, 0.016, 0.004)
  }
  block(x + 0.3, z, 0.6, w)
  return group(g, 0, 0.835, 0)
}
const label = print(384, 96, (c) => {
  c.fillStyle = '#f8f9f7'
  c.fillRect(0, 0, 384, 96)
  text(c, '请保持台面整洁', 192, 47, 36, '#333c35', 650)
})
function microwave(g, x, flip = false) {
  let a = group(g, x, 0, 0.303, flip ? -0.075 : 0.046)
  for (let s of [-1, 1]) for (let t of [-1, 1]) cyl(a, trim, s * 0.174, 0.009, t * 0.123, 0.019, 0.018)
  round(a, ceramic, 0, 0.155, 0, 0.465, 0.267, 0.346)
  box(a, white, 0, 0.153, 0.178, 0.449, 0.249, 0.016)
  round(a, black, -0.049, 0.157, 0.188, 0.305, 0.187, 0.016, 0.007)
  box(a, paint(0x22272a, 0.11, 0.42), -0.049, 0.157, 0.197, 0.267, 0.152, 0.003)
  for (let y of [0.109, 0.204]) {
    cyl(a, inox, 0.172, y, 0.194, 0.038, 0.013, 24).rotation.x = half
    cyl(a, ceramic, 0.172, y, 0.209, 0.034, 0.026, 24).rotation.x = half
    box(a, trim, 0.172, y + 0.026, 0.223, 0.003, 0.009, 0.002)
    for (let i = 0; i <= 14; i++) {
      const angle = (i / 14) * 5.2 - 2.6
      box(
        a,
        trim,
        0.172 + 0.042 * Math.sin(angle),
        y + 0.042 * Math.cos(angle),
        0.187,
        0.0025,
        0.0035,
        0.002
      )
    }
  }
  for (let i = 0; i < 16; i++) box(a, 0x737373, 0.234, 0.175, -0.12 + i * 0.009, 0.002, 0.091, 0.004)
  for (let i = 0; i < 9; i++) box(a, 0x818080, 0.03 + i * 0.009, 0.289, -0.093, 0.004, 0.002, 0.087)
}
function coffee(g, x, small) {
  const a = group(g, x, 0, 0.277)
  if (small) a.scale.setScalar(0.8)
  const body = small ? ceramic : paint(0x2a2525, 0.3)
  round(a, body, 0, 0.199, -0.056, 0.28, 0.39, 0.317, 0.018)
  round(a, body, 0, 0.32, 0.129, 0.279, 0.148, 0.16, 0.017)
  round(a, body, 0, 0.02, 0.16, 0.272, 0.039, 0.181, 0.012)
  box(a, inox, 0, 0.039, 0.178, 0.223, 0.007, 0.132)
  for (let i = -7; i <= 7; i++) box(a, trim, i * 0.014, 0.044, 0.179, 0.004, 0.002, 0.102)
  box(a, black, 0, 0.34, 0.21, 0.259, 0.083, 0.006)
  for (let i = -2; i <= 2; i++)
    cyl(a, i === 2 ? 0x95ba57 : inox, i * 0.044, 0.341, 0.217, 0.011, 0.006).rotation.x = half
  cyl(a, chrome, 0, 0.236, 0.144, 0.056, 0.036)
  for (let dx of [-0.022, 0.022]) cyl(a, chrome, dx, 0.202, 0.141, 0.007, 0.041)
  if (small) rod(a, trim, 0.015, 0, 0.226, 0.166, 0.142, 0.226, 0.26)
  else {
    round(a, 0x141619, 0, 0.422, -0.072, 0.257, 0.069, 0.247)
    box(a, 0x6d883e, 0.05, 0.563, -0.102, 0.151, 0.232, 0.066, -0.13).rotation.x = -0.19
    plane(a, label, 0.035, 0.568, -0.069, 0.13, 0.043, -0.13)
    cyl(a, 0x3f3936, 0.012, 0.105, 0.162, 0.043, 0.121, 24, 0.75)
  }
}
function cooler(p, x, z) {
  const g = group(p, x, 0, z, half)
  round(g, ceramic, 0, 0.341, 0, 0.327, 0.68, 0.346, 0.023)
  round(g, white, 0, 0.864, -0.068, 0.326, 0.437, 0.209, 0.017)
  for (let dx of [-0.154, 0.154]) round(g, white, dx, 0.787, 0.105, 0.021, 0.311, 0.127, 0.01)
  round(g, ceramic, 0, 1.006, 0, 0.333, 0.241, 0.354, 0.024)
  box(g, black, 0, 1.031, 0.178, 0.11, 0.041, 0.004)
  box(g, 0xaaaaae, -0.078, 1.082, 0.178, 0.101, 0.011, 0.002)
  box(g, inox, 0, 0.899, 0.094, 0.27, 0.039, 0.141)
  round(g, 0xcacac6, 0, 0.677, 0.112, 0.28, 0.025, 0.134, 0.005)
  for (let dx of [-0.067, 0.067]) {
    cyl(g, chrome, dx, 0.857, 0.103, 0.016, 0.044)
    box(g, dx > 0 ? 0xbe5a4f : 0x4462a3, dx, 0.824, 0.127, 0.031, 0.069, 0.009)
  }
  for (let i = -6; i <= 6; i++) box(g, inox, i * 0.018, 0.691, 0.111, 0.005, 0.003, 0.109)
}
function pantryDoor(p) {
  const g = group(p, 5.706, 0, 9.626, half)
  const mahogany = paint(0x503932, 0.41)
  box(g, trim, 0, 1.211, 0.026, 1.123, 2.422, 0.08)
  box(g, mahogany, 0, 1.168, 0.062, 1.012, 2.336, 0.055)
  for (let [y, h] of [
    [0.459, 0.602],
    [1.566, 1.236]
  ]) {
    box(g, 0x352622, 0, y, 0.091, 0.779, h, 0.024)
    box(g, mahogany, 0, y, 0.106, 0.737, h - 0.044, 0.024)
    box(g, 0x4a332c, 0, y, 0.119, 0.677, h - 0.103, 0.011)
  }
  box(g, trim, 0.409, 1.021, 0.122, 0.048, 0.231, 0.031)
  rod(g, chrome, 0.014, 0.411, 1.03, 0.161, 0.261, 1.03, 0.161)
  const flag = print(384, 512, (c, w, h) => {
    c.fillStyle = '#82142a'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = '#efaf31'
    c.lineWidth = 11
    c.strokeRect(8, 8, 368, 496)
    for (let i = 0; i < 4; i++) text(c, '大展宏图'[i], w / 2, 77 + i * 117, 92, '#ffce4e', 800)
  })
  const tag = group(g, -0.04, 1.766, 0.148)
  tag.rotation.z = -0.092
  plane(tag, flag, 0, 0, 0.009, 0.343, 0.465)
  rod(tag, 0xeab34b, 0.009, -0.2, 0.24, 0.01, 0.2, 0.24, 0.01)
  for (let i = 0; i < 33; i++)
    rod(
      tag,
      0xf2ae2d,
      0.004,
      -0.164 + 0.01 * i,
      -0.229,
      0.012,
      -0.164 + 0.01 * i,
      -0.269 - rand() * 0.011,
      0.013
    )
}
function purifier(p) {
  const g = group(p, 8.316, 0, 6.236, 0.124)
  round(g, white, 0, 0.29, 0, 0.285, 0.573, 0.289, 0.022)
  cyl(g, 0x646468, 0, 0.577, 0, 0.121, 0.004, 46)
  for (let i = 0; i < 60; i++) {
    let a = (i * pi) / 30
    box(g, white, 0.081 * Math.sin(a), 0.581, 0.081 * Math.cos(a), 0.005, 0.006, 0.083, a)
  }
  cyl(g, white, 0, 0.585, 0, 0.041, 0.006, 32)
  block(8.316, 6.236, 0.29, 0.29)
}
export function pantry(p) {
  counter(p, -0.551, -17.065, 2.37, 3)
  const g = counter(p, 5.71, 5.31, 4.15, 5)
  microwave(g, -1.66)
  microwave(g, 1.516, true)
  round(g, ceramic, -1.241, 0.14, 0.29, 0.299, 0.28, 0.305, 0.052)
  round(g, 0x858282, -1.241, 0.28, 0.29, 0.294, 0.056, 0.307, 0.026)
  coffee(g, -0.906, true)
  coffee(g, -0.556, false)
  plane(g, label, -0.528, 0.525, 0.017, 0.36, 0.089)
  plane(g, label, -0.726, 0.681, 0.017, 0.376, 0.097)
  for (let i = 0; i < 3; i++) {
    cable(g, trim, 0.006, [
      [-1.067, 0.34, 0.027],
      [-1.05, 0.154, 0.121],
      [-0.836, 0.014, 0.108],
      [-0.58 + i * 0.055, 0.073, 0.134]
    ])
  }
  box(g, inox, 0.341, 0.004, 0.311, 1.04, 0.013, 0.446)
  box(g, 0x494848, 0.013, 0.012, 0.321, 0.319, 0.005, 0.394)
  box(g, 0x5e5b58, 0.532, 0.013, 0.321, 0.506, 0.004, 0.351)
  cable(g, chrome, 0.016, [
    [0.54, 0, 0.084],
    [0.54, 0.24, 0.084],
    [0.54, 0.304, 0.169],
    [0.54, 0.265, 0.299],
    [0.54, 0.207, 0.3]
  ])
  cyl(g, chrome, 0.54, 0.064, 0.084, 0.028, 0.126)
  rod(g, chrome, 0.009, 0.54, 0.123, 0.084, 0.437, 0.16, 0.084)
  cyl(g, 0x639b46, -1.984, 0.096, 0.417, 0.049, 0.19)
  cyl(g, white, -1.984, 0.205, 0.417, 0.031, 0.044)
  round(g, 0xf4e1b8, -1.897, 0.02, 0.524, 0.117, 0.035, 0.075)
  const trash = group(p, 6.092, 0, 3.034)
  cyl(trash, 0x80bfa6, 0, 0.139, 0, 0.144, 0.274, 28, 0.723)
  cyl(trash, 0x365a53, 0, 0.279, 0, 0.131, 0.006, 28)
  for (let i = 0; i < 7; i++) cyl(trash, 0xe9e5d7, 0, 0.02 + i * 0.014, 0, 0.107 + i * 0.002, 0.004, 24)
  block(6.092, 3.034, 0, 0, 0.15)
  cooler(p, 5.966, 7.628)
  cooler(p, 5.966, 8.011)
  const fridge = group(p, 6.012, 0, 8.567, half)
  round(fridge, 0xe4dfd0, 0, 0.56, 0, 0.481, 1.113, 0.476, 0.05)
  round(fridge, 0xece6d7, 0, 0.35, 0.226, 0.479, 0.677, 0.084, 0.037)
  round(fridge, 0xefeada, 0, 0.901, 0.226, 0.479, 0.409, 0.084, 0.037)
  box(fridge, 0x578ab6, 0.165, 0.947, 0.269, 0.067, 0.135, 0.005)
  block(5.994, 8.123, 0.582, 1.441)
  pantryDoor(p)
  purifier(p)
  for (let i = 0; i < 3; i++) {
    let a = group(p, 6.256 + 0.489 * i, 0.178, 10.067, pi + 0.047 * rand())
    cyl(a, trim, 0, 0.011, 0, 0.102, 0.022, 16)
    rod(a, trim, 0.023, 0, 0.02, 0, 0, 0.225, 0)
    box(a, black, 0, 0.243, 0, 0.432, 0.265, 0.036)
    box(a, paint(0x101a21, 0.23, 0.27), 0, 0.249, 0.02, 0.408, 0.231, 0.006)
  }
  ledge(p)
}
