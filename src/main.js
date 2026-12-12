import { loadSurfaces } from './materials.js'
import { office } from './office.js'
import { unwrap, exportBake, loadBake } from './irradiance.js'
import { engine } from './render.js'
import { walk } from './walk.js'
import { saveEXR, displayOutput } from './output.js'

const element = (id) => document.getElementById(id)
const query = new URLSearchParams(location.search)
const loading = element('loading')
function controls(app) {
  const hud = element('hud'),
    help = element('controls'),
    tour = element('tour')
  let timer
  const hide = () => {
    hud.classList.add('quiet')
    hud.inert = true
  }
  const show = (ms = 3900) => {
    hud.classList.remove('quiet')
    hud.inert = false
    clearTimeout(timer)
    timer = setTimeout(hide, ms)
  }
  function toggle() {
    if (help.open) help.close()
    else {
      if (player.state.moving) player.play()
      player.lookMode(false)
      help.showModal()
      hide()
    }
  }
  async function fullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (document.fullscreenEnabled) {
      await document.documentElement.requestFullscreen()
      if (matchMedia('(pointer: coarse)').matches)
        await screen.orientation?.lock?.('landscape').catch(() => {})
    }
  }
  const saveLabel = element('save').innerHTML
  let resetSaveLabel
  async function exr() {
    const button = element('save')
    if (button.disabled) return
    button.disabled = true
    clearTimeout(resetSaveLabel)
    button.textContent = 'Saving…'
    try {
      await saveEXR(app)
      button.textContent = 'Saved'
    } catch (e) {
      console.warn(e)
      button.textContent = 'Export unavailable'
    } finally {
      button.disabled = false
      resetSaveLabel = setTimeout(() => {
        button.innerHTML = saveLabel
      }, 1100)
    }
  }
  function onTour(active, time) {
    tour.classList.toggle('playing', active)
    tour.lastElementChild.textContent = active ? 'Pause' : time > 0 && time < 56.6 ? 'Resume' : 'Play tour'
    if (active) hide()
    else show()
  }
  const player = walk(app, { stick: element('stick'), toggle, fullscreen, exr, show, hide, onTour })
  tour.onclick = () => player.play()
  element('full').hidden = !document.fullscreenEnabled
  element('full').onclick = fullscreen
  element('help').onclick = toggle
  element('close').onclick = () => help.close()
  help.onclose = () => show()
  help.onclick = (e) => {
    if (e.target === help && !help.matches(':hover')) help.close()
  }
  element('save').onclick = exr
  for (const [id, i] of [
    ['aisle', 0],
    ['window', 5]
  ])
    element(id).onclick = () => {
      help.close()
      player.jump(i)
    }
  hud.hidden = false
  show(6500)
  document.addEventListener('pointermove', (e) => {
    if (
      !document.body.classList.contains('free-look') &&
      !document.pointerLockElement &&
      !e.buttons &&
      !help.open &&
      (!player.state.moving || e.clientY > innerHeight - 95)
    )
      show()
  })
  document.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch' && !help.open && !player.state.moving) show(2500)
  })
  hud.onpointerenter = () => clearTimeout(timer)
  hud.onpointerleave = () => {
    if (!hud.inert) show(2200)
  }
  if (/^[1-9]$/.test(query.get('view'))) player.jump(Number(query.get('view')) - 1)
  if (query.has('tour')) player.play()
  return player
}

async function main() {
  const images = query.has('bake') ? null : loadSurfaces()
  const root = office()
  const atlas = unwrap(root)
  if (query.has('bake')) {
    await exportBake(root, atlas)
    window.exported = true
    return
  }
  const [bake] = await Promise.all([loadBake(atlas), images])
  const app = engine(root, bake)
  if (query.has('test')) {
    window.shot = (x, z, yaw, pitch = -9, height = 1.46, roll = 0, fov = 60.2) => {
      app.camera.fov = fov
      app.camera.updateProjectionMatrix()
      app.camera.position.set(x, height, z)
      app.camera.rotation.set(
        (pitch * Math.PI) / 180,
        (-yaw * Math.PI) / 180,
        (roll * Math.PI) / 180,
        'YXZ'
      )
      app.draw()
    }
    window.shot(1.02, 0.56, 22)
    loading.remove()
  } else {
    window.player = controls(app)
    requestAnimationFrame(() => {
      loading.style.opacity = 0
      setTimeout(() => loading.remove(), 400)
    })
  }
  try {
    await displayOutput(app, query.has('hdr'))
  } catch (e) {
    console.warn('Using SDR output', e)
  }
  if (query.has('test') || import.meta.env.DEV) window.app = app
  window.ready = true
  console.log('Lights', !!bake, JSON.stringify(app.renderer.info.render))
}
main().catch((e) => {
  loading.textContent = 'Unable to load the office. Check WebGL 2 and refresh.'
  console.error(e)
})
