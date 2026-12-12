import { textures } from './materials.js'
import * as T from 'three'
import { pi, half, box, plane, group, paint, light, random, texture, rod, cyl, block } from './model.js'

const ivory = paint(0xe8e3d7, 0.39, 0.16),
  seam = paint(0x858589, 0.44, 0.35),
  sill = paint(0x949b97, 0.21, 0.29)
const blind = new T.MeshStandardMaterial({
  color: 0x6c6d6e,
  roughness: 0.93,
  emissive: 0x777d7e,
  emissiveIntensity: 0.193,
  side: T.DoubleSide
})
blind.userData.blind = true
const glass = new T.MeshStandardMaterial({
  color: 0x92c5d0,
  transparent: true,
  opacity: 0.065,
  roughness: 0.08,
  metalness: 0.45,
  depthWrite: false,
  side: T.DoubleSide
})
glass.userData.glass = true
// Local positive Z points into the room.
function bays(parent, x, z, angle, w, bottoms, columns = []) {
  const g = group(parent, x, 0, z, angle),
    step = w / bottoms.length
  box(g, sill, 0, 0.077, 0.164, w, 0.154, 0.404)
  box(g, paint(0x858f8b, 0.22, 0.28), 0, 0.166, 0.177, w, 0.024, 0.448)
  box(g, paint(0x524f4d, 0.38), 0, 0.154, 0.371, w, 0.0036, 0.009)
  box(g, 0xbebdb4, 0, 0.197, 0.035, w, 0.038, 0.076)
  box(g, 0x797d79, 0, 0.218, 0.034, w, 0.004, 0.039)
  box(g, 0xe6e5de, 0, 3.366, 0.045, w, 0.39, 0.34)
  plane(g, glass, 0, 1.674, 0.001, w, 3.06)
  for (let i = 0; i <= bottoms.length; i++) {
    let u = i * step - w / 2
    box(g, ivory, u, 1.68, 0.025, 0.136, 3.05, 0.148)
    box(g, 0xc5c2b7, u, 1.68, 0.102, 0.116, 3, 0.008)
    for (let y of [0.62, 1.92, 2.58]) box(g, seam, u, y, 0.107, 0.117, 0.004, 0.003)
    for (let k of [-1, 1]) {
      box(g, 0x878782, u + k * 0.069, 1.68, 0.029, 0.009, 2.98, 0.054)
      box(g, ivory, u + k * 0.061, 1.68, 0.114, 0.008, 2.992, 0.024)
      box(g, 0xb6b5af, u + k * 0.056, 1.687, 0.119, 0.003, 2.98, 0.006)
      // Recessed aluminium side returns block the shallow sun behind the channel.
      box(g, ivory, u + k * 0.064, 1.678, 0.155, 0.011, 2.955, 0.084)
    }
    box(g, ivory, u, 0.246, 0.097, 0.137, 0.115, 0.053)
    box(g, 0x767775, u, 0.312, 0.117, 0.129, 0.005, 0.017)
    if (columns.includes(i)) {
      box(g, 0xf2f1ee, u, 1.74, 0.171, 0.63, 3.48, 0.56)
      box(g, 0x413f40, u, 0.04, 0.176, 0.64, 0.08, 0.562)
      block(
        x + 0.17 * Math.sin(angle) + Math.cos(angle) * u,
        z + 0.17 * Math.cos(angle) - Math.sin(angle) * u,
        0.62,
        0.62
      )
    }
    if (i === bottoms.length) continue
    u += step / 2
    let lo = bottoms[i]
    box(g, ivory, u, 3.128, 0.142, step - 0.05, 0.084, 0.114)
    cyl(g, seam, u, 3.084, 0.147, 0.028, step - 0.14, 12).rotation.z = half
    box(g, blind, u, (lo + 3.09) * 0.5, 0.192, step - 0.157, 3.09 - lo, 0.006)
    box(g, 0xbcbeba, u, lo, 0.194, step - 0.149, 0.021, 0.018)
    // Slim stitched pocket around the aluminium bottom weight.
    box(g, 0x989992, u, lo + 0.016, 0.197, step - 0.157, 0.009, 0.006)
    box(g, 0x7b7c79, u, lo - 0.009, 0.195, step - 0.156, 0.002, 0.018)
    for (let sign of [-1, 1]) box(g, ivory, u + sign * (step / 2 - 0.078), lo, 0.194, 0.009, 0.026, 0.022)
    const chain = u + step * 0.5 - 0.075
    for (let j = 0; j < 2; j++)
      rod(g, 0xe8e3da, 0.002, chain - j * 0.013, 3.08, 0.213, chain - j * 0.013, 1.01, 0.213)
    box(g, 0xb9b9b5, chain - 0.006, 1.023, 0.213, 0.02, 0.054, 0.012)
  }
}
export function facade(parent) {
  bays(
    parent,
    10.6,
    -7.25,
    -half,
    35.3,
    [
      0.91, 0.77, 1.17, 0.95, 1.26, 1.07, 0.83, 0.94, 1.32, 0.91, 0.79, 1.2, 1.13, 0.83, 0.67, 0.456, 1.035,
      1.1, 1.08, 1.32, 0.98, 0.81, 1.04, 1.51, 1.17
    ],
    [4, 10, 18, 21]
  )
  bays(parent, 8.16, 10.4, pi, 4.887, [1.06, 1.14, 1.88])
  bays(parent, 3.5, -24.9, 0, 7, [0.48, 0.68, 0.98, 0.42, 0.56])
  bays(parent, -4.02, -24.9, 0, 7.95, [1.12, 1.88, 0.86, 1.39, 1.13, 1.22])
  bays(parent, -8, -22.35, half, 5.1, [1.52, 1.96, 1.03])
  block(10.61, -7.25, 0.8, 35.4)
  block(8.16, 10.4, 4.9, 0.8)
  block(1.26, -24.9, 18.9, 0.52)
  block(-8, -22.35, 0.5, 5.1)
}

