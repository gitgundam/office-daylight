import * as T from 'three'
import { lamps } from './model.js'

export const sunVector = [0.315, 1.125, 1]
const width = 4096,
  step = 0.15,
  counts = [128, 24, 238],
  origin = [-8.12, 0, -25.06]
const v = new T.Vector3()
function pos(m, i) {
  return new T.Vector3().fromBufferAttribute(m.geometry.attributes.position, i).applyMatrix4(m.matrixWorld)
}
// Large planar faces use lightmap charts. On smaller curved parts we gather
// directional incident light at the actual vertices, with the probe volume
// providing a continuous fallback for thin sheets, lettering and transparent parts.
export function unwrap(root) {
  const charts = []
  root.updateMatrixWorld(true)
  root.traverse((m) => {
    if (
      !m.isMesh ||
      m.material.transparent ||
      m.material.alphaTest ||
      m.material.isMeshBasicMaterial ||
      m.material.userData.blind
    )
      return
    const g = m.geometry
    if (!['BoxGeometry', 'PlaneGeometry'].includes(g.type)) return
    const count = g.attributes.position.count
    if (count !== 24 && count !== 4) return
    if (count === 4 && !m.material.userData.floor) return
    for (let i = 0; i < count; i += 4) {
      const o = pos(m, i),
        a = pos(m, i + 1).sub(o),
        b = pos(m, i + 2).sub(o)
      const n = v.crossVectors(b, a).normalize()
      let w = a.length(),
        h = b.length()
      if (w * h < 0.095 || Math.min(w, h) < 0.083) continue
      if (
        (o.y > 3.52 && n.y > 0.8) ||
        (o.y < 0.03 && n.y < -0.8) ||
        (o.x > 10.59 && n.x > 0.8) ||
        (o.z < -24.9 && n.z < -0.8)
      )
        continue
      const density = m.material.userData.floor
        ? 49
        : Math.abs(n.y) > 0.9 && o.y > 0.45 && o.y < 1.4
          ? m.userData.desk
            ? o.z > -4.5 && o.z < 1
              ? 164
              : 84
            : 64
          : 27
      charts.push({ m, i, o, a, b, w: Math.ceil(w * density) + 1, h: Math.ceil(h * density) + 1 })
    }
  })
  charts.sort((a, b) => b.h - a.h)
  let x = 0,
    y = 0,
    row = 0
  for (const chart of charts) {
    const { w, h } = chart
    if (x + w + 2 > width) {
      y += row
      x = row = 0
    }
    chart.x = x + 1
    chart.y = y + 1
    row = Math.max(row, h + 2)
    x += w + 2
  }
  const height = y + row
  let hash = 1
  const rects = []
  for (const { x, y, w, h, m, i, o, a, b } of charts) {
    rects.push(x, y, w, h, ...o, ...a, ...b)
    const out = (m.userData.chart ??= new Float32Array(m.geometry.attributes.position.count * 2))
    for (let j = 0; j < 4; j++) {
      out[(i + j) * 2] = (x + 0.5 + (j % 2) * (w - 1)) / width
      out[(i + j) * 2 + 1] = (y + 0.5 + (j >> 1) * (h - 1)) / height
    }
  }
  for (const value of rects) hash = (Math.imul(hash, 31) + Math.round(value * 1000)) | 0
  const surfaces = []
  let vertexCount = 0
  root.traverse((m) => {
    if (
      !m.isMesh ||
      m.userData.chart ||
      m.material.isMeshBasicMaterial ||
      m.material.alphaTest ||
      m.material.transparent ||
      m.material.emissiveMap ||
      m.material.userData.blind ||
      m.userData.noBake
    )
      return
    const g = m.geometry
    if (!g.attributes.normal || g.attributes.position.count < 12) return
    if (!g.boundingBox) g.computeBoundingBox()
    const { min, max } = g.boundingBox
    const size = v.subVectors(max, min).multiply(m.scale).length()
    if (g.attributes.position.count <= 24 && size > 0.3) return
    if (size > 2.4) return
    const count = g.attributes.position.count
    hash = (Math.imul(hash, 31) + count) | 0
    surfaces.push({ m, count, offset: vertexCount })
    vertexCount += count
  })
  return { height, hash, rects, vertexCount, surfaces }
}

