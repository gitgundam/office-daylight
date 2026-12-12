import { aisleView, windowView } from './photoViews.js'
import { obstacles } from './model.js'

const rad = Math.PI / 180
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const smooth = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))
const length = Math.hypot
// Video clock (seconds), X, Z, heading clockwise from -Z, pitch.
// The left turn into the boardroom and return are unwrapped across -180°.
export const path = [
  [0, 7.6, 6.32, 204, -15],
  [1.4, 7.54, 7.29, 198, -14],
  [2.5, 7.52, 8.22, 151, -13],
  [3.7, 7.56, 8.39, 69, -14],
  [5.45, 7.46, 8.17, -14, -12],
  [6.8, 7.36, 5.93, -8, -13],
  [8.2, 7.48, 3.82, -6, -15],
  [9.6, 6.52, 2.13, -22, -12],
  [10.8, 5.09, 1.92, -60, -13],
  [12.2, 3.85, 1.92, -88, -11],
  [13.6, 2.05, 1.92, -65, -9],
  [14.8, 1.05, 1.19, -4, -12],
  [16, 1.07, -0.43, 9, -14],
  [18.2, 1.12, -3.12, 22, -11],
  [20, 1.14, -4.63, 26, -13],
  [22.8, 1.1, -7.18, 22, -13],
  [24.3, 1.12, -8.56, 23, -11],
  [26, 1.09, -10.6, 16, -11],
  [28.2, 1.12, -12.81, 24, -11],
  [30.5, 1.08, -15.44, 21, -11],
  [32, 1.12, -16.94, 21, -13],
  [34, 1.01, -18.95, 24, -12],
  [35, 1.12, -20.16, -21, -11],
  [36.1, 0.81, -20.35, -68, -13],
  [37.7, 0.95, -20.49, -174, -12],
  [39, 1.18, -18.18, -226, -11],
  [40.3, 1.21, -16.39, -237, -14],
  [42.2, 1.13, -13.47, -252, -14],
  [43.6, 1.09, -11.01, -228, -12],
  [45.9, 1.15, -7.24, -210, -14],
  [47.6, 1.21, -4.46, -206, -17],
  [48.86, 1.36, -2.28, -230, -15],
  [49.97, 2.54, -1.85, -269, -19],
  [51.4, aisleView[0], aisleView[1], aisleView[2] - 360, aisleView[3]],
  [52, 4.11, -1.86, -274, -21.35],
  [53, 5.46, -1.85, -270, -19.4],
  [54, 6.61, -1.82, -274, -19],
  [54.76, 7.35, -1.884, -286, -24.6],
  [55.25, 7.684, -2.23, -299.41, -32.43],
  [56.6, windowView[0], windowView[1], windowView[2] - 360, windowView[3]]
]
export const duration = path.at(-1)[0]
export const spots = [
  aisleView,
  [1.05, 0.49, 18, -10],
  [1.14, -14.64, 138, -10],
  [1.13, -20.54, -105, -11],
  [7.44, 4.02, -6, -14],
  windowView,
  [7.37, 8.17, -14, -12],
  [2.64, -9.16, 86, -12.6],
  [6.36, -1.87, 86, -19]
]
// Shape-preserving cubic interpolation keeps the walk inside tight turns.
export function route(time) {
  let i = 0
  while (i < path.length - 2 && time > path[i + 1][0]) i++
  let a = path[i],
    b = path[i + 1],
    dur = b[0] - a[0],
    u = clamp((time - a[0]) / dur, 0, 1)
  function slope(k, j) {
    if (k <= 0 || k >= path.length - 1) return 0
    const x = path[k - 1],
      y = path[k],
      z = path[k + 1]
    const l = (y[j] - x[j]) / (y[0] - x[0]),
      r = (z[j] - y[j]) / (z[0] - y[0])
    return l * r <= 0 ? 0 : (2 * l * r) / (l + r)
  }
  return [1, 2, 3, 4].map(
    (j) =>
      a[j] +
      (b[j] - a[j]) * u * u * (3 - 2 * u) +
      dur * u * (1 - u) * ((1 - u) * slope(i, j) - u * slope(i + 1, j))
  )
}
export function resolve(position, radius = 0.212) {
  for (let pass = 0; pass < 3; pass++) {
    let adjusted = false
    for (const o of obstacles) {
      const dx = position.x - o.x,
        dz = position.z - o.z,
        extent = o.r + radius
      if (Math.abs(dx) > o.w + extent || Math.abs(dz) > o.d + extent) continue
      const x = dx - clamp(dx, -o.w, o.w),
        z = dz - clamp(dz, -o.d, o.d)
      const d = length(x, z)
      if (d >= extent) continue
      if (d > 0.0001) {
        position.x += x * (extent / d - 1)
        position.z += z * (extent / d - 1)
      } else if (o.w - Math.abs(dx) < o.d - Math.abs(dz)) {
        position.x = o.x + (dx >= 0 ? 1 : -1) * (o.w + extent)
      } else position.z = o.z + (dz >= 0 ? 1 : -1) * (o.d + extent)
      adjusted = true
    }
    if (!adjusted) break
  }
}
const walkCodes = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
export function walk(app, ui) {
  const { camera, draw, renderer } = app,
    canvas = renderer.domElement
  const p = { x: 0, z: 0 }
  let yaw = 0,
    pitch = 0,
    targetYaw = 0,
    targetPitch = 0,
    vx = 0,
    vz = 0,
    phase = 0,
    stride = 0,
    sway = 0
  let moving = false,
    playTime = 0,
    last = performance.now(),
    clock = 0,
    dirty = true
  let drag = null,
    stick = null,
    keys = new Set(),
    tx = 0,
    ty = 0
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  function lookMode(active) {
    document.body.classList.toggle('free-look', active)
    if (!active && document.pointerLockElement === canvas) document.exitPointerLock()
  }
  lookMode(true)
  function stop() {
    moving = false
    ui.onTour(false, playTime)
  }
  let height = 1.46,
    bank = 0,
    lens = 60.2
  const approach = (t, a, b) => {
    const k = clamp((t - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)
  }
  function place([x, z, a, b, h = 1.46, r = 0, fov = 60.2]) {
    height = h
    bank = r * rad
    lens = fov
    p.x = x
    p.z = z
    targetYaw = yaw = a * rad
    targetPitch = pitch = b * rad
  }
  function jump(i) {
    playTime = 0
    stop()
    place(spots[i])
    resolve(p)
    vx = vz = stride = phase = sway = 0
    playTime = 0
    dirty = true
  }
  function release() {
    keys.clear()
    drag = stick = null
    tx = ty = 0
    ui.stick.hidden = true
  }
  function play() {
    if (moving) {
      stop()
      return
    }
    if (playTime >= duration) playTime = 0
    release()
    lookMode(false)
    moving = true
    vx = vz = 0
    place(route(playTime))
    ui.onTour(true, playTime)
  }
  function manual() {
    if (moving || playTime > 0) {
      playTime = 0
      stop()
    }
    ui.hide()
  }
  function rotate(dx, dy, scale = 0.00236) {
    targetYaw += dx * scale
    targetPitch = clamp(targetPitch - dy * scale, -1.44, 1.38)
    dirty = true
  }
  function step(dt) {
    const oldX = p.x,
      oldZ = p.z,
      oldYaw = yaw
    if (moving) {
      playTime = Math.min(duration, playTime + dt)
      place(route(playTime))
      // The phone tips in the hand during the final lean over the desk.
      const lean = approach(playTime, 54.18, 56.55)
      height =
        1.47 -
        0.015 * approach(playTime, 49, 51) +
        0.021 * approach(playTime, 52, 55) -
        0.019 * approach(playTime, 55, 56.5)
      bank = (0.77 * approach(playTime, 49, 51) * (1 - approach(playTime, 51.5, 53)) + lean * 6.715) * rad
      lens = 60.2 - 1.08 * lean
      if (playTime >= duration) stop()
    } else {
      const down = (key) => (keys.has(key) ? 1 : 0)
      const f = down('KeyW') + down('ArrowUp') - down('KeyS') - down('ArrowDown') - ty
      const s = down('KeyD') - down('KeyA') + tx
      const speed =
        (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 2.48 : 1.36) / Math.max(1, length(s, f))
      targetYaw += (down('ArrowRight') - down('ArrowLeft')) * dt * 1.48
      yaw = smooth(yaw, targetYaw, 27, dt)
      pitch = smooth(pitch, targetPitch, 27, dt)
      vx = smooth(vx, (Math.sin(yaw) * f + Math.cos(yaw) * s) * speed, 12, dt)
      vz = smooth(vz, (-Math.cos(yaw) * f + Math.sin(yaw) * s) * speed, 12, dt)
      p.x += vx * dt
      p.z += vz * dt
    }
    resolve(p)
    const distance = length(p.x - oldX, p.z - oldZ)
    if (
      !moving &&
      (distance > 0.0001 || Math.abs(yaw - oldYaw) > 0.0001 || Math.abs(targetPitch - pitch) > 0.001)
    ) {
      bank = smooth(bank, 0, 6, dt)
      height = smooth(height, 1.46, 4, dt)
      lens = smooth(lens, 60.2, 4, dt)
    }
    const fov = camera.userData.baseFov + lens - 60.2
    if (Math.abs(camera.fov - fov) > 0.0001) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    // Small deviations in stride length stop successive steps locking to the fixtures.
    phase += distance * (4.64 + 0.093 * Math.sin(phase * 0.21) + 0.077 * Math.cos(phase * 0.31))
    stride = smooth(stride, clamp(distance / (dt * 1.37), 0, 1.28), 9, dt)
    sway = smooth(sway, clamp((yaw - oldYaw) / dt, -1.3, 1.3), 6, dt)
    const amount = reduce ? 0 : stride
    const lateral = amount * (0.017 * Math.sin(phase) + 0.004 * Math.sin(phase * 1.93 + 0.7))
    const lift = amount * (Math.sin(2 * phase) * 0.016 + 0.0035 * Math.sin(4 * phase + 0.4))
    const roll =
      bank +
      (reduce
        ? 0
        : amount * (-0.0048 * Math.sin(phase - 0.4) + 0.002 * Math.sin(phase * 0.45)) - sway * 0.009)
    camera.position.set(
      p.x + Math.cos(yaw) * lateral,
      height + lift + (reduce ? 0 : 0.0018 * Math.sin(clock * 1.7)),
      p.z + Math.sin(yaw) * lateral
    )
    camera.rotation.set(
      pitch + amount * 0.0023 * Math.sin(phase * 2 - 0.8),
      -yaw + amount * 0.0029 * Math.cos(phase),
      roll,
      'YXZ'
    )
  }
  function loop(now) {
    let dt = clamp((now - last) / 1000, 0.0001, 0.08)
    last = now
    if (
      !document.hidden &&
      (moving ||
        dirty ||
        keys.size ||
        stick ||
        Math.abs(targetYaw - yaw) +
          Math.abs(targetPitch - pitch) +
          length(vx, vz) +
          stride +
          Math.abs(sway) >
          0.00007)
    ) {
      clock += dt
      step(dt)
      draw()
      dirty = false
    }
    requestAnimationFrame(loop)
  }
  addEventListener('blur', release)
  addEventListener('resize', () => (dirty = true))
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if (document.querySelector('dialog[open]')) {
      if (e.code === 'KeyH') ui.toggle()
      if (e.code === 'KeyE') ui.exr()
      return
    }
    if (walkCodes.includes(e.code)) {
      e.preventDefault()
      keys.add(e.code)
      manual()
    }
    if (e.repeat) return
    if (e.key === 'Shift') keys.add(e.code)
    if (e.code === 'KeyT' || (e.code === 'Space' && e.target.tagName !== 'BUTTON')) {
      e.preventDefault()
      play()
    }
    if (e.code === 'KeyF') ui.fullscreen()
    if (e.code === 'KeyH') ui.toggle()
    if (e.code === 'KeyR') jump(0)
    if (e.code === 'KeyE') ui.exr()
    if (e.code === 'Escape') {
      lookMode(false)
      stop()
      release()
      ui.show()
    }
    if (/^[1-9]$/.test(e.key)) jump(Number(e.key) - 1)
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    manual()
    if (e.pointerType === 'mouse') {
      lookMode(true)
      if (!document.pointerLockElement) canvas.requestPointerLock?.()?.catch(() => {})
      return
    }
    canvas.setPointerCapture(e.pointerId)
    const pointer = { x: e.clientX, y: e.clientY, id: e.pointerId }
    if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.43) {
      stick = pointer
      ui.stick.firstElementChild.style.transform = ''
      Object.assign(ui.stick.style, { left: e.clientX + 'px', top: e.clientY + 'px' })
      ui.stick.hidden = false
    } else drag = pointer
  })
  canvas.addEventListener('pointermove', (e) => {
    if (
      e.pointerType === 'mouse' &&
      document.body.classList.contains('free-look') &&
      !document.querySelector('dialog[open]')
    ) {
      if (e.movementX || e.movementY) {
        manual()
        rotate(e.movementX, e.movementY)
      }
    } else if (drag?.id === e.pointerId) {
      rotate(e.clientX - drag.x, e.clientY - drag.y, 1.87 / innerHeight)
      drag.x = e.clientX
      drag.y = e.clientY
    } else if (stick?.id === e.pointerId) {
      let dx = e.clientX - stick.x,
        dy = e.clientY - stick.y
      let r = Math.max(49, length(dx, dy))
      tx = dx / r
      ty = dy / r
      ui.stick.firstElementChild.style.transform = 'translate(' + tx * 32 + 'px,' + ty * 32 + 'px)'
    }
  })
  for (let event of ['lostpointercapture', 'pointercancel', 'pointerup'])
    canvas.addEventListener(event, (e) => {
      if (e.pointerId === drag?.id) drag = null
      if (e.pointerId === stick?.id) {
        stick = null
        tx = ty = 0
        ui.stick.hidden = true
      }
    })
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement) {
      lookMode(false)
      release()
      ui.show()
    }
  })
  jump(0)
  step(1 / 60)
  draw()
  requestAnimationFrame(loop)
  return {
    play,
    jump,
    lookMode,
    refresh() {
      dirty = true
    },
    get state() {
      return { x: p.x, z: p.z, yaw, pitch, moving, playTime }
    }
  }
}
