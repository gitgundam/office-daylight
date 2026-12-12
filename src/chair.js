import * as THREE from 'three'

// Mould dimensions in mm. Each design is built once and shared by all its copies.
const tau = 2 * Math.PI
const { sin, cos, abs, pow, sign } = Math
const round = (x, p) => sign(x) * pow(abs(x), p)
const poly = (color, roughness, extra) =>
  new THREE.MeshStandardMaterial({ color, roughness, vertexColors: true, ...extra })

// Physical thread pitches are held constant across the seat and the jackets.
// Pre-filter the fibre pattern, including its transparency, before minification.
function swatch(size, pixel) {
  let state = 881
  const noise = () => ((state = (Math.imul(1664525, state) + 1013904223) | 0) >>> 0) / 4294967296
  const data = new Uint8ClampedArray(size * size * 4)
  for (let y = 0, i = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [level, alpha = 255] = pixel(x, y, noise)
      data[i++] = level
      data[i++] = level
      data[i++] = level
      data[i++] = alpha
    }
  const texture = new THREE.DataTexture(new Uint8Array(data.buffer), size, size)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.generateMipmaps = true
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

const nylon = swatch(128, (x, y, noise) => [
  54 + 109 * noise() + 41 * noise() + 16 * sin(x * 1.8 + y * 0.42)
])
const cloth = swatch(256, (x, y, noise) => {
  const warp = sin((tau * (x + 0.32 * sin((tau * y) / 8))) / 4)
  const weft = sin((tau * (y + 0.4 * cos((tau * x) / 8))) / 4)
  const twill = 0.5 + 0.5 * cos((tau * (x + y)) / 12)
  return [196 + 46 * (warp * twill + weft * (1 - twill)) + 35 * (noise() - 0.5)]
})
const polymer = poly(0x34353b, 0.45, { bumpMap: nylon, bumpScale: 0.00013 })
const trim = poly(0x17191d, 0.51)
const steel = poly(0xcbd1d7, 0.21, { metalness: 0.83 })
const upholstery = poly(0x282a32, 0.85, { map: cloth, bumpMap: cloth, bumpScale: 0.00052 })
upholstery.userData.nylon = true
const piping = poly(0x18181f, 0.76)

// Black tensioned webbing. Most of the apparent transparency in a backlit
// chair comes from the luminance of the window behind it. The two models
// use different knits, each with a denser selvedge against the rim.
const weave = (porosity) =>
  swatch(512, (x, y, noise) => {
    const warp = 0.5 + 0.5 * sin((tau * (x + 0.33 * sin((tau * y) / 8))) / 4)
    const weft = 0.5 + 0.5 * cos((tau * (y + 0.28 * cos((tau * x) / 8))) / 4)
    const body = Math.max(warp, weft)
    const hole = Math.max(0, 1 - body * 3)
    const edge = Math.min(1, Math.min(x, 511 - x, y, 511 - y) / 45)
    return [(110 + 117 * body + 28 * (noise() - 0.5)) * (0.33 + 0.67 * edge), 255 - porosity * edge * hole]
  })
const woven = weave(81)
const mesh = poly(0x2b2c37, 0.7, {
  map: woven,
  bumpMap: woven,
  bumpScale: 0.00038,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.996,
  depthWrite: false
})
mesh.userData.woven = true
const tallMesh = mesh.clone()
tallMesh.map = tallMesh.bumpMap = weave(40)
tallMesh.opacity = 0.998
mesh.forceSinglePass = tallMesh.forceSinglePass = true

// Parametric patches for contiguous mouldings, fabric and curved rims. Parts of
// the same finish share a buffer so the row only needs a few distinct meshes.
class Parts {
  batches = new Map()

  patch(material, segments, rows, point, loop = false, close = false, uv = null) {
    if (!this.batches.has(material)) this.batches.set(material, { p: [], t: [], c: [], indices: [] })
    const { p, t, c, indices } = this.batches.get(material)
    const base = p.length / 3,
      w = loop ? segments : segments + 1
    const h = close ? rows : rows + 1
    for (let j = 0; j < h; ++j) {
      for (let i = 0; i < w; ++i) {
        const u = i / segments,
          v = j / rows
        const [x, y, z, ao = 1] = point(u, v, i, j)
        p.push(x * 0.001, y * 0.001, z * 0.001)
        c.push(ao, ao, ao)
        if (uv) t.push(...uv(u, v, i, j))
        else t.push(u, v)
      }
    }
    for (let j = 0; j < rows; ++j) {
      for (let i = 0; i < segments; ++i) {
        const a = base + j * w,
          b = base + ((j + 1) % h) * w,
          k = (i + 1) % w
        indices.push(a + i, a + k, b + i, a + k, b + k, b + i)
      }
    }
  }

  // Sweep a rounded rectangular section around a sequence of [x,y,z,rx,ry].
  rail(material, path, axis = [1, 0, 0], closed = false, n = 8, p = 0.58) {
    const size = path.length
    const edges = path.map(([x, y, z, w, h], i) => {
      const prev = path[i === 0 ? (closed ? size - 1 : 0) : i - 1]
      const next = path[i === size - 1 ? (closed ? 0 : i) : i + 1]
      const d = new THREE.Vector3(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]).normalize()
      const b = d
        .clone()
        .cross(new THREE.Vector3(...axis))
        .normalize()
      const a = b.clone().cross(d)
      return { x, y, z, a: a.multiplyScalar(w), b: b.multiplyScalar(h) }
    })
    if (!closed) {
      const end = ({ x, y, z }) => ({ x, y, z, a: new THREE.Vector3(), b: new THREE.Vector3() })
      edges.push(end(edges[size - 1]))
      edges.unshift(end(edges[0]))
    }
    let length = 0
    const offsets = edges.map((edge, i) => {
      if (i) {
        const a = edges[i - 1]
        length += Math.hypot(edge.x - a.x, edge.y - a.y, edge.z - a.z)
      }
      return length / 82
    })
    this.patch(
      material,
      n,
      closed ? size : size + 1,
      (u, v, i, j) => {
        const { x, y, z, a, b } = edges[j]
        const c = round(cos(tau * (u + 0.5 / n)), p),
          s = round(sin(tau * (u + 0.5 / n)), p)
        return [x + a.x * c + b.x * s, y + a.y * c + b.y * s, z + a.z * c + b.z * s]
      },
      true,
      closed,
      (u, v, i, j) => [u * 1.15, offsets[j]]
    )
  }

  lathe(material, profile, n = 12) {
    this.patch(
      material,
      n,
      profile.length - 1,
      (u, v, i, j) => {
        const [r, y] = profile[j]
        return [r * sin(tau * u), y, r * cos(tau * u)]
      },
      true
    )
  }

  finish() {
    const group = new THREE.Group()
    for (const [finish, { p, t, c, indices }] of this.batches) {
      const shape = new THREE.BufferGeometry()
      shape.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
      shape.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2))
      shape.setAttribute('color', new THREE.Float32BufferAttribute(c, 3))
      shape.setIndex(indices)
      shape.computeVertexNormals()
      group.add(new THREE.Mesh(shape, finish))
    }
    return group
  }
}