export async function exportBake(root, atlas) {
  let n = 0
  function surfaces(fn) {
    root.traverse((m) => {
      if (
        !m.isMesh ||
        m.userData.noBake ||
        (m.material.transparent && !m.material.userData.woven) ||
        (m.material.alphaTest && !m.material.userData.perforated) ||
        m.material.isMeshBasicMaterial
      )
        return
      const g = m.geometry
      g.computeBoundingBox()
      const { min, max } = g.boundingBox
      const dim = v.subVectors(max, min).multiply(m.scale)
      if (dim.lengthSq() < 0.00055) return
      fn(m, (g.index?.count ?? g.attributes.position.count) / 3)
    })
  }
  surfaces((m, num) => (n += num))
  const header = [
    width,
    atlas.height,
    atlas.hash & 0xffff,
    atlas.hash >>> 16,
    step,
    ...counts,
    ...origin,
    ...sunVector,
    lamps.length / 5,
    atlas.rects.length / 13,
    n,
    ...lamps,
    ...atlas.rects
  ]
  const data = new Float32Array(header.length + n * 12 + 1 + atlas.vertexCount * 6)
  data.set(header)
  let i = header.length
  surfaces((m, num) => {
    let g = m.geometry,
      idx = g.index?.array,
      attr = g.attributes
    const c = m.material.color,
      shade = new T.Color()
    const buffer = new Float32Array(attr.position.count * 3)
    for (let j = 0; j < attr.position.count; j++)
      v.fromBufferAttribute(attr.position, j)
        .applyMatrix4(m.matrixWorld)
        .toArray(buffer, j * 3)
    for (let j = 0; j < num * 3; j++) {
      const k = idx ? idx[j] : j
      data[i++] = buffer[k * 3]
      data[i++] = buffer[k * 3 + 1]
      data[i++] = buffer[k * 3 + 2]
      if (j % 3 === 2) {
        shade.copy(c)
        if (attr.color) shade.multiply(new T.Color().fromBufferAttribute(attr.color, k))
        if (m.material.userData.blind) shade.setRGB(-1, -1, -1)
        else if (m.material.userData.perforated) shade.setRGB(0.19, 0.15, 0.15)
        else if (m.material.emissiveMap) {
          const value = m.material.emissiveIntensity
          shade.setRGB(-2, value, m.material.userData.warm ? 1 : 0)
        } else if (m.material.userData.glass === undefined && m.material.map && m.material.roughness < 0.3)
          shade.multiplyScalar(0.14)
        shade.toArray(data, i)
        i += 3
      }
    }
  })
  data[i++] = atlas.vertexCount
  const nm = new T.Matrix3()
  for (const { m, count } of atlas.surfaces) {
    const a = m.geometry.attributes
    nm.getNormalMatrix(m.matrixWorld)
    for (let k = 0; k < count; k++) {
      v.fromBufferAttribute(a.position, k).applyMatrix4(m.matrixWorld).toArray(data, i)
      v.fromBufferAttribute(a.normal, k)
        .applyNormalMatrix(nm)
        .toArray(data, i + 3)
      i += 6
    }
  }
  console.log('Vertices', atlas.vertexCount)
  console.log('Bake', header.slice(0, 17), i)
  for (let j = 0; j < i; j += 1000000) {
    let res = await fetch('/export/' + j, { method: 'POST', body: data.subarray(j, j + 1000000) })
    if (!res.ok) throw Error('Export failed')
  }
}

