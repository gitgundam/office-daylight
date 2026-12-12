import * as T from 'three'
import { walls } from './walls.js'
import { ceiling } from './ceiling.js'
import { facade } from './facade.js'
import { porcelain } from './stone.js'
import { group, box, plane, paint, trim, white, block, rand, pi, half } from './model.js'
import { chair } from './chair.js'
import { desks } from './desks.js'
import { pothos, strelitzia } from './plants.js'
import { pantry } from './pantry.js'

function cabinet(p, z, id) {
  const g = group(p, 2.22, 0, z)
  block(2.22, z, 0.38, 2.52)
  box(g, 0x646361, 0, 0.024, 0, 0.336, 0.048, 2.46)
  box(g, white, 0, 1.135, 0, 0.38, 0.024, 2.52)
  box(g, white, 0, 0.738, 0, 0.373, 0.024, 2.52)
  box(g, white, 0, 0.058, 0, 0.38, 0.024, 2.52)
  for (let u of [-1.25, 0, 1.25]) box(g, white, 0, 0.596, u, 0.371, 1.06, 0.02)
  for (let u of [-0.625, 0.625]) {
    for (let [y, h] of [
      [0.398, 0.653],
      [0.936, 0.37]
    ])
      box(g, white, -0.183, y, u, 0.018, h + 0.017, 1.245)
    box(g, white, 0, 0.395, u, 0.361, 0.019, 1.226)
    box(g, white, 0, 0.934, u, 0.33, 0.373, 0.016)
    if (rand() > 0.27 || id === 0) {
      let w = 0.164 + rand() * 0.1
      for (let j = 0; j < 4; j++)
        box(
          g,
          [0xb3aea3, 0x384557, 0xededdf, 0x91969b][j],
          0.029,
          0.761 + j * 0.019,
          u - 0.31,
          0.27,
          0.019,
          w,
          rand() * 0.08
        )
    }
  }
  for (let side of [-1, 1])
    pothos(group(g, 0, 1.147, side * (0.61 + rand() * 0.2), rand() * pi), id * 2 + (side === 1 ? 1 : 0))
  if (id === 3) {
    const frame = group(g, 0, 1.15, -1.084, half + 0.21)
    box(frame, 0x5e412a, 0, 0.132, 0, 0.21, 0.264, 0.024)
    box(frame, 0xd5b675, 0, 0.132, -0.013, 0.19, 0.245, 0.004)
    for (let i = 0; i < 8; i++)
      box(frame, 0x695338, 0, 0.201 - i * 0.016, -0.015, 0.1 + rand() * 0.05, 0.004, 0.002)
  }
}
function bench(p, x, z, yaw, id, cols = 5) {
  let g = group(p, x, 0, z, yaw)
  desks(g, id, cols)
  block(x, z, yaw ? 1.32 : 1.4 * cols, yaw ? 1.4 * cols : 1.32)
  for (let side of [1, -1])
    for (let j = 0; j < cols; j++) {
      const i = id * 10 + (side > 0 ? 0 : cols) + j
      let dx = (j - (cols - 1) / 2) * 1.4 - side * 0.132 + (rand() - 0.5) * 0.17
      let dz = side * (0.91 + rand() * 0.24)
      if (i === 3) dz = 0.88
      if (i === 65) dz = -1.08

      let tilt = (rand() - 0.5) * (i % 4 === 1 ? 1.54 : 0.69)
      if (id === 6 && side === 1) continue
      if (i === 11) {
        dx = -1.866
        dz = 1.125
        tilt = -0.36
      }
      if (i === 12) {
        dx = 0.044
        dz = 1.017
        tilt = 0.21
      }
      if (i === 13) {
        dx = 1.194
        dz = 1.24
        tilt = 1.233
      }
      if (i === 14) {
        dx = 2.991
        dz = 1.42
        tilt = -0.979
      }
      if (i === 6) {
        dx = -1.216
        dz = -1.109
        tilt = 0.372
      }
      if (i === 7) {
        dx = 0.161
        dz = -0.955
        tilt = -0.32
      }
      if (i === 8) {
        dx = 1.41
        dz = -0.91
        tilt = -0.09
      }
      if (i === 9) {
        dx = 2.9
        dz = -0.881
        tilt = 0.27
      }
      chair(group(g, dx, 0, dz, (side > 0 ? 0 : pi) + tilt), id === 6 ? 2 : i === 11 ? 1 : i)
      block(
        x + dx * Math.cos(yaw) + dz * Math.sin(yaw),
        z + dz * Math.cos(yaw) - dx * Math.sin(yaw),
        0,
        0,
        0.324
      )
    }
}
export function office() {
  const p = new T.Group()
  const tile = porcelain()
  tile.userData.floor = true
  plane(p, tile, 1.28, 0, -7.25, 18.62, 35.32).rotation.x = -half
  facade(p)
  ceiling(p)
  walls(p)
  for (let i = 0; i < 6; i++) {
    let z = -3.66 * i
    cabinet(p, z, i)
    bench(p, 5.91, z, 0, i)
  }
  for (let [i, z] of [1.56, -7.13, -14.32, -19.36].entries()) {
    strelitzia(group(p, 9.946, 0, z), i)
    block(9.946, z, 0, 0, 0.26)
  }
  bench(p, 9.17, 4.68, half, 6, 3)
  bench(p, 2.24, -22.79, half, 7, 2)
  bench(p, 5.38, -22.79, half, 8, 2)
  chair(group(p, 8.235, 0, 9.277, -0.197), 4)
  block(8.235, 9.277, 0, 0, 0.345)
  chair(group(p, 9.395, 0, 9.408, 0.232), 14)
  block(9.395, 9.408, 0, 0, 0.345)
  strelitzia(group(p, 9.89, 0, 7.812), 7)
  block(9.89, 7.812, 0, 0, 0.27)
  pantry(p)
  return p
}