function base() {
  const parts = new Parts()
  for (let k = 0; k < 5; ++k) {
    const a = (k * tau) / 5,
      b = a + sin(31.7 * (k + 1)) * 2.6
    const x = sin(a),
      z = cos(a)
    const axle = (dx, y, dz) => [
      x * 314 + cos(b) * dx + sin(b) * dz,
      y,
      z * 314 - sin(b) * dx + cos(b) * dz
    ]
    // Recessed hubs, rounded black rubber shoulders, and a trailing fork.
    // Each side is profiled from the outside face back to the central pivot.
    for (const d of [-1, 1]) {
      const profile = [
        [17, 0],
        [15, 13],
        [18, 20],
        [15, 26],
        [6, 26],
        [3, 23],
        [3, 0]
      ]
      if (d === 1) profile.reverse()
      parts.patch(
        trim,
        10,
        profile.length - 1,
        (u, v, i, j) => {
          const [dx, r] = profile[j]
          return [
            ...axle(d * dx, 26 + r * sin(tau * (u + 0.05)), 16 - r * cos(tau * (u + 0.05))),
            0.69 + 0.31 * Math.min(1, r / 20)
          ]
        },
        true
      )
    }
    parts.rail(
      polymer,
      [
        [...axle(0, 25, 15), 5, 8],
        [...axle(0, 39, 3), 12, 12],
        [...axle(0, 53, -2), 14, 14],
        [...axle(0, 70, 0), 12, 12]
      ],
      [cos(b), 0, -sin(b)],
      false,
      8
    )
    parts.rail(
      polymer,
      [
        [0, 125, 0, 26, 22],
        [x * 54, 121, z * 54, 25, 21],
        [x * 108, 109, z * 108, 22, 18],
        [x * 185, 95, z * 185, 20, 16],
        [x * 260, 87, z * 260, 18, 14],
        [x * 307, 84, z * 307, 17, 14],
        [x * 322, 80, z * 322, 16, 14],
        [x * 328, 69, z * 328, 14, 12]
      ],
      [z, 0, -x],
      false,
      8,
      0.38
    )
  }
  parts.lathe(polymer, [
    [0, 94],
    [46, 94],
    [46, 134],
    [43, 143],
    [39, 145],
    [37, 150],
    [36, 208],
    [33, 211],
    [31, 211],
    [31, 244],
    [29, 247],
    [0, 247]
  ])
  parts.lathe(trim, [
    [31, 241],
    [32, 242],
    [32, 249],
    [24, 250],
    [24, 253],
    [20, 253]
  ])
  parts.lathe(steel, [
    [19, 249],
    [19, 350]
  ])
  return parts.finish()
}