export async function loadBake(atlas) {
  const inline = document.getElementById('irradiance')
  let b
  if (inline) {
    const bytes = Uint8Array.fromBase64
      ? Uint8Array.fromBase64(inline.textContent)
      : Uint8Array.from(atob(inline.textContent), (ch) => ch.charCodeAt(0))
    inline.remove()
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    b = await new Response(stream).arrayBuffer()
  } else {
    const r = await fetch(
      import.meta.env.BASE_URL + (import.meta.env.PROD ? 'daylight.bin.gz' : 'daylight.bin')
    )
    if (!r.ok || r.headers.get('Content-Type')?.includes('text/html')) return null
    // Support both static hosts and servers that advertise Content-Encoding.
    const compressed = import.meta.env.PROD && !r.headers.get('Content-Encoding')?.includes('gzip')
    b = compressed
      ? await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
      : await r.arrayBuffer()
  }
  if (new Int32Array(b, 0, 1)[0] !== atlas.hash) {
    console.warn('Geometry has changed. Rebake lighting.', atlas.hash, new Int32Array(b, 0, 1)[0])
    return null
  }
  const volumeLength = counts.reduce((a, b) => a * b) * 6 * 4
  const cubes = new Uint8Array(b, 4, volumeLength),
    packed = new Uint8Array(volumeLength)
  const slice = counts[0] * counts[1] * 4
  for (let layer = 0; layer < 6; layer++)
    for (let z = 0; z < counts[2]; z++) {
      const offset = (layer * counts[2] + z) * slice
      packed.set(cubes.subarray(offset, offset + slice), (6 * z + layer) * slice)
    }
  const volume = new T.Data3DTexture(packed, counts[0], counts[1] * 6, counts[2])
  const pixels = width * atlas.height * 4
  const lightmap = new T.DataTexture(new Uint8Array(b, 4 + volumeLength, pixels), width, atlas.height)
  for (const { m, count, offset } of atlas.surfaces) {
    m.userData.baked = new Uint8Array(b, 4 + volumeLength + pixels + offset * 4, count * 4)
  }
  for (let t of [volume, lightmap]) {
    t.minFilter = t.magFilter = T.LinearFilter
    t.needsUpdate = true
  }
  return { volume, lightmap }
}
export function illuminate(shader, bake) {
  shader.uniforms.volume = { value: bake.volume }
  shader.uniforms.atlas = { value: bake.lightmap }
  shader.vertexShader =
    'attribute vec4 baked; varying vec4 vBaked; attribute vec2 chart; varying vec2 vChart; varying vec3 vRealPos;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      `
    #include <project_vertex>
    vChart=chart;vBaked=vec4(baked.rgb*baked.rgb*6.,baked.a);
    vRealPos=(modelMatrix * vec4(transformed,1.)).xyz;
  `
    )
  shader.fragmentShader =
    `
    varying vec4 vBaked;
    uniform highp sampler3D volume;
    uniform sampler2D atlas;
    varying vec2 vChart;
    varying vec3 vRealPos;
    vec3 field(vec3 coord,float layer){
      vec3 c=texture(volume,vec3(coord.x,(coord.y+layer)/6.,coord.z)).rgb;
      return c*c*6.;
    }
    vec3 ambient(vec3 n){
      if(vChart.x>0.){
        vec3 c=texture2D(atlas,vChart).rgb;
        return c*c*6.;
      }
      if(vBaked.a>.99 && gl_FrontFacing)return vBaked.rgb;
      vec3 uvw=clamp((vRealPos+.079*n-vec3(${origin.join(',')}))/(vec3(${counts.join(',')})*${step}),vec3(.0001,.028,.003),vec3(.9999,.972,.997));
      vec3 w=n*n;
      return w.x*field(uvw,step(0.,n.x))+w.y*field(uvw,2.+step(0.,n.y))+w.z*field(uvw,4.+step(0.,n.z));
    }
  ` +
    shader.fragmentShader.replace(
      '#include <lights_fragment_maps>',
      `
    #include <lights_fragment_maps>
    vec3 roomNormal=inverseTransformDirection(normal,viewMatrix);
    irradiance+=PI*ambient(roomNormal);
    iblIrradiance*=0.06;
  `
    )
}
