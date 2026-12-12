import { sideways } from './input.js'
import { stoneShader } from './stone.js'
import { surfaceDetail } from './materials.js'
import { reflections } from './reflections.js'
import { cameraPass } from './cameraPass.js'
import * as T from 'three'
import { batch } from './batch.js'
import { sunVector, illuminate } from './irradiance.js'
import { skyline } from './facade.js'

export function engine(root, bake) {
  const compact = matchMedia('(pointer: coarse)').matches
  const renderer = new T.WebGLRenderer({ powerPreference: 'high-performance', antialias: false })
  document.body.prepend(renderer.domElement)
  renderer.info.autoReset = false
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(64, 1, 0.035, 240)
  camera.rotation.order = 'YXZ'
  const interior = batch(root)
  const city = new T.Group()
  skyline(city)
  scene.add(interior, batch(city, true))
  scene.background = new T.Color(2.2, 3.1, 4)
  const sun = new T.DirectionalLight(0xfffcf7, 2.14 * Math.PI)
  sun.target.position.set(4.9, 1.45, -8.06)
  sun.position
    .set(...sunVector)
    .multiplyScalar(24)
    .add(sun.target.position)
  sun.castShadow = true
  // Fit every side of the L-shaped suite in light space. An undersized
  // orthographic shadow frustum leaves the far rooms in unoccluded sun.
  const shadowCam = sun.shadow.camera
  shadowCam.position.copy(sun.position)
  shadowCam.lookAt(sun.target.position)
  shadowCam.updateMatrixWorld()
  const bounds = new T.Box3(new T.Vector3(-8.2, -0.1, -25.1), new T.Vector3(10.8, 3.85, 10.6))
  bounds.applyMatrix4(shadowCam.matrixWorldInverse).expandByScalar(0.45)
  Object.assign(shadowCam, {
    left: bounds.min.x,
    right: bounds.max.x,
    bottom: bounds.min.y,
    top: bounds.max.y,
    near: Math.max(0.05, -bounds.max.z),
    far: -bounds.min.z
  })
  shadowCam.updateProjectionMatrix()
  const shadowSize = compact ? 2048 : 4096
  sun.shadow.mapSize.set(shadowSize, shadowSize)
  sun.shadow.bias = -0.000045
  sun.shadow.normalBias = 0.009
  sun.shadow.radius = 2.28
  scene.add(sun, sun.target)
  if (!bake) scene.add(new T.HemisphereLight(0xfffdff, 0xdadde8, 1.55))
  const opts = { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }
  const hdr = new T.WebGLRenderTarget(1, 1, {
    ...opts,
    samples: compact ? 0 : 4,
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType)
  })
  const size = new T.Vector2()
  const mirrors = reflections(camera, size)
  for (let m of interior.children) {
    const mat = m.material
    if (!mat.isMeshStandardMaterial) continue
    const kind = mirrors.material(m)
    mat.customProgramCacheKey = () =>
      [
        kind,
        !!mat.userData.blind,
        !!mat.userData.nylon,
        !!mat.map,
        !!mat.bumpMap,
        !!mat.emissiveMap,
        !!mat.alphaTest,
        !!mat.transparent
      ].join('-')
    mat.onBeforeCompile = (s) => {
      if (bake) illuminate(s, bake)
      s.vertexShader =
        'attribute vec2 surface; varying vec2 vSurface;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurface=surface;')
      s.fragmentShader =
        'varying vec2 vSurface;\n' +
        s.fragmentShader
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vSurface.x;')
          .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurface.y;')
      if (kind === 'tile') stoneShader(s)
      else surfaceDetail(s, kind, mat)
      mirrors.shader(s, kind)
      // Multisample edge fragments can interpolate just outside tiny triangles.
      // Keep radiance nonnegative before the resolve and before linear EXR export.
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight=max(outgoingLight,vec3(0.));\n#include <opaque_fragment>'
      )
    }
  }
  // The floor is visible to the environment probe, with secondary reflections disabled.
  const env = new T.WebGLCubeRenderTarget(192, { type: T.HalfFloatType })
  const cube = new T.CubeCamera(0.11, 235, env)
  cube.position.set(5, 1.54, -5.45)
  cube.update(renderer, scene)
  scene.environment = env.texture
  scene.environmentIntensity = 0.64
  const post = cameraPass(camera, size, hdr)
  function resize() {
    let w = innerWidth,
      h = innerHeight
    if (sideways()) [w, h] = [h, w]
    let scale = Math.min(window.devicePixelRatio || 1, Math.sqrt((compact ? 1100000 : 2700000) / (w * h)))
    renderer.setPixelRatio(scale)
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.fov = T.MathUtils.clamp(
      T.MathUtils.radToDeg(
        2 * Math.atan(Math.tan((60.2 * Math.PI) / 360) * Math.sqrt(1.7777778 / camera.aspect))
      ),
      59,
      85
    )
    camera.userData.baseFov = camera.fov
    camera.updateProjectionMatrix()
    renderer.getDrawingBufferSize(size)
    hdr.setSize(size.x, size.y)
    mirrors.resize()
    post.resizeBuffer?.()
  }
  resize()
  addEventListener('resize', resize)
  function draw() {
    renderer.info.reset()
    mirrors.draw(renderer, scene)
    renderer.setRenderTarget(hdr)
    renderer.render(scene, camera)
    post.draw(renderer)
    post.present?.()
  }
  return { draw, camera, renderer, post, hdr }
}