function cushion(s, high) {
  s.lathe(trim, [
    [0, 318],
    [41, 318],
    [49, 333],
    [48, 368],
    [0, 369]
  ])
  s.rail(trim, [
    [0, 355, -120, 86, 11],
    [0, 351, -75, 102, 25],
    [0, 355, 123, 90, 24],
    [0, 368, 203, 62, 11]
  ])
  // The foam compresses under the sit bones and rolls down at the front.
  // Project the cloth over the sculpted cushion to avoid a pinched UV pole.
  const rim = (u, r) => {
    const x = round(sin(u * tau), 0.59) * r,
      z = round(cos(u * tau), 0.65) * r
    return [x, z]
  }
  const ring = (mat, profile) =>
    s.patch(
      mat,
      36,
      profile.length - 1,
      (u, v, i, j) => {
        const [r, h, shade] = profile[j],
          [x, z] = rim(u, r)
        const dip = Math.exp(-8 * (abs(x) - 0.35) ** 2 - 5 * (z - 0.18) ** 2)
        const lift = x * x * 19 - 16 * pow(Math.max(0, -z), 4) + 8 * z - dip * 7
        return [246 * x * (1 - z * 0.066), h + lift, 238 * z - 12, shade - 0.1 * Math.max(z, 0)]
      },
      true,
      false,
      (u, v, i, j) => {
        const [r, h] = profile[j]
        const [x, z] = rim(u, r + Math.max(0, 438 - h) / 185)
        return [x * 2.2, z * 2.2]
      }
    )
  ring(polymer, [
    [0, 361, 0.55],
    [0.73, 372, 0.59],
    [0.95, 386, 0.71],
    [0.97, 399, 0.64],
    [0.94, 406, 0.45]
  ])
  ring(upholstery, [
    [0.85, 392, 0.4],
    [0.963, 398, 0.59],
    [0.997, 415, 0.78],
    [1, 432, 0.88],
    [0.993, 440, 0.72],
    [0.986, 446, 0.96],
    [0.945, 459, 1],
    [0.86, 466, 1],
    [0.72, 469, 1],
    [0.49, 467, 0.97],
    [0.24, 464, 0.94],
    [0, 464, 0.91]
  ])
  ring(piping, [
    [0.995, 437, 0.88],
    [1.002, 438, 0.99],
    [0.999, 441, 1],
    [0.99, 442, 0.78]
  ])
  // Height lever and paddle.
  s.rail(
    polymer,
    [
      [57, 350, -45, 5, 5],
      [160, 334, -63, 5, 5],
      [192, 335, -68, 5, 5],
      [204, 338, -71, 16, 6],
      [248, 349, -80, 18, 6]
    ],
    [0, 0, 1]
  )
  for (const d of [-1, 1]) {
    const arm = (points) => points.map(([x, ...p]) => [x * d, ...p])
    if (high) {
      s.rail(
        polymer,
        arm([
          [157, 383, 35, 34, 11],
          [238, 402, 35, 32, 12],
          [263, 421, 35, 25, 17],
          [269, 455, 35, 23, 17],
          [269, 574, 29, 22, 16]
        ]),
        [0, 0, 1]
      )
      s.rail(
        trim,
        arm([
          [269, 538, 28, 20, 13],
          [269, 665, 22, 19, 13]
        ]),
        [0, 0, 1]
      )
      s.rail(
        polymer,
        arm([
          [269, 662, -131, 22, 8],
          [269, 665, -113, 33, 16],
          [269, 669, 22, 39, 16],
          [269, 662, 131, 34, 15],
          [269, 660, 146, 24, 8]
        ])
      )
    } else {
      // A single continuous loop from under the pan to the lumbar shell.
      s.rail(
        polymer,
        arm([
          [178, 380, 95, 25, 14],
          [226, 394, 102, 21, 15],
          [249, 411, 96, 17, 15],
          [259, 436, 74, 16, 12],
          [265, 519, -21, 18, 8],
          [268, 594, -112, 20, 8],
          [268, 610, -124, 22, 8],
          [268, 623, -128, 24, 9],
          [268, 639, -124, 25, 9],
          [268, 649, -111, 26, 10],
          [268, 652, -90, 27, 10],
          [267, 653, -14, 28, 10],
          [264, 651, 76, 28, 10],
          [260, 653, 126, 26, 10],
          [252, 661, 159, 23, 11],
          [237, 673, 182, 20, 13],
          [209, 686, 197, 18, 16]
        ]),
        [1, 0, 0],
        false,
        8,
        0.38
      )
    }
  }
}