function towerTexture(seed, style) {
  return texture(1024, 2048, (c, w, h) => {
    const r = random(seed)
    c.fillStyle = '#a8c2cc'
    c.fillRect(0, 0, w, h)
    const dx = 64,
      dy = 128
    for (let y = 0; y < h; y += dy) {
      for (let x = 0; x < w; x += dx) {
        const f = Math.floor(51 + 38 * (1 - y / h) + r() * 23 + 14 * Math.sin(x * 0.019 + y * 0.001))
        c.fillStyle = 'rgb(' + f + ',' + (f + 43) + ',' + (f + 61) + ')'
        c.fillRect(x, y, dx, dy)
        // Sky and nearby towers in the uneven panes of a curtain wall.
        const shade = c.createLinearGradient(x, y, x, y + dy)
        shade.addColorStop(0, '#2542536f')
        shade.addColorStop(0.11, '#23445908')
        shade.addColorStop(0.74, '#b5dbdd18')
        shade.addColorStop(1, '#33576c5c')
        c.fillStyle = shade
        c.fillRect(x, y, dx, dy)
        c.save()
        c.beginPath()
        c.rect(x, y, dx, dy)
        c.clip()
        c.translate(r() * 7, r() * 6)
        for (let m = 0; m < 5; m++) {
          let u = m * 244 - 130,
            v = 450 + Math.sin(m * 84 + seed) * 267
          if (y + dy < v || x + dx < u || x - 170 > u) continue
          c.fillStyle = '#203f514b'
          c.fillRect(u, v, 152, h)
          c.fillStyle = '#d4e9ed38'
          for (let j = 0; j < 7; j++) c.fillRect(u + j * 22, v, 4, h)
          for (let j = Math.max(0, Math.floor((y - v) / 35)); j < (y + dy - v) / 35; j++)
            c.fillRect(u, v + j * 35, 154, 3)
        }
        c.restore()
        c.fillStyle = '#26485e9a'
        c.fillRect(x, y, dx, 6)
        if (r() > 0.36) {
          c.fillStyle = 'rgba(218,229,224,' + (0.11 + r() * 0.3) + ')'
          c.fillRect(x + 2, y + 5, dx - 5, r() * 99 + 16)
        }
        c.fillStyle = '#d8e4e5'
        c.fillRect(x, y, 2, dy)
        c.fillStyle = '#22435e8f'
        c.fillRect(x + 2, y, 2, dy)
        c.fillStyle = '#d5e6e730'
        c.fillRect(x, y + 78, dx, 3)
        if (style && r() < 0.36) {
          c.fillStyle = '#365365ab'
          c.fillRect(x + 3, y + 76, dx - 4, 3)
        }
        c.fillStyle = style ? '#ccd8dc' : '#93adb5'
        c.fillRect(x, y + 98, dx, style ? 30 : 8)
        if (!style && x % 128 === 0) {
          c.fillStyle = '#ecede9'
          c.fillRect(x, y, 27, dy)
          c.fillStyle = '#a7bdc1'
          c.fillRect(x + 27, y, 9, dy)
        }
      }
    }
  })
}
export function skyline(scene) {
  const g = group(scene)
  g.userData.exterior = true
  const sky = new T.Mesh(
    new T.SphereGeometry(220, 24, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 dir; void main(){ dir=position-cameraPosition; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying vec3 dir; void main(){float y=normalize(dir).y; gl_FragColor=vec4(mix(vec3(5.2,6.0,6.32), vec3(1.9,4.34,7.08),smoothstep(.04,.84,y)),1.);}'
    })
  )
  g.add(sky)
  // The distant streets lie on the far side of the nearer modelled towers.
  // A cylindrical projection below the horizon keeps the skyline stationary
  // with respect to the building when moving along the windows.
  const city = new T.Mesh(
    new T.CylinderGeometry(72, 72, 126, 112, 1, true),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: { skyline: { value: textures.city } },
      vertexShader: `varying vec3 viewPoint;
    void main(){viewPoint=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D skyline; varying vec3 viewPoint;
    void main(){
      float u=atan(viewPoint.z,viewPoint.x)*.7162+.44;
      float v=clamp((viewPoint.y+62.)/62.,.001,.999);
      vec3 city=texture2D(skyline,vec2(u,v)).rgb;
      float haze=smoothstep(.4,1.,v);
      vec3 water=city*vec3(5.85,6.03,5.86)+vec3(.235,.278,.285);
      gl_FragColor=vec4(mix(water,vec3(9.1,10.9,12.2),.056+.19*haze+smoothstep(.956,1.,v)*.755),1.);
    }`
    })
  )
  city.position.set(5, -61, -6)
  g.add(city)
  const r = random(517)
  let maps = Array.from({ length: 5 }, (_, i) => towerTexture(i + 3, i % 2))
  function tower(x, z, w, d, h, style) {
    let base = group(g, x, 0, z)
    let map = maps[style].clone()
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.repeat.set(w / 25, (h + 86) / 58)
    const front = new T.MeshBasicMaterial({ map, color: new T.Color(4.8, 4.94, 4.83) })
    const side = front.clone()
    side.color.multiplyScalar(0.72)
    const body = box(base, side, 0, (h - 86) / 2, 0, w, h + 86, d)
    plane(base, front, 0, (h - 86) / 2, d / 2 + 0.01, w, h + 86)
    plane(base, front, 0, (h - 86) / 2, -d / 2 - 0.01, w, h + 86, pi)
    box(base, light(0xf0f4f6, 2.4), 0, h, 0, w + 0.25, 0.49, d + 0.25)
    box(base, light(0xbac9cf, 1.85), 0, h + 1, 0, w * 0.61, 2, d * 0.65)
    for (let i = 0; i < 5; i++)
      box(base, light(0xafbfc7, 2.5), w * (r() - 0.5) * 0.5, h + 2, 0, 2, 1 + r() * 1.6, 2)
    if (Math.hypot(x, z) < 73) {
      for (let t = 0; t < d - 0.2; t += style % 2 ? 4.8 : 3.1)
        box(base, light(0xc1d0cf, 1.26), 0, (h - 86) * 0.5, t - d / 2, 0.26 + w, h + 86, 0.105)
      for (let y = h - 0.38; y > -65; y -= 11.1) {
        box(base, light(0x658692, 1.05), 0, y, 0, w + 0.31, 0.21, d + 0.45)
        box(base, light(0xe5eeee, 1.81), 0, y + 0.17, 0, w + 0.32, 0.15, d + 0.45)
      }
      for (let j = 0; j < 6; j++) {
        let u = 0.27 * w - j * 1.46
        box(base, light(0x82969a, 1.03), u, h + 0.74, -0.38 * d, 1.17, 1.42, 1.36)
        cyl(base, light(0x4b686f, 1.2), u, h + 1.53, -0.38 * d, 0.49, 0.17, 12)
      }
    }
    for (let i = 0.68; i <= w; i += style % 2 ? 8 : 3.2)
      box(base, light(0xdee4e4, 2.1), -w / 2 + i, (h - 86) / 2, 0, 0.29, h + 86, d + 0.5)
  }
  tower(35, 18.8, 16, 25, 16, 0)
  // The striped glazed facade on the opposite side of the street.
  const neighbour = group(g, 37, 0, -8.94)
  const blueglass = light(0x80878c, 2.24),
    fin = light(0xbfc8cf, 2.43)
  box(neighbour, blueglass, 0, -25, 0, 14, 74, 18.3)
  for (let i = 0; i < 18; i++) {
    let u = -8.97 + i * 1.054
    box(neighbour, fin, -7.21, -25, u, 0.58, 74, 0.315)
    box(neighbour, light(0x849597, 2.42), -7.31, -25, u + 0.191, 0.23, 74, 0.071)
  }
  for (let level = 0; level < 20; level++)
    box(neighbour, light(0x76969c, 2.92), -7.039, 11.9 - level * 3.7, 0, 0.068, 0.11, 18.28)
  tower(55, -37, 23, 19, 5.8, 1)
  tower(-19, -59, 23, 24, 17, 4)
  tower(-11, 39, 23, 18, 18, 0)
  box(g, light(0xbec9c0, 2.4), 0, -80, 0, 310, 1, 310)
}
