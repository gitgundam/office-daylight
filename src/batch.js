import * as T from 'three'

// Consolidate static meshes by shader inputs. Retain material tint, roughness,
// specular response, authored vertex colours and both UV sets.
export function batch(root, exterior = false) {
  root.updateMatrixWorld(true)
  const bins = new Map(),
    output = new T.Group()
  root.traverse((m) => {
    if (!m.isMesh) return
    const mat = m.material
    if (mat.isShaderMaterial) {
      output.add(m.clone())
      return
    }
    // Cut the high-poly furniture batches into bays for frustum culling.
    const pos = m.matrixWorld.elements
    const zone =
      !exterior &&
      !m.userData.desk &&
      !mat.map &&
      !mat.transparent &&
      !mat.userData.floor &&
      !mat.isMeshBasicMaterial
        ? Math.floor((pos[14] + 1.83) / 7.32) + ',' + Math.floor(pos[12] / 5.8)
        : ''
    const k = [
      zone,
      mat.type,
      mat.map?.id,
      mat.bumpMap?.id,
      mat.alphaMap?.id,
      mat.emissiveMap?.id,
      mat.emissive?.getHex(),
      mat.emissiveIntensity,
      mat.transparent,
      mat.opacity,
      mat.side,
      mat.alphaTest,
      mat.userData.floor,
      m.userData.desk,
      mat.userData.glass,
      mat.userData.interiorGlass,
      mat.userData.blind,
      mat.userData.nylon,
      mat.transparent ? Math.floor(m.matrixWorld.elements[14] / 4) : 0
    ].join('|')
    if (!bins.has(k)) bins.set(k, [])
    bins.get(k).push(m)
  })
  const frustum = new T.Frustum(),
    vp = new T.Matrix4()
  for (let meshes of bins.values()) {
    let vertices = 0,
      indices = 0
    for (let { geometry: g } of meshes) {
      vertices += g.attributes.position.count
      indices += g.index?.count ?? g.attributes.position.count
    }
    // Keep adjacent sections contiguous in the vertex buffer. Each mirrored
    // camera has a different frustum, so compute the visible range per pass.
    const chunks = []
    const segmented = indices > 12500 && meshes.length > 1 && !exterior
    if (segmented) meshes.sort((a, b) => a.matrixWorld.elements[14] - b.matrixWorld.elements[14])
    let section = null
    const pos = new Float32Array(vertices * 3),
      norm = new Float32Array(vertices * 3),
      color = new Float32Array(vertices * 3)
    const uv = new Float32Array(vertices * 2),
      surface = new Uint8Array(vertices * 2),
      chart = new Float32Array(vertices * 2),
      baked = new Uint8Array(vertices * 4)
    const index = vertices > 65535 ? new Uint32Array(indices) : new Uint16Array(indices)
    const v = new T.Vector3(),
      c = new T.Color(),
      normalMatrix = new T.Matrix3()
    let start = 0,
      offset = 0
    for (let m of meshes) {
      const g = m.geometry,
        attr = g.attributes,
        mat = m.material
      const n = attr.position.count,
        idx = g.index?.array
      if (segmented && (!section || offset - section.start > 5100)) {
        section = { start: offset, box: new T.Box3() }
        chunks.push(section)
      }
      normalMatrix.getNormalMatrix(m.matrixWorld)
      if (attr.uv) uv.set(attr.uv.array, start * 2)
      if (m.userData.baked) baked.set(m.userData.baked, start * 4)
      if (m.userData.chart) chart.set(m.userData.chart, start * 2)
      for (let j = 0; j < n; j++) {
        let i = start + j
        v.fromBufferAttribute(attr.position, j)
          .applyMatrix4(m.matrixWorld)
          .toArray(pos, i * 3)
        if (segmented) section.box.expandByPoint(v)
        if (attr.normal)
          v.fromBufferAttribute(attr.normal, j)
            .applyNormalMatrix(normalMatrix)
            .toArray(norm, i * 3)
        c.copy(mat.color)
        if (mat.vertexColors && attr.color) {
          c.r *= attr.color.getX(j)
          c.g *= attr.color.getY(j)
          c.b *= attr.color.getZ(j)
        }
        c.toArray(color, i * 3)
        surface[i * 2] = 255 * mat.roughness
        surface[i * 2 + 1] = 255 * mat.metalness
      }
      for (let j = 0; j < (idx?.length ?? n); j++) index[offset++] = start + (idx ? idx[j] : j)
      start += n
    }
    const g = new T.BufferGeometry()
    for (let [name, data, size] of [
      ['position', pos, 3],
      ['normal', norm, 3],
      ['color', color, 3],
      ['uv', uv, 2],
      ['surface', surface, 2],
      ['chart', chart, 2],
      ['baked', baked, 4]
    ]) {
      g.setAttribute(name, new T.BufferAttribute(data, size, name === 'surface' || name === 'baked'))
    }
    g.setIndex(new T.BufferAttribute(index, 1))
    g.computeBoundingSphere()
    g.computeBoundingBox()
    const material = meshes[0].material.clone()
    material.userData.desk = !!meshes[0].userData.desk
    material.color.set(0xffffff)
    material.vertexColors = true
    const m = new T.Mesh(g, material)
    if (chunks.length > 1) {
      m.onBeforeRender = (_renderer, _scene, camera) => {
        vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
        frustum.setFromProjectionMatrix(vp)
        let first = 0,
          last = chunks.length - 1
        while (first <= last && !frustum.intersectsBox(chunks[first].box)) first++
        while (last >= first && !frustum.intersectsBox(chunks[last].box)) last--
        if (first > last) g.setDrawRange(0, 0)
        else {
          const start = chunks[first].start,
            end = chunks[last + 1]?.start ?? indices
          g.setDrawRange(start, end - start)
        }
      }
      m.onBeforeShadow = () => g.setDrawRange(0, indices)
    }
    m.castShadow =
      !exterior && !material.transparent && !material.isMeshBasicMaterial && !material.userData.floor
    m.receiveShadow = !exterior
    material.shadowSide = T.DoubleSide
    if (material.transparent) material.forceSinglePass = true
    output.add(m)
  }
  return output
}