// Pattern the frame directly from the mesh boundary. The side rails bow forward
// with the lumbar region, the crown curves around the shoulders.
function panel(s, point, rim, nu = 14, nv = 12, standard = false) {
  s.patch(standard ? mesh : tallMesh, nu, nv, point, false, false, (u, v) => [u, v])
  const rail = [],
    piping = []
  const part = (u, v) => {
    const [x, y, z] = point(u, v)
    const top = v * v * v,
      side = pow(u * 2 - 1, 4)
    // The continuous moulding encloses the attachment spline. Its face gets
    // wider at the crown and along the lower side attachment points.
    const face = standard ? 17 + 10 * top + 4 * side * (1 - v) : rim
    const depth = standard ? 15 + 3 * side : rim * 1.07
    rail.push([x, y, z, depth, face])
    if (standard) piping.push([x, y, z + depth - 0.2, 1.6, 2.1])
  }
  for (let i = 0; i < nu; i++) part(i / nu, 0)
  for (let i = 0; i < nv; i++) part(1, i / nv)
  for (let i = 0; i < nu; i++) part(1 - i / nu, 1)
  for (let i = 0; i < nv; i++) part(0, 1 - i / nv)
  s.rail(polymer, rail, [0, 0, 1], true, 8, 0.38)
  if (standard) s.rail(trim, piping, [0, 0, 1], true, 4, 0.66)
}

function standardBack(s, low) {
  panel(
    s,
    (u, v) => {
      const x = u * 2 - 1,
        corner = pow(x, 6),
        top = pow(v, 7),
        bottom = pow(1 - v, 7)
      const width = 189 + 24 * v + 17 * sin(v * 2.45) - 56 * top - 32 * bottom
      const height = 515 + v * (low ? 456 : 493) - v * (corner * 38 + x * x * 17) + (1 - v) * corner * 27
      const z = 241 + 63 * v - 32 * sin(v * 3.86) - (43 + 15 * sin(v * 3.2)) * x * x
      return [x * width, height, z]
    },
    15,
    14,
    14,
    true
  )
  const bridge = []
  for (let i = -7; i <= 7; ++i) {
    const t = i / 7
    bridge.push([210 * t, 667 + 22 * t * t, 269 - 84 * t * t, 17 - 5 * t * t, 15])
  }
  s.rail(polymer, bridge, [0, 1, 0], false, 8, 0.42)
  // A flexible lumbar cradle behind the knit, with recessed side fasteners.
  s.rail(trim, [
    [0, 598, 237, 87, 12],
    [0, 626, 234, 134, 17],
    [0, 659, 239, 145, 22],
    [0, 675, 239, 138, 20],
    [0, 695, 235, 99, 14]
  ])
  for (const d of [-1, 1]) {
    s.rail(
      polymer,
      [
        [162 * d, 373, 62, 24, 17],
        [234 * d, 402, 85, 24, 16],
        [249 * d, 420, 122, 18, 17],
        [245 * d, 428, 175, 16, 14],
        [228 * d, 445, 219, 16, 13],
        [210 * d, 481, 233, 17, 15],
        [196 * d, 516, 226, 17, 16],
        [188 * d, 552, 202, 16, 17],
        [192 * d, 601, 180, 15, 19],
        [205 * d, 680, 178, 16, 22]
      ],
      [1, 0, 0],
      false,
      8,
      0.45
    )
    s.rail(
      trim,
      [
        [214 * d, 666, 185, 9, 9],
        [224 * d, 666, 185, 9, 9]
      ],
      [0, 1, 0],
      false,
      8,
      1
    )
  }
  s.rail(
    polymer,
    [
      [-220, 456, 217, 17, 14],
      [-189, 446, 242, 18, 15],
      [-121, 440, 262, 19, 16],
      [0, 436, 269, 20, 16],
      [121, 440, 262, 19, 16],
      [189, 446, 242, 18, 15],
      [220, 456, 217, 17, 14]
    ],
    [0, 1, 0],
    false,
    8,
    0.45
  )
}

