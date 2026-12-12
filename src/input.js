import nipplejs from 'nipplejs'
export const touchScreen = matchMedia('(pointer: coarse)')
export const sideways = () => touchScreen.matches && innerHeight > innerWidth
export function axes(x, y) {
  return sideways() ? [y, -x] : [x, y]
}
export function joystick(zone, start, move) {
  let manager
  function mount() {
    manager?.destroy()
    manager = null
    move(0, 0)
    zone.hidden = !touchScreen.matches
    if (zone.hidden) return
    manager = nipplejs.create({
      zone,
      mode: 'static',
      position: { left: '50%', top: '50%' },
      size: 112,
      color: 'white',
      restOpacity: 0.77,
      fadeTime: 100
    })
    manager.on('start', start)
    manager.on('move', ({ data: { vector } }) => {
      let [x, y] = axes(vector.x, -vector.y)
      let length = Math.hypot(x, y)
      if (length < 0.09) return move(0, 0)
      const scale = Math.min(1, (length - 0.09) / 0.91) / length
      move(x * scale, y * scale)
    })
    manager.on('end', () => move(0, 0))
  }
  mount()
  touchScreen.addEventListener('change', mount)
  addEventListener('resize', mount)
}