function highBack(s) {
  panel(
    s,
    (u, v) => {
      const x = u * 2 - 1,
        f = x * x
      return [
        x * (191 + 57 * v - 42 * pow(v, 8) - 46 * pow(1 - v, 6)),
        711 + 308 * v + f * (48 - 55 * v) + f * f * f * (22 - 45 * v),
        262 + 74 * v - 54 * f - 12 * sin(v * 3.5)
      ]
    },
    14,
    12,
    10
  )
  panel(
    s,
    (u, v) => {
      const x = u * 2 - 1,
        f = x * x
      return [
        x * (156 + 41 * v + 20 * sin(v * 3.5)),
        504 + 161 * v + 52 * f + f * f * f * (16 - 31 * v),
        242 - 46 * sin(v * 2.9) - 37 * f
      ]
    },
    11,
    10,
    6
  )
  panel(
    s,
    (u, v) => {
      const x = u * 2 - 1
      return [
        x * (156 - 17 * v + 10 * sin(v * 3.2) - 16 * pow(1 - v, 6)),
        1062 + 168 * v + (17 - 32 * v) * pow(x, 6) - 6 * x * x,
        311 + 17 * sin(v * 2.9) - 33 * x * x
      ]
    },
    14,
    12,
    8
  )
  s.rail(polymer, [
    [0, 367, 44, 62, 14],
    [0, 364, 195, 63, 16],
    [0, 378, 251, 58, 17],
    [0, 405, 291, 54, 19],
    [0, 462, 319, 51, 21],
    [0, 544, 327, 50, 23],
    [0, 703, 302, 38, 22],
    [0, 739, 281, 32, 21],
    [0, 748, 254, 31, 17]
  ])
  s.rail(steel, [
    [0, 483, 343, 23, 6],
    [0, 535, 350, 22, 7],
    [0, 679, 331, 18, 7],
    [0, 704, 322, 20, 7]
  ])
  s.rail(polymer, [
    [0, 1008, 355, 34, 24],
    [0, 1053, 368, 27, 22],
    [0, 1147, 363, 24, 22]
  ])
  s.rail(trim, [
    [0, 1140, 365, 23, 21],
    [0, 1154, 326, 24, 16]
  ])
  for (const d of [-1, 1]) {
    s.rail(
      polymer,
      [
        [0, 437, 313, 20, 17],
        [119 * d, 461, 296, 18, 15],
        [181 * d, 510, 262, 16, 15],
        [192 * d, 552, 217, 15, 15],
        [183 * d, 615, 179, 14, 15]
      ],
      [0, 1, 0]
    )
    s.rail(
      trim,
      [
        [0, 621, 304, 17, 18],
        [108 * d, 635, 279, 15, 16],
        [177 * d, 691, 223, 14, 15],
        [175 * d, 744, 217, 14, 15],
        [145 * d, 779, 209, 14, 15]
      ],
      [0, 1, 0]
    )
  }
}

const coatFinishes = [0x1c2535, 0x182444, 0x292731, 0xe4d7c3, 0x484e58, 0x25252a, 0xaeaeb1, 0x8c3542].map(
  (c) => poly(c, 0.79, { side: THREE.DoubleSide, map: cloth, bumpMap: cloth, bumpScale: 0.00028 })
)

for (const finish of coatFinishes) finish.userData.nylon = true

function coat(style) {
  const s = new Parts()
  const material = coatFinishes[style]
  const hem = [304, 493, 425, 484, 316, 365][style]
  const slip = [0, 0.18, -0.15, 0.08, -0.14, 0.05][style]
  // Cloth runs in one continuous piece over the curved top of the chair. The
  // creases fan out below the shoulders and gather at the hanging edges.
  const drape = (towel) => {
    const width = towel ? 118 : 252
    const path = [
      [158, 743],
      [161, 777],
      [166, 808],
      [177, 870],
      [200, 934],
      [234, 996],
      [269, 1038],
      [302, 1057],
      [330, 1062],
      [354, 1056],
      [376, 1034],
      [381, 998],
      [379, 953]
    ]
    for (let j = 1; j <= 10; ++j) {
      const t = j / 10
      path.push([378 - 26 * t + 10 * sin(t * 4.1), 953 + (hem - 953) * t])
    }
    const pt = (u, v, i, j) => {
      const f = u * 2 - 1,
        [z, y] = path[j]
      const fall = Math.max(0, (j - 9) / 13)
      const phase =
        style + f * (towel ? 10 : 17) + 1.4 * sin(f * 4 + v * 6) + 0.57 * sin(v * 12 - f * 3 + style)
      const ripple =
        sin(phase) +
        0.39 * sin(2.2 * phase + v * 4) +
        0.25 * cos(34 * v + 7 * f) +
        0.1 * sin(61 * v + 10 * f)
      const fold = (4 + fall * (towel ? 10 : 17) + 4 * f * f) * ripple
      const x =
        f * width * (1 + fall * 0.066 - 0.2 * pow(1 - v, 2)) +
        slip * (y - 1028) * 0.23 +
        (towel ? -20 + 38 * fall : 0)
      const edge = x / 250
      const lift = towel ? 12 + (178 + 123 * f + 76 * f * f) * fall : 0
      const dy =
        lift -
        15 * edge * edge -
        35 * pow(edge, 6) * (1 - fall) +
        slip * x * (0.13 + 0.87 * fall) +
        21 * sin(8 * f + style) * fall
      const dz = -41 * edge * edge + (j > 7 ? 1 : -1) * (fold + (towel ? (j <= 8 ? 21 : 46) : 0))
      return [x, y + dy + sin(f * 17) * 3, z + dz, 0.8 + 0.19 * Math.tanh(ripple)]
    }
    s.patch(
      towel ? coatFinishes[6] : material,
      towel ? 18 : 28,
      path.length - 1,
      pt,
      false,
      false,
      (u, v) => [u * (towel ? 2 : 4.5), v * 8]
    )
    if (!towel) {
      // Sew the two sides at the shoulders and round them onto the sleeves.
      for (const edge of [0, 1]) {
        s.patch(material, 5, 8, (u, v, i, j) => {
          const a = pt(edge, j / 22, 0, j),
            b = pt(edge, (16 - j) / 22, 0, 16 - j)
          return [
            a[0] + u * (b[0] - a[0]) + (edge * 2 - 1) * sin(Math.PI * u) * 13 * (1 - v),
            a[1] + u * (b[1] - a[1]) + 7 * sin(v * 5 + u * 7),
            a[2] + u * (b[2] - a[2])
          ]
        })
      }
    }
  }
  drape(false)
  // Loose sleeves with puckered cuffs.
  for (const d of [-1, 1]) {
    const reach = 1067 - hem + d * 27
    const sleeve = (u, v) => {
      const t = tau * u + 0.43 * sin(v * 3 + style)
      const cuff = v >= 0.911 ? 0.84 : 1
      const r =
        (64 - v * 18 + sin(v * 22 + t * 2 + style) * 5 + cos(4 * t - 8 * v) * 7) *
        cuff *
        (1 - pow(1 - v, 24))
      const y = 1030 - reach * v + d * slip * 141 * v + r * cos(t) * 0.3
      return [
        d * (233 + 49 * sin(v * 2.5 + d * slip * 2.6) - 23 * v) +
          r * cos(t) * 0.79 +
          slip * (y - 1028) * 0.23,
        y - 19 * pow(1 - v, 14) * (1 + d * cos(t)),
        262 + r * sin(t) + 45 * sin(v * 1.8) + 22 * sin(4.2 * v + d * 2 + style),
        0.8 + 0.15 * cos(2 * t + v * 4)
      ]
    }
    s.patch(
      material,
      12,
      16,
      (u, v) => sleeve(u, v * 0.91),
      true,
      false,
      (u, v) => [u * 2.5, v * 6]
    )
    s.patch(style === 1 ? coatFinishes[7] : material, 12, 1, (u, v) => sleeve(u, 0.91 + 0.018 * v), true)
    s.patch(material, 12, 2, (u, v) => sleeve(u, 0.928 + 0.072 * v), true)
  }
  if (style === 0) drape(true)
  return s.finish()
}

// A jacket folded over the chair, empty of a wearer. Its centre line follows
// the backrest onto the seat and down the other side. Each sewn channel is
// inflated away from that centre line and pinched again at the next seam.
const ripstop = swatch(512, (x, y, noise) => {
  const u = (tau * x) / 512,
    v = (tau * y) / 512
  const tension = sin(3 * u + v) * 0.44 + cos(2 * v - u) * 0.46
  const ridge = sin(6 * u + 4 * v + 3 * tension) + 0.41 * cos(5 * u - 9 * v + 2 * sin(u + v))
  const seam = Math.exp(-ridge * ridge * 15)
  const bias = sin(17 * u + 9 * v + 6 * tension)
  const wrinkle = sin(13 * v - 5 * u + 4 * tension) + 0.42 * cos(25 * u + 12 * v)
  const lint = 13 * (noise() - 0.5) + 7 * cos((x * tau) / 4) + 10 * cos((y * tau) / 4)
  return [202 + 19 * ridge - 37 * seam + 14 * wrinkle + 9 * bias + lint]
})
const shell = poly(0x363841, 0.53, {
  map: ripstop,
  bumpMap: ripstop,
  bumpScale: 0.00134,
  side: THREE.DoubleSide
})
shell.userData.nylon = true
const lining = poly(0x191b23, 0.75, {
  map: cloth,
  bumpMap: cloth,
  bumpScale: 0.00028,
  side: THREE.DoubleSide
})
const zipper = poly(0x50545d, 0.42, { metalness: 0.46 })

function puffer() {
  const s = new Parts()
  const spline = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)))
  const spine = spline([
    [5, 687, 156],
    [0, 789, 150],
    [0, 902, 173],
    [-4, 997, 211],
    [-6, 1047, 272],
    [-10, 1061, 345],
    [-9, 988, 380],
    [-6, 892, 375],
    [0, 796, 364],
    [10, 704, 354],
    [24, 603, 344],
    [27, 501, 340],
    [23, 402, 323]
  ])
  const panels = spine.points.length - 1
  const air = (q) => pow(abs(sin(Math.PI * q)), 0.5)
  const layer = (u, v) => {
    const p = spine.getPoint(v),
      t = spine.getTangent(v),
      f = u * 2 - 1
    const front = Math.max(0, 1 - v * 2.5),
      fall = Math.max(0, v * 2 - 1)
    const puff = air(v * panels)
    const creases = sin(16 * f + 8 * v) + 0.61 * cos(31 * f + 3 * sin(v * 7)) + 0.45 * sin(f * 10 - v * 42)
    const fullness = (13 - 4 * f * f) * puff + (4 + 6 * fall) * creases + 1.5 * sin(v * 154 + 7 * f)
    const x = p.x + f * (254 - 51 * front + 12 * fall + 8 * sin(v * 9 + u * 2)) - 5 * sin(v * 17 + 9 * u)
    const y =
      p.y + t.z * fullness - 38 * f * f - 32 * pow(f, 6) * (1 - fall) + 29 * f + 11 * sin(f * 6 + v * 11)
    const z = p.z - t.y * fullness - 43 * f * f + 7 * sin(12 * f + 5 * v) + 15 * f
    return [x, y, z, (0.62 + 0.38 * puff) * (0.94 - 0.11 * abs(f)) * (0.93 + 0.05 * cos(2.7 * creases))]
  }
  s.patch(shell, 36, panels * 6, layer, false, false, (u, v) => [u * 1.8, v * 3.7])

  // The rolled hem and the narrow opening of the folded front.
  const hem = []
  for (let i = 0; i <= 36; i++) hem.push([...layer(i / 36, 1).slice(0, 3), 4, 5])
  s.rail(lining, hem, [0, 0, 1], false, 6)
  for (const d of [-1, 1]) {
    const edge = []
    for (let j = 0; j < 24; j++) {
      const [x, y, z] = layer(0.5 + d * 0.018 * (1.4 - j / 24), j / (panels * 6))
      edge.push([x, y, z - 3, 3, 2.2])
    }
    s.rail(lining, edge, [1, 0, 0], false, 5)
    // Close the shoulder seam between the two hanging sides.
    s.patch(shell, 8, 28, (u, v, i, j) => {
      const a = layer(d < 0 ? 0 : 1, j / 72),
        b = layer(d < 0 ? 0 : 1, (56 - j) / 72)
      const pull = sin(u * Math.PI)
      return [
        a[0] + u * (b[0] - a[0]) + d * pull * (28 + 6 * sin(v * 27 + 3 * u)) * (1 - v ** 5),
        a[1] + u * (b[1] - a[1]) + pull * 7 * sin(v * 13) * (1 - v),
        a[2] + u * (b[2] - a[2]),
        0.64
      ]
    })
    // One sleeve is caught over the arm, the other drops straight down.
    const curve = spline(
      d > 0
        ? [
            [210, 1024, 254],
            [245, 997, 241],
            [269, 924, 216],
            [278, 845, 208],
            [295, 732, 198],
            [304, 645, 192],
            [304, 565, 223],
            [290, 501, 242],
            [282, 420, 262]
          ]
        : [
            [-177, 986, 290],
            [-226, 955, 274],
            [-260, 898, 239],
            [-274, 829, 202],
            [-271, 758, 155],
            [-245, 704, 87],
            [-185, 682, 52],
            [-119, 643, 62],
            [-81, 570, 62],
            [-39, 493, 26]
          ]
    )
    const bands = curve.points.length - 1
    const sleeve = (u, v, cuff = false) => {
      const p = curve.getPoint(v),
        t = curve.getTangent(v)
      const a = new THREE.Vector3(1, 0, 0).cross(t).normalize()
      const b = t.clone().cross(a)
      const angle = tau * u + 0.65 * sin(v * 3.2 + d)
      // The empty sleeves flatten against the sides and crease at the elbows.
      const puff = cuff ? 0.35 : air(v * bands)
      const bend = sin(angle * 2 + v * 17 + 0.35 * sin(v * 12 + d))
      const fold = sin(angle * 3 + 7 * v + 1.25 * bend) + 0.6 * cos(5 * angle - 9 * v)
      const pleat = Math.exp(-7 * (bend + 0.25) ** 2)
      const spread = 1 - pow(1 - v, 17)
      const r = cuff ? 35 + 3 * sin(5 * angle) : (65 - v * 29 + 4 * puff + 5 * fold - 9 * pleat) * spread
      if (cuff) p.addScaledVector(t, 25)
      p.addScaledVector(a, cos(angle) * r * (1.52 - 0.41 * v))
      p.addScaledVector(
        b,
        sin(angle) * r * (0.45 + 0.1 * sin(9 * v - d)) +
          7 * bend * spread +
          4 * sin(4 * angle + v * 7) * spread
      )
      p.addScaledVector(t, (9 * bend + 4 * fold + 16 * sin(v * 15 + angle)) * spread)
      if (v < 0.38) {
        const edge = Math.max(0, 1 - v / 0.38)
        const mix = edge * edge * (3 - 2 * edge)
        const shoulderX =
          d * (217 + 425 * v - 660 * v * v + 5 * fold - 5 * pleat) + (7 + 68 * v) * sin(angle) * spread
        const shoulderY = 991 - 528 * v + 23 * d - 15 * cos(angle) + 8 * fold
        const shoulderZ = 246 - (58 + 9 * puff) * cos(angle) * spread - 104 * v
        p.lerp(new THREE.Vector3(shoulderX, shoulderY, shoulderZ), mix)
      }
      return [p.x, p.y, p.z, (0.58 + 0.42 * puff) * (0.95 - 0.27 * pleat + 0.085 * fold)]
    }
    s.patch(
      shell,
      20,
      bands * 7,
      (u, v) => sleeve(u, v),
      true,
      false,
      (u, v) => [u * 1.4, v * 2.8]
    )
    s.patch(lining, 20, 1, (u, v) => sleeve(u, 1, v === 1), true)
  }

  // Crushed hood, partly turned inside out over the collar. The compressed
  // inner layers and the raised bound rim catch different amounts of light.
  const hoodProfile = [
    [0, 0, 1001],
    [122, 68, 977],
    [159, 83, 981],
    [168, 90, 1010],
    [167, 94, 1039],
    [153, 84, 1051],
    [165, 87, 1063],
    [158, 79, 1083],
    [141, 71, 1102],
    [132, 62, 1111],
    [121, 52, 1114],
    [117, 26, 1104],
    [110, 15, 1098],
    [90, 13, 1093],
    [41, 7, 1081],
    [0, 0, 1071]
  ]
  const hood = (u, j) => {
    const [w, h, level] = hoodProfile[j]
    const f = tau * u,
      x = w * cos(f),
      z = h * sin(f)
    const roll = 9 * sin(3 * f + 0.5 * j) + 5 * sin(5 * f - 0.29 * j)
    if (j === 0 || j === 15) return [-39, level - 26, 378, 0.33]
    return [
      -45 + x * 1.18 - 13 * sin(f) + roll,
      level - 0.58 * z + 0.16 * x + 1.05 * roll + 11 * cos(f * 2 - 0.7) - 29,
      390 + z * 0.76 + 0.12 * x + 15 * sin(4 * f + 0.3 * j) + roll,
      j > 10 ? 0.46 - 0.045 * (j - 10) : 0.65 + 0.22 * sin(f * 2.4 + j)
    ]
  }
  s.patch(
    shell,
    36,
    10,
    (u, v, i, j) => hood(u, j),
    true,
    false,
    (u, v) => [u * 2.3, v * 0.78]
  )
  s.patch(lining, 36, 5, (u, v, i, j) => hood(u, j + 10), true)
  const binding = []
  for (let i = 0; i < 36; i++) binding.push([...hood(i / 36, 10).slice(0, 3), 3.2, 3.8])
  s.rail(shell, binding, [0, 1, 0], true, 6)
  const cord = [
    [-206, 1050, 391],
    [-210, 1022, 398],
    [-204, 981, 409],
    [-195, 933, 417],
    [-197, 906, 419]
  ]
  s.rail(
    lining,
    cord.map((p) => [...p, 2, 2]),
    [1, 0, 0],
    false,
    6
  )
  s.rail(zipper, [
    [-197, 906, 419, 3, 3],
    [-196, 893, 415, 3, 3]
  ])
  return s.finish()
}

const designs = new Map()
function part(id, make) {
  if (!designs.has(id)) designs.set(id, make())
  return designs.get(id).clone()
}

export function chair(parent, seed = 0) {
  const id = Math.abs(Math.floor(seed))
  const roll = (id * 63 + id * id * 19 + 23) % 101
  // Keep the towel, navy jacket and monitor-end seat in their filmed places.
  let jacket = -1
  if (id === 3) jacket = 0
  else if (id === 4) jacket = 1
  else if (id > 7 && id !== 13 && id !== 14 && roll < 21) jacket = ((id + Math.floor(id / 4)) % 5) + 1
  const high = jacket < 0 && (id === 11 || id === 14 || (id > 14 && (id % 7 === 6 || id % 13 === 5)))
  const low = !high && jacket < 0 && id > 14 && id % 5 === 2
  const foot = part('base', base)
  foot.rotation.y = id * 2.4
  const body = part(high ? 'high' : low ? 'low' : 'standard', () => {
    const parts = new Parts()
    cushion(parts, high)
    if (high) highBack(parts)
    else standardBack(parts, low)
    return parts.finish()
  })
  body.position.y = -0.008 + ((id * 17) % 37) / 1000
  if (jacket >= 0) body.add(part('jacket' + jacket, () => coat(jacket)))
  if (id === 7) body.add(part('quilted', puffer))
  parent.add(foot, body)
}
