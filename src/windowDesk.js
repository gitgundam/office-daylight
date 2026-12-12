import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Local metres, origin at the middle of the frosted divider on the desktop.
// The close-up provides a useful metric reference: 19 mm spacing between keys.
const { PI, sin, cos } = Math
const unitBall = new T.SphereGeometry(1, 12, 8)
const black = 0x17171b
const ivory = 0xf1f0ee
const paper = 0xe9e5db
const wire = 0x19181a
const cherry = 0xaa2533

function fill(c, ink, x, y, w, h) {
  c.fillStyle = ink
  c.fillRect(x, y, w, h)
}
function text(c, ink, font, label, x, y) {
  c.fillStyle = ink
  c.font = font
  c.fillText(label, x, y)
}
function gradient(c, x, y, colors) {
  const g = c.createLinearGradient(0, 0, x, y)
  colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
  return g
}

function meshTools(h) {
  const { add, graphic, finish, randomStream } = h
  const gloss = finish(0xbdbbb8, 0.2, 0.82)
  function clear(opacity) {
    return new T.MeshStandardMaterial({
      color: 0xcad8df,
      opacity,
      transparent: true,
      depthWrite: false,
      roughness: 0.12,
      metalness: 0.13
    })
  }
  const film = clear(0.2),
    edge = clear(0.55)
  const rand = randomStream(374315)
  function print(name, w, h, draw, options) {
    return graphic('close-' + name, w, h, draw, options)
  }
  function round(g, m, x, y, z, w, h, d, r = 0.002, n = 1) {
    return add(g, new RoundedBoxGeometry(w, h, d, n, r), m, x, y, z)
  }
  function oval(g, m, x, y, z, rx, ry, rz) {
    return add(g, unitBall, m, x, y, z, rx, ry, rz)
  }
  function lathe(g, m, x, y, z, profile, n = 32) {
    return add(
      g,
      new T.LatheGeometry(
        profile.map(([r, h]) => new T.Vector2(r, h)),
        n
      ),
      m,
      x,
      y,
      z
    )
  }
  function ring(g, m, x, y, z, r, thickness, n = 28) {
    const torus = new T.TorusGeometry(r, thickness, 5, n)
    const p = add(g, torus, m, x, y, z)
    p.rotation.x = PI / 2
    return p
  }
  // Parametric fabric folds, mouse shell contours and folded paper.
  function patch(g, m, n, k, fn, reverse = false) {
    const pos = [],
      uv = [],
      ix = []
    for (let j = 0; j <= k; j++)
      for (let i = 0; i <= n; i++) {
        const x = i / n,
          y = j / k
        pos.push(...fn(x, y))
        uv.push(x, 1 - y)
        if (i === n || j === k) continue
        const a = j * (n + 1) + i,
          b = a + 1,
          c = a + n + 1,
          d = c + 1
        if (reverse) ix.push(a, b, c, b, d, c)
        else ix.push(a, c, b, b, c, d)
      }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(ix)
    geo.computeVertexNormals()
    return add(g, geo, m, 0, 0, 0)
  }
  return { ...h, print, round, oval, lathe, ring, patch, gloss, film, edge, rand }
}

// Separate, gently dimmed LCDs. Independent of the desk lighting so the
// UI remains readable with the window in frame and at grazing angles.
function lcd(h, secondary) {
  const material = h.print(
    secondary ? 'secondary' : 'primary',
    1536,
    864,
    (c, w, height) => {
      fill(
        c,
        gradient(
          c,
          130,
          height,
          secondary ? ['#f9ce96', '#ffcb99', '#e4bc9d'] : ['#ecd4a6', '#f9d9a5', '#f1cfaf']
        ),
        0,
        0,
        w,
        height
      )
      function shadePanel() {
        const falloff = c.createRadialGradient(
          secondary ? 170 : 545,
          118,
          0,
          secondary ? 170 : 545,
          118,
          secondary ? 1536 : 1130
        )
        falloff.addColorStop(0, '#130b0300')
        falloff.addColorStop(0.46, secondary ? '#130b031e' : '#130b030e')
        falloff.addColorStop(0.83, secondary ? '#130b0348' : '#130b032d')
        falloff.addColorStop(1, secondary ? '#130b035a' : '#130b033f')
        fill(c, falloff, 0, 0, w, height)
      }
      const chrome = secondary ? '#21191d' : '#303339'
      fill(c, chrome, 0, 0, w, 102)
      fill(c, secondary ? '#32232b' : '#465052', 0, 0, w, 29)
      text(
        c,
        '#e7cfb7',
        '14px sans-serif',
        '   ●       文件      编辑      查看      历史记录      书签      窗口      帮助',
        8,
        20
      )
      text(c, '#e9d7c6', '14px sans-serif', '◈     中     ⌁       78%      10:08', 1326, 20)
      fill(c, '#ffffff18', 242, 34, 195, 32)
      for (let i = 0; i < 7; i++) {
        const x = 58 + i * 193
        fill(c, ['#8c7a6c', '#809394', '#8e5a54'][i % 3], x, 44, 12, 12)
        text(
          c,
          '#cca98d',
          '12px sans-serif',
          ['工作空间', '文档和笔记', '研发任务', '产品需求', '项目进度', '日历', '团队消息'][i] +
            '                   ×',
          x + 21,
          54
        )
      }
      fill(c, '#0003', 161, 72, w - 313, 26)
      text(
        c,
        '#bea793',
        '16px sans-serif',
        '‹      ›      ↻      ⌂          ◇      workspace     /     team     /     notes',
        24,
        90
      )
      const side = secondary ? 204 : 239
      fill(c, gradient(c, 135, height, ['#0c0a0b', '#161213', '#3d3842']), 0, 102, side, height)
      if (secondary) {
        text(c, '#c8af98', '15px sans-serif', '  ✦     主页', 24, 132)
        text(c, '#452e20', '28px sans-serif', '正在载入工作空间', 719, 521)
        for (let j = 0; j < 8; j++) {
          c.globalAlpha = 0.12 + 0.11 * j
          fill(c, '#4a3831', 826 + 13 * cos(0.785 * j), 460 + 13 * sin(0.785 * j), 6, 6)
        }
        c.globalAlpha = 1
        shadePanel()
        return
      }
      for (const [i, title] of [
        '近期访问',
        '团队日历',
        '我的收藏',
        '工作计划',
        '项目列表',
        '任务详情',
        '研发日程',
        '共享文件'
      ].entries()) {
        const yy = 139 + i * 51
        const color = [
          '#d3893b',
          '#4c4239',
          '#ae4f40',
          '#5d8c82',
          '#2c3738',
          '#b86942',
          '#47625a',
          '#993f31'
        ][i]
        fill(c, color, 7, yy - 25, side - 15, 38)
        text(c, '#e5d9be', '16px sans-serif', '◈  ' + title, 29, yy)
      }
      fill(c, '#f2d0af', side, 146, 259, height - 146)
      fill(c, '#43262118', side, 101, w - side, 45)
      for (let i = 0; i < 8; i++)
        text(
          c,
          '#73594d',
          '13px sans-serif',
          ['◇ 工作台', '文档', '项目', '日程', '消息', '统计', '导出', '帮助'][i],
          side + 34 + i * 112,
          127
        )
      for (let i = 0; i < 6; i++) {
        if (i === 1) fill(c, '#af80bd36', side + 9, 196, 234, 34)
        text(
          c,
          '#795e48',
          '15px sans-serif',
          ['＋ 新建', '◈ 工作空间', '☷  近期笔记', '☆  我的收藏', '▦  团队文档', '▱ 归档'][i],
          side + 31,
          182 + i * 41
        )
      }
      text(c, '#8e735a', '14px sans-serif', '项目更新   /   10:02', 737, 338)
      text(c, '#593e31', 'bold 19px sans-serif', '工作区状态与计划', 738, 375)
      text(c, '#654c39', '16px sans-serif', '整理今天的任务列表，同步本周进度。', 738, 405)
      text(c, '#6d4c38', '16px sans-serif', '◉    已完成的事项', 765, 466)
      text(c, '#6d4c38', '16px sans-serif', '○    待处理的事项', 765, 502)
      fill(c, '#8d71624d', 742, 698, 565, 1)
      fill(c, '#a678600c', 742, 699, 566, 80)
      text(c, '#8a694c', '15px sans-serif', '添加评论…', 758, 731)
      fill(c, '#76508d', 1358, 538, 23, 15)
      fill(c, '#2d2426', side, height - 39, w - side, 39)
      for (let i = 0; i < 31; i++) {
        const x = 387 + i * 32
        c.fillStyle = ['#6d98aa', '#aa5540', '#825f93', '#578870', '#d99c41', '#b84a4d', '#647d9c'][i % 7]
        c.beginPath()
        c.roundRect(x, height - 32, 26, 26, 6)
        c.fill()
        text(
          c,
          '#f1ddc4',
          'bold 14px sans-serif',
          String.fromCharCode(65 + ((3 * i) % 26)),
          x + 8,
          height - 14
        )
      }
      shadePanel()
    },
    {
      color: 0x4b4b4c,
      roughness: 0.32,
      emissive: 0xffffff,
      emissiveIntensity: secondary ? 0.435 : 0.466
    }
  )
  material.userData.warm = true
  return material
}

function displays(g, h) {
  const { group, box, round, face, finish, cylinder, cord, gloss, print } = h
  const bezel = finish(0x14161b, 0.34),
    back = finish(0x242529, 0.48)
  function panel(parent, x, y, z, tilt, yaw, w, secondary) {
    const p = group(parent, x, y, z)
    p.rotation.set(tilt, yaw, 0, 'YXZ')
    const width = w - 0.012,
      height = (width * 9) / 16
    round(p, bezel, 0, 0.006, -0.012, w, height + 0.023, 0.022, 0.003)
    round(p, back, 0, -0.014, -0.03, w * 0.83, height * 0.63, 0.034, 0.012, 2)
    box(p, black, 0, -0.02, -0.05, 0.102, 0.12, 0.014)
    for (let i = 0; i < 20; i++)
      box(p, bezel, (i - 9.5) * 0.012, height * 0.235, -0.0471, 0.006, 0.022, 0.0005)
    face(p, lcd(h, secondary), 0, 0.01, 0, width, height)
    const lip = print(
      secondary ? 'right bezel' : 'left bezel',
      1024,
      32,
      (c, w, h) => {
        fill(c, gradient(c, 0, h, ['#181920', '#23262b', '#101016']), 0, 0, w, h)
        text(c, '#a7a8aa', 'italic 20px sans-serif', secondary ? 'AOC' : '◇', secondary ? 493 : 502, 23)
        fill(c, '#bfc9d4', 955, 24, 6, 2)
      },
      { roughness: 0.4 }
    )
    face(p, lip, 0, 0.002 - height * 0.5, 0.0005, w - 0.004, 0.015)
    const top = 0.017 + height / 2
    if (secondary) {
      // A small hinged clip on top of the thinner display.
      round(p, black, 0, top + 0.002, -0.011, 0.072, 0.007, 0.026)
      cord(
        p,
        black,
        [
          [-0.024, top, -0.013],
          [-0.02, top + 0.013, -0.012],
          [-0.014, top + 0.016, -0.012],
          [0.017, top + 0.015, -0.012],
          [0.022, top, -0.013]
        ],
        0.003,
        14,
        6
      )
    } else {
      box(p, bezel, 0, top - 0.001, -0.013, 0.062, 0.012, 0.062)
      cylinder(p, back, 0, top + 0.005, 0.018, 0.009, 0.51, 1, 20).rotation.z = PI / 2
      box(p, 0xd7d1c3, 0, top - 0.002, 0.023, 0.484, 0.002, 0.007)
    }
  }
  // Main panel and riser, skewed about five degrees from the desk edge.
  const shelf = group(g, -0.168, 0, 0.133, -0.071)
  const grain = print(
    'veneer',
    768,
    192,
    (c, w, h) => {
      fill(c, '#26262b', 0, 0, w, h)
      for (let i = 0; i < 320; i++) {
        const yy = i * 0.6
        fill(c, i % 5 === 0 ? '#ffffff06' : '#0000000d', 128 * sin(i * 2), yy, 770, 0.3)
      }
    },
    { roughness: 0.51 }
  )
  round(shelf, back, 0, 0.058, 0, 0.666, 0.013, 0.19, 0.002)
  face(shelf, grain, 0, 0.0647, 0, 0.662, 0.187, true)
  for (const s of [-1, 1]) {
    round(shelf, black, s * 0.308, 0.026, 0, 0.015, 0.052, 0.167)
    box(shelf, 0x343338, s * 0.304, 0.0025, 0, 0.029, 0.005, 0.171)
  }
  round(shelf, bezel, 0, 0.071, 0.003, 0.265, 0.012, 0.161, 0.004)
  round(shelf, back, 0, 0.223, -0.056, 0.054, 0.292, 0.045, 0.007)
  box(shelf, black, 0, 0.173, -0.079, 0.033, 0.052, 0.002)
  panel(g, -0.165, 0.342, 0.125, 0.009, -0.094, 0.608, false)
  // Two painted aluminium feet, wider than the books. Raised pads land on
  // the top cover while the outer tips overhang, as in the close-up.
  const base = group(g, 0.34, 0.079, 0.34, -0.69)
  cylinder(base, black, 0, 0.016, -0.076, 0.027, 0.026, 0.94, 24)
  cylinder(base, bezel, 0, 0.126, -0.076, 0.014, 0.22, 1, 24)
  cylinder(base, back, 0, 0.071, -0.076, 0.016, 0.093, 1, 24)
  for (const s of [-1, 1]) {
    const a = group(base, 0.071 * s, 0.011, -0.024, -s * 0.626)
    const leg = round(a, bezel, 0, 0, 0, 0.181, 0.011, 0.023, 0.003, 2)
    leg.rotation.z = -s * 0.026
    const v = leg.geometry.attributes.position
    for (let i = 0; i < v.count; i++) {
      const u = (s * v.getX(i)) / 0.181 + 0.5
      v.setZ(i, v.getZ(i) * (1.29 - 0.87 * u))
      v.setY(i, v.getY(i) * (1.14 - 0.49 * u))
    }
    box(a, black, -0.005 * s, -0.007, 0, 0.03, 0.008, 0.016)
    box(a, back, -0.029 * s, 0.0055, 0, 0.116, 0.003, 0.015).rotation.z = -s * 0.036
  }
  round(base, black, 0, 0.014, -0.112, 0.029, 0.019, 0.086)
  box(base, black, 0, 0.003, -0.133, 0.026, 0.006, 0.025)
  panel(g, 0.3685, 0.308, 0.311, -0.046, -0.679, 0.493, true)
  const outlet = group(g, 0.289, 0, 0.094, -0.043)
  round(outlet, 0xeae8e4, 0, 0.015, 0, 0.205, 0.03, 0.069, 0.004)
  for (let i = 0; i < 4; i++) {
    const x = i * 0.046 - 0.068
    for (const s of [-1, 1]) {
      box(outlet, 0x6a6969, x + 0.007 * s, 0.0301, -0.011, 0.0026, 0.0006, 0.007)
      box(outlet, 0x6a6969, x + 0.007 * s, 0.0301, 0.011, 0.0026, 0.0006, 0.007, -s * 0.53)
    }
    box(outlet, 0x807e79, x, 0.0301, 0.002, 0.0028, 0.0006, 0.006)
  }
  cord(
    g,
    0xccc9c3,
    [
      [0.382, 0.014, 0.095],
      [0.44, 0.01, 0.091],
      [0.477, 0.005, 0.052],
      [0.539, 0.005, 0.056]
    ],
    0.0035,
    12,
    6
  )
  cylinder(g, gloss, 0.536, 0.002, 0.073, 0.032, 0.004)
  cylinder(g, 0x898a8d, 0.536, 0.004, 0.073, 0.023, 0.003)
  cord(
    g,
    black,
    [
      [0.33, 0.248, 0.232],
      [0.351, 0.174, 0.188],
      [0.28, 0.062, 0.207],
      [0.275, 0.009, 0.164],
      [0.302, 0.004, 0.154],
      [0.45, 0.005, 0.137],
      [0.54, 0.004, 0.075]
    ],
    0.003,
    28,
    6
  )
  cord(
    g,
    wire,
    [
      [0.291, 0.262, 0.181],
      [0.299, 0.119, 0.144],
      [0.258, 0.031, 0.154],
      [0.188, 0.005, 0.128],
      [0.132, 0.005, 0.044],
      [-0.049, 0.006, 0.036]
    ],
    0.0025,
    29,
    6
  )
  return shelf
}

// The books are built as stacks of leaves between thin, overhanging covers.
// Striped page edges, bindings and sleeve ends stay visible at eye level.
function books(g, h) {
  const { group, box, round, print, face, patch, rand, cord } = h
  const leaves = print('pages', 256, 96, (c, w, h) => {
    fill(c, '#e6dece', 0, 0, w, h)
    for (let j = 0; j < 95; j++) fill(c, j % 3 ? '#b4af9d77' : '#f5f2eb88', 0, j, w, 0.3 + rand() * 0.7)
  })
  function volume(parent, x, y, z, yaw, w, d, t, color, title, design) {
    const a = group(parent, x, y, z, yaw)
    box(a, leaves, 0, t * 0.5, -0.001, w - 0.004, t - 0.003, d - 0.005)
    for (const yy of [0.001, t - 0.001]) round(a, color, 0, yy, 0, w, 0.002, d, 0.0007)
    round(a, color, 0, t * 0.5, d * 0.5 - 0.002, w - 0.001, t - 0.0006, 0.004, 0.0014)
    const spine = print(
      'spine-' + design,
      640,
      86,
      (c, w, h) => {
        fill(c, '#' + color.toString(16).padStart(6, '0'), 0, 0, w, h)
        if (design === 'illustrated') {
          for (let i = 0; i < 24; i++) {
            fill(c, ['#bf4435', '#f67b33', '#e6ce9b', '#164663', '#412728'][i % 5], i * 28, 8, 21, 64)
            fill(c, '#131419cc', i * 28 + 3, 22, 10, 36)
          }
        } else if (design === 'black') {
          for (let j = -1; j < 8; j++) {
            c.save()
            c.translate(94 * j, 43)
            c.rotate(-0.59)
            fill(c, '#43363a', 0, -95, 33, 190)
            c.restore()
          }
        }
        text(c, design === 'red' ? '#db6a5e' : '#eee2cb', 'bold 34px sans-serif', title, 28, 56)
        text(c, '#ecd7bb', '14px sans-serif', '图书出版', 541, 56)
        fill(c, '#e3d4ad', 16, 18, 2, 48)
      },
      { roughness: 0.57 }
    )
    face(a, spine, 0, t * 0.5, d * 0.5 + 0.0002, w - 0.003, t - 0.0025)
    return a
  }
  // First stack, angled toward the user, partially hidden under the V stand.
  const stack = group(g, 0.34, 0, 0.34, -0.69)
  volume(stack, -0.008, 0, -0.002, -0.035, 0.207, 0.157, 0.018, 0x542a2b, '', 'illustrated')
  volume(stack, 0.006, 0.018, 0.004, 0.056, 0.216, 0.155, 0.025, 0x75576a, '书  目', 'reference')
  const red = volume(stack, 0, 0.043, 0, 0.024, 0.214, 0.159, 0.036, 0xa72432, '', 'red')
  const decal = print('sticker', 96, 128, (c, w, h) => {
    fill(c, '#f0e6d0', 0, 0, w, h)
    fill(c, '#455470', 10, 9, 77, 71)
    fill(c, '#d8ab8a', 26, 32, 45, 44)
    text(c, '#9b3930', 'bold 21px sans-serif', '你好', 27, 109)
  })
  face(red, decal, 0.027, 0.0364, 0.046, 0.013, 0.017, true)
  // A rolled pale-blue scrap tucked under the left leg.
  const slip = group(red, -0.047, 0.0366, 0.044, 0.114)
  const sheet = new T.MeshStandardMaterial({ color: 0xc3ddda, side: T.DoubleSide, roughness: 0.8 })
  patch(slip, sheet, 14, 10, (u, v) => [
    (u - 0.5) * 0.081,
    0.0004 + 0.0011 * sin(8 * u + v) * sin(v * PI) + 0.002 * v,
    (v - 0.5) * 0.038
  ])
  patch(slip, sheet, 14, 6, (u, v) => [
    -0.04 + 0.005 * sin(5 * u),
    0.006 - 0.005 * cos(5 * u),
    (v - 0.5) * 0.038
  ])
  // Dark striped book and a bent envelope on the stack beside the window.
  const pile = group(g, 0.593, 0, 0.534, -1.558)
  volume(pile, 0, 0, 0, 0.02, 0.231, 0.157, 0.03, 0xa02730, '计算机系统基础   第三版', 'large')
  volume(pile, -0.004, 0.03, -0.009, -0.055, 0.222, 0.159, 0.037, 0x292329, '程序设计实践', 'black')
  const jacket = print('dust jacket', 512, 320, (c, w, h) => {
    fill(c, '#2d2730', 0, 0, w, h)
    for (let i = 0; i < 9; i++) fill(c, '#453e4b', i * 64, 0, 25, h)
    text(c, '#eee9e1', 'bold 38px serif', '程序设计实践', 54, 203)
    text(c, '#e8dcb2', '15px sans-serif', 'COMPUTER SCIENCE', 57, 239)
  })
  face(pile, jacket, -0.004, 0.0673, -0.009, 0.218, 0.154, true)
  const sleeve = group(pile, -0.017, 0.0675, 0.014, 0.086)
  const wrap = print(
    'folder',
    640,
    260,
    (c, w, h) => {
      fill(c, gradient(c, 120, 260, ['#4b6922', '#567931', '#668228']), 0, 0, w, h)
      c.fillStyle = '#d6bb25'
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(130, 42)
      c.lineTo(0, h)
      c.lineTo(w, h)
      c.lineTo(w, 0)
      c.lineTo(482, 110)
      c.lineTo(394, 14)
      c.lineTo(260, 168)
      c.closePath()
      c.fill()
      text(c, '#f3edc2', 'bold 24px sans-serif', '生活的每一天', 215, 84)
    },
    { side: T.DoubleSide, roughness: 0.48 }
  )
  round(sleeve, 0x627a25, 0, 0.011, 0, 0.218, 0.022, 0.09)
  box(sleeve, 0xd2b729, 0, 0.022, 0, 0.212, 0.002, 0.087)
  patch(sleeve, wrap, 24, 9, (u, v) => [
    (u - 0.5) * 0.217,
    0.023 + 0.004 * sin(8 * u) * v + 0.01 * v + 0.009 * (1 - v) * Math.abs(cos(u * 8)),
    (v - 0.5) * 0.089 + 0.003 * sin(15 * u) * v
  ])
  const paperFold = new T.MeshStandardMaterial({ color: 0x57702c, side: T.DoubleSide, roughness: 0.49 })
  patch(sleeve, paperFold, 16, 6, (u, v) => [
    (u - 0.5) * 0.207,
    0.031 + v * (0.008 + 0.005 * cos(13 * u)) + 0.006 * cos(u * 9),
    -0.037 + v * (0.063 - 0.02 * Math.abs(2 * u - 1)) + 0.005 * sin(9 * u)
  ])
  cord(
    sleeve,
    0x87974b,
    [
      [-0.105, 0.023, -0.035],
      [-0.086, 0.031, -0.024],
      [-0.033, 0.028, 0.008],
      [0.009, 0.022, 0.035]
    ],
    0.0006,
    15
  )
}

function figurine(g, h) {
  const { group, oval, cylinder, rod, film, edge, ring } = h
  const toy = group(g, 0.226, 0, 0.253, -0.23)
  cylinder(toy, film, 0, 0.002, 0, 0.032, 0.004, 1, 24)
  ring(toy, edge, 0, 0.003, 0, 0.031, 0.0011)
  rod(toy, edge, [-0.014, 0.003, -0.009], [-0.005, 0.04, -0.007], 0.002)
  const hair = 0x45312b,
    skin = 0xebbb95
  for (const s of [-1, 1]) {
    oval(toy, 0x423330, 0.005 * s, 0.009, 0.006, 0.0049, 0.0037, 0.0062)
    rod(toy, 0x53728b, [s * 0.005, 0.011, 0.005], [s * 0.003, 0.024, 0], 0.0031)
    rod(toy, 0xdb874c, [s * 0.007, 0.032, 0], [s * 0.012, 0.025, 0.007], 0.0036)
    oval(toy, skin, s * 0.012, 0.025, 0.007, 0.0031, 0.0035, 0.0031)
  }
  cylinder(toy, 0xe09c47, 0, 0.028, 0, 0.0094, 0.016, 0.84, 12)
  ring(toy, 0xb14d29, 0, 0.035, 0, 0.007, 0.0019, 16)
  const head = group(toy, 0, 0.05, 0.004, 0.78)
  head.rotation.x = 0.13
  head.rotation.z = 0.18
  oval(head, skin, 0, 0, 0, 0.016, 0.016, 0.014)
  oval(head, hair, 0, 0.004, -0.003, 0.0174, 0.017, 0.015)
  for (const s of [-1, 1]) {
    oval(head, skin, s * 0.015, -0.001, 0.004, 0.003, 0.004, 0.003)
    oval(head, 0x352728, s * 0.006, -0.002, 0.0128, 0.0014, 0.0022, 0.001)
    oval(head, 0xcc8671, s * 0.008, -0.005, 0.0115, 0.0027, 0.0013, 0.0007)
    oval(head, hair, s * 0.013, 0.004, 0.008, 0.0055, 0.012, 0.006).rotation.z = 0.32 * s
  }
  for (let j = 0; j < 5; j++)
    oval(
      head,
      j % 2 ? hair : 0x573a30,
      (j - 2) * 0.005,
      0.011 + sin(j) * 0.002,
      0.011,
      0.0049,
      0.009,
      0.0053
    ).rotation.z = -0.41
  for (let i = 0; i < 9; i++) {
    const angle = (i * PI * 2) / 9
    const lock = oval(
      head,
      i % 2 ? 0x593930 : 0x4f3529,
      0.0114 * sin(angle),
      0.011,
      0.0106 * cos(angle) - 0.002,
      0.0053,
      0.01,
      0.0048
    )
    lock.rotation.set(0.2, angle, 0.36, 'YXZ')
  }
  oval(head, 0x903d39, 0, -0.007, 0.0123, 0.002, 0.0008, 0.0008)
}

function sprayBottle(g, h) {
  const { group, lathe, ring, cylinder, film, edge, cord, box } = h
  const p = group(g, 0.274, 0, 0.531, -0.315)
  lathe(p, film, 0, 0, 0, [
    [0, 0],
    [0.014, 0],
    [0.016, 0.002],
    [0.016, 0.065],
    [0.015, 0.068],
    [0.009, 0.072],
    [0.009, 0.085]
  ])
  const glint = new T.MeshStandardMaterial({
    color: 0xdce8ed,
    emissive: 0xf0ebe4,
    emissiveIntensity: 0.29,
    roughness: 0.2,
    opacity: 0.66,
    transparent: true,
    depthWrite: false
  })
  cylinder(p, film, 0, 0.003, 0, 0.015, 0.004, 1, 22)
  for (const y of [0.003, 0.006]) ring(p, glint, 0, y, 0, 0.0137, 0.00068)
  for (const a of [-1.83, 0.24]) {
    const x = 0.016 * sin(a),
      z = 0.016 * cos(a)
    cord(
      p,
      glint,
      [
        [x, 0.01, z],
        [x, 0.05, z],
        [x, 0.064, z],
        [x * 0.89, 0.068, z * 0.89],
        [x * 0.57, 0.072, z * 0.57]
      ],
      0.00051,
      15
    )
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * PI) / 3
    box(p, edge, 0.008 * cos(a), 0.005, 0.008 * sin(a), 0.009, 0.003, 0.003, -a)
  }
  for (const y of [0.004, 0.064, 0.067]) ring(p, edge, 0, y, 0, 0.0151, 0.00072)
  for (const y of [0.073, 0.075, 0.077, 0.079]) ring(p, edge, 0, y, 0, 0.009, 0.0006, 18)
  cylinder(p, ivory, 0, 0.084, 0, 0.008, 0.012, 1, 20)
  cylinder(p, 0xe2e0dc, 0, 0.093, 0, 0.005, 0.007)
  cylinder(p, 0xf2f1ee, 0, 0.101, 0, 0.008, 0.012, 0.92, 20)
  cylinder(p, film, 0, 0.092, 0, 0.01, 0.035, 1, 22, true)
  box(p, 0x998f83, 0, 0.101, 0.0079, 0.003, 0.002, 0.0005)
  cord(
    p,
    0xece3da,
    [
      [0, 0.081, 0],
      [0, 0.054, 0],
      [0.003, 0.019, 0],
      [0.009, 0.004, 0]
    ],
    0.00086,
    12,
    5
  )
}

function tissues(g, h) {
  const { group, patch, print, round, cord, rand } = h
  const p = group(g, 0.039, 0, 0.366, -0.277)
  const wrapper = print(
    'tissue sleeve',
    384,
    184,
    (c, w, h) => {
      fill(c, gradient(c, w, h, ['#b9d1ee', '#efedf7', '#bedae8', '#dcdeec']), 0, 0, w, h)
      for (let j = 0; j < 84; j++) {
        c.fillStyle = ['#fff8', '#7bb8de36', '#797fd522', '#ffb3da45'][j % 4]
        const x = rand() * w,
          y = rand() * h
        for (let k = 0; k < 5; k++) {
          c.beginPath()
          c.ellipse(x + 8 * cos(k * 1.256), y + 8 * sin(k * 1.256), 5, 7, k * 1.256, 0, 2 * PI)
          c.fill()
        }
      }
      fill(c, '#465795', 10, 14, 71, 26)
      text(c, '#f3f9ff', 'italic bold 19px sans-serif', 'Soft', 19, 34)
      text(c, '#4773b4', 'bold 19px sans-serif', '柔润', 291, 141)
      text(c, '#7190b8', '12px sans-serif', '100 抽', 291, 159)
    },
    { roughness: 0.43 }
  )
  const m = round(p, wrapper, 0, 0.033, 0, 0.128, 0.066, 0.093, 0.01, 5)
  const pos = m.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const wrinkle = 0.0011 * sin(327 * x + 115 * z + 90 * y) + 0.0012 * cos(64 * x - 231 * y + 173 * z)
    pos.setXYZ(i, x + wrinkle, 0.99 * y + wrinkle * 0.65, z + wrinkle * 0.7)
  }
  for (const s of [-1, 1])
    cord(
      p,
      0xd9e3f2,
      [
        [0.064 * s, 0.012, 0.039],
        [0.064 * s, 0.047, 0],
        [0.063 * s, 0.061, -0.039]
      ],
      0.0011,
      9
    )
  const whitePaper = new T.MeshStandardMaterial({ color: 0xf4f3f4, roughness: 0.91, side: T.DoubleSide })
  round(p, 0xaab5c0, 0, 0.066, -0.004, 0.092, 0.003, 0.016, 0.0014)
  patch(p, whitePaper, 31, 12, (u, v) => [
    (u - 0.5) * (0.08 + v * 0.036) + 0.012 * sin(6 * u) * v,
    0.065 + 0.044 * v - 0.02 * v * v + v * 0.005 * cos(21 * u + 3 * v),
    -0.005 - 0.039 * v * v + 0.006 * v * sin(25 * u + 3 * v)
  ])
  for (let i = 0; i < 3; i++)
    patch(p, whitePaper, 24, 9, (u, v) => {
      const a = u - 0.5
      const crease = sin(27 * u + 3.15 * v + i) + 0.5 * cos(19 * u - 2 * v)
      return [
        a * (0.065 + v * (0.04 - i * 0.01)) + 0.009 * sin(4 * u) * v,
        0.064 +
          v * (0.035 + i * 0.007 - 0.032 * a * a + 0.005 * crease) -
          v ** 3 * (0.007 + Math.abs(a) * 0.015),
        -0.005 + 0.004 * crease + (i - 1) * (0.003 + 0.021 * v * v) + 0.006 * sin(11 * u) * v
      ]
    })
}

const rows = [
  'esc _:.6 F1 F2 F3 F4 _:.25 F5 F6 F7 F8 _:.25 F9 F10 F11 F12 del',
  '~ 1 2 3 4 5 6 7 8 9 0 - = bksp:2 _:.28 ins',
  'tab:1.5 Q W E R T Y U I O P [ ] |:1.5 _:.28 home',
  "caps:1.75 A S D F G H J K L ; ' enter:2.25 _:.28 end",
  'shift:2.25 Z X C V B N M , . / shift:1.75 ↑ _:.28 pg',
  'ctrl:1.25 alt:1.25 fn:1.25 space:6.25 alt fn ctrl _:.27 ← ↓ →'
]

function keycaps(h) {
  const unit = 0.019
  const caps = []
  rows.forEach((row, j) => {
    let x = 0
    for (const descriptor of row.split(' ')) {
      const [key, span = '1'] = descriptor.split(':')
      const w = Number(span)
      if (key !== '_') {
        const arrow = '↑←↓→'.includes(key)
        const dark = !arrow && (j === 0 ? !['esc', 'F5', 'F6', 'F7', 'F8'].includes(key) : key.length === 1)
        const color = arrow
          ? '#c52335'
          : dark
            ? '#29252c'
            : ['ins', 'home', 'end', 'pg'].includes(key)
              ? '#acabb1'
              : '#f5f4f2'
        caps.push({
          key,
          x: (x + w / 2) * unit - 0.1545,
          z: (j - 2.5) * unit + (j === 0 ? -0.007 : 0.003) + (arrow ? 0.004 : 0),
          w: w * unit - 0.0015,
          d: 0.0175,
          color,
          ink: dark || arrow ? '#e4e1e4' : key === 'esc' ? '#cb2840' : '#5f5b63'
        })
      }
      x += w
    }
  })
  const atlas = h.print(
    'legends',
    1536,
    768,
    (c, w, h) => {
      caps.forEach(({ key, color, ink }, i) => {
        const x = (i % 10) * 153,
          y = Math.floor(i / 10) * 84
        fill(c, color, x, y, 153, 84)
        if (key === 'space') {
          text(c, '#ca5148', 'bold 17px sans-serif', '✦', x + 109, y + 57)
          return
        }
        c.save()
        c.translate(x + 76, y + 38)
        c.scale(key.length === 1 ? 1.7 : 1.08, 1)
        c.textAlign = 'center'
        text(c, ink, 'bold 29px sans-serif', key, 0, 8)
        c.restore()
      })
    },
    { roughness: 0.59 }
  )
  const positions = [],
    uv = [],
    index = []
  // Three levels around each key create a tapered skirt and a chamfered,
  // rounded crown. The top face uses a different part of the legend atlas.
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ]
  caps.forEach(({ x, z, w, d }, i) => {
    const first = positions.length / 3
    const padX = (i % 10) * 153,
      padY = Math.floor(i / 10) * 84
    const n = 8
    for (const [level, y, inset] of [
      [0, 0, 0],
      [1, 0.0086, 0.001],
      [2, 0.0098, 0.0023]
    ]) {
      const rx = w / 2 - inset,
        rz = d / 2 - inset
      for (let j = 0; j < 4; j++) {
        const [sx, sz] = corners[j]
        for (let k = 0; k < 2; k++) {
          const vertical = (j + k) % 2 === 0
          const a = sx * (rx - (vertical ? 0 : 0.0016)),
            b = sz * (rz - (vertical ? 0.0016 : 0))
          positions.push(x + a, y, z + b)
          uv.push((padX + 76 + (69 * a) / rx) / 1536, 1 - (padY + 42 + (37 * b) / rz) / 768)
        }
      }
      if (level === 0) continue
      for (let j = 0; j < n; j++) {
        const a = first + (level - 1) * n + j,
          b = first + (level - 1) * n + ((j + 1) % n)
        index.push(a, a + n, b, b, a + n, b + n)
      }
    }
    const top = first + n * 2
    for (let j = 1; j < n - 1; j++) index.push(top, top + j + 1, top + j)
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return [geo, atlas]
}

function keyboard(g, h) {
  const { group, box, round, add, gloss, cylinder, ring, cord } = h
  const p = group(g, -0.087, 0.012, 0.538, -0.012)
  const board = group(p, 0, 0, 0)
  board.rotation.x = 0.06
  round(board, 0xe7e3e0, 0, 0, 0, 0.327, 0.0155, 0.142, 0.004, 2)
  round(board, 0xc9c4bf, 0, 0.008, 0, 0.313, 0.003, 0.126, 0.001)
  for (const s of [-1, 1])
    for (const sign of [-1, 1]) {
      cylinder(board, gloss, s * 0.159, 0.0083, 0.067 * sign, 0.0018, 0.0012, 1, 8)
      box(board, 0x665c56, s * 0.159, 0.009, 0.067 * sign, 0.0005, 0.0005, 0.002)
    }
  const [geo, mat] = keycaps(h)
  add(board, geo, mat, 0, 0.009, 0)
  cylinder(board, gloss, 0.146, 0.015, -0.055, 0.009, 0.012, 1, 24)
  cylinder(board, ivory, 0.146, 0.021, -0.055, 0.0088, 0.002, 1, 24)
  ring(board, 0xefefed, 0.146, 0.019, -0.055, 0.009, 0.0005)
  for (let i = 0; i < 3; i++)
    box(board, 0xb72f39, 0.039 + i * 0.002, 0.0187, 0.06, 0.0008, 0.0006, 0.007, 0.35)
  box(board, 0xbb4343, 0.146, 0.0223, -0.061, 0.0009, 0.0005, 0.004)
  // Partly uncoiled lead: each turn follows the curved centreline and
  // maintains the same clearance above the work surface.
  const coil = []
  for (let i = 0; i <= 240; i++) {
    const t = i / 240,
      a = t * 2 * PI * 28
    const x = -0.196 + 0.116 * t,
      z = 0.294 + 0.103 * t
    const wave = 0.014 * sin(t * PI) + 0.008 * cos(a)
    coil.push([x - 0.66 * wave, 0.0105 + 0.008 * sin(a), z + 0.75 * wave])
  }
  cord(g, wire, coil, 0.0019, 272, 6)
  cord(
    g,
    wire,
    [coil[240], [-0.09, 0.007, 0.42], [-0.088, 0.012, 0.438], [-0.088, 0.013, 0.459]],
    0.0019,
    13,
    6
  )
  box(g, black, -0.088, 0.013, 0.459, 0.009, 0.007, 0.017)
  cord(
    g,
    wire,
    [
      coil[0],
      [-0.221, 0.006, 0.298],
      [-0.267, 0.005, 0.313],
      [-0.329, 0.002, 0.324],
      [-0.35, 0.009, 0.256],
      [-0.356, 0.001, 0.142]
    ],
    0.0023,
    28,
    6
  )
  for (const [x, r, len] of [
    [-0.274, 0.005, 0.038],
    [-0.248, 0.004, 0.01],
    [-0.287, 0.006, 0.006]
  ]) {
    const sleeve = cylinder(g, x === -0.248 ? gloss : black, x, 0.006, 0.314 - (x + 0.274) * 0.25, r, len)
    sleeve.rotation.set(0, 0.235, -PI / 2, 'YXZ')
  }
}

function mouse(g, h) {
  const { group, patch, cord, finish, cylinder, oval } = h
  const p = group(g, 0.135, 0.001, 0.543, 0.187)
  const shell = finish(0xece8e6, 0.49)
  // Cross sections measured from the white mouse, with a narrower waist,
  // raked front buttons, high palm rest and separate skirt.
  const outline = [
    [0.012, 0.012],
    [0.024, 0.015],
    [0.029, 0.018],
    [0.03, 0.022],
    [0.029, 0.027],
    [0.028, 0.031],
    [0.03, 0.035],
    [0.032, 0.036],
    [0.033, 0.035],
    [0.032, 0.032],
    [0.027, 0.027],
    [0.021, 0.021],
    [0.009, 0.014]
  ]
  function contour(t) {
    const j = Math.min(11, Math.floor(t * 12)),
      u = t * 12 - j
    return outline[j].map((v, i) => v + (outline[j + 1][i] - v) * u)
  }
  const surface = (u, t) => {
    const [r, y] = contour(t),
      a = (u - 0.5) * PI
    return [
      r * sin(a),
      0.005 + y * Math.max(0, cos(a)) ** 0.68,
      (t - 0.5) * 0.118 + 0.005 * cos(a) * (2 * t - 1)
    ]
  }
  patch(p, shell, 28, 32, surface)
  patch(
    p,
    0xbfbab5,
    24,
    6,
    (t, v) => {
      const [r] = contour(t),
        a = (v + 0.5) * PI
      return [r * sin(a), 0.005 + 0.004 * cos(a), (t - 0.5) * 0.118]
    },
    true
  )
  for (const t of [0, 1])
    patch(
      p,
      shell,
      14,
      2,
      (u, v) => {
        const [x, y, z] = surface(u, t)
        return [x, v * y + 0.003 * (1 - v), z]
      },
      t === 1
    )
  cord(
    p,
    0x817f7c,
    [surface(0.5, 0.016), surface(0.5, 0.15), surface(0.5, 0.22), surface(0.5, 0.43)],
    0.00048,
    13,
    4
  )
  oval(p, 0x4d4746, 0, 0.028, -0.027, 0.004, 0.002, 0.011).rotation.x = -0.34
  cylinder(p, 0x363234, 0, 0.028, -0.027, 0.007, 0.005, 1, 18).rotation.z = PI / 2
  for (const z of [-0.008, 0.008]) {
    const button = oval(p, 0x302c31, -0.029, 0.017, z, 0.002, 0.0019, 0.0073)
    button.rotation.x = -0.13
  }
  cord(
    p,
    0xaaa5a1,
    [surface(0.09, 0.14), surface(0.14, 0.37), surface(0.13, 0.51), surface(0.06, 0.79)],
    0.00046,
    15,
    4
  )
}

function cups(g, h) {
  const { group, cylinder, ring, lathe, oval, print, finish, patch } = h
  // Pale glazed cup with a visible off-white lining and a real hollow rim.
  lathe(
    g,
    finish(0xabcbcf, 0.19),
    -0.427,
    0,
    0.254,
    [
      [0, 0.001],
      [0.025, 0.001],
      [0.03, 0.004],
      [0.031, 0.012],
      [0.043, 0.124],
      [0.043, 0.13],
      [0.042, 0.132],
      [0.04, 0.132]
    ],
    40
  )
  lathe(
    g,
    finish(0xe0d5bf, 0.3),
    -0.427,
    0,
    0.254,
    [
      [0.04, 0.132],
      [0.039, 0.125],
      [0.028, 0.017],
      [0.026, 0.01],
      [0, 0.01]
    ],
    40
  )
  ring(g, 0xd7cab4, -0.427, 0.131, 0.254, 0.041, 0.0017, 38)
  const p = group(g, -0.429, 0, 0.387, -0.33)
  const sleeve = print(
    'takeaway',
    768,
    442,
    (c, w, h) => {
      fill(
        c,
        gradient(c, 0, h, ['#b32b17', '#8a3222', '#602617', '#46221a', '#c78221', '#621b14', '#d49528']),
        0,
        0,
        w,
        h
      )
      fill(c, '#ecbb31', 0, 404, w, 38)
      for (let j = 0; j < 3; j++) {
        const x = j * 256
        fill(c, '#df5033af', x + 4, 16, 228, 28)
        fill(c, '#55261f93', x + 6, 202, 233, 83)
        text(c, '#f4d399', 'bold 23px sans-serif', '醇香系列   /   中焙', x + 16, 38)
        text(c, '#f6daaa', 'bold 54px serif', '鲜萃咖啡', x + 13, 163)
        text(c, '#f0d19b', 'bold 25px sans-serif', 'FRESH COFFEE', x + 25, 191)
        for (let i = 0; i < 7; i++) fill(c, '#edce9a', x + 28, 220 + i * 8, 176 + 18 * sin(i), 2)
        text(c, '#efd29e', '19px sans-serif', '享受此刻，享受早晨', x + 34, 372)
      }
      fill(c, '#fff0cc', 342, 53, 187, 107)
      text(c, '#302e2a', 'bold 18px sans-serif', '热美式   大杯', 355, 77)
      text(c, '#282527', '14px sans-serif', '10:04   取餐 037', 355, 98)
      for (let i = 0; i < 54; i++) fill(c, '#282527', 356 + i * 2.96, 114, i % 2 ? 1 : 2, 27)
      fill(c, '#e8e0c0', 265, 0, 3, h)
      fill(c, '#796956', 268, 0, 2, h)
    },
    { roughness: 0.5 }
  )
  cylinder(p, sleeve, 0, 0.073, 0, 0.031, 0.144, 1.42, 48).rotation.y = -2.27
  ring(p, 0xd7ab5c, 0, 0.002, 0, 0.0307, 0.0014)
  const poly = finish(0xf1edeb, 0.38)
  lathe(
    p,
    poly,
    0,
    0,
    0,
    [
      [0.043, 0.14],
      [0.046, 0.142],
      [0.0465, 0.148],
      [0.046, 0.15],
      [0.043, 0.152],
      [0.042, 0.159],
      [0.04, 0.161],
      [0.035, 0.161],
      [0.034, 0.158],
      [0.033, 0.157],
      [0.03, 0.157],
      [0.029, 0.159],
      [0, 0.159]
    ],
    48
  )
  ring(p, 0xe2dedb, 0, 0.146, 0, 0.0464, 0.00045, 40)
  oval(p, 0xc8c3ba, 0.002, 0.161, 0.037, 0.006, 0.0012, 0.0035)
  oval(p, 0x675a50, 0.002, 0.1616, 0.037, 0.0045, 0.0009, 0.0017)
  cylinder(p, 0x8b8985, 0, 0.1592, -0.024, 0.0008, 0.0004, 1, 10)
  const seal = new T.MeshStandardMaterial({ color: 0xf1ede6, roughness: 0.43, side: T.DoubleSide })
  patch(p, seal, 8, 5, (u, v) => [(u - 0.5) * 0.011, 0.162 + 0.0015 * sin(v * PI), 0.035 + v * 0.014])
}

function paperBag(g, h) {
  const { group, patch, print, cord } = h
  const bag = group(g, -0.608, 0, 0.495, 0.187)
  const red = new T.MeshStandardMaterial({ color: 0xb12639, roughness: 0.52, side: T.DoubleSide })
  const kraft = new T.MeshStandardMaterial({ color: 0xd7c4ae, roughness: 0.72, side: T.DoubleSide })
  const design = print(
    'bag',
    416,
    576,
    (c, w, h) => {
      fill(c, gradient(c, w, h, ['#bc2637', '#a51e32', '#c33041']), 0, 0, w, h)
      text(c, '#fff2e5', 'bold 64px sans-serif', '每一天', 184, 102)
      text(c, '#fff2e5', 'bold 64px sans-serif', '都值得', 184, 170)
      text(c, '#fff2e5', 'bold 64px sans-serif', '好好过', 184, 238)
      text(c, '#fff5ed', 'bold 18px sans-serif', 'HAVE A NICE DAY', 25, 512)
      fill(c, '#ffffff77', 22, 527, 219, 2)
      for (let i = 0; i < 41; i++) fill(c, '#ffffff07', i * 10, 0, 1, h)
    },
    { roughness: 0.47, side: T.DoubleSide }
  )
  const wrinkle = (u, v) =>
    0.0015 * sin(23 * u + 3 * v) * sin(13 * v) +
    0.0008 * sin(50 * u + 24 * v) +
    0.00055 * cos(107 * u - 22 * v)
  const height = (u, v) =>
    0.066 + 0.006 * sin(PI * u) * v + 0.006 * v * v + wrinkle(u, v) - 0.006 * sin(PI * v)
  patch(bag, design, 23, 29, (u, v) => [(u - 0.5) * 0.146, height(u, v), (v - 0.5) * 0.209])
  patch(bag, kraft, 8, 12, (u, v) => [(u - 0.5) * 0.143, 0.004 + wrinkle(u, v), (v - 0.5) * 0.209])
  patch(bag, red, 16, 7, (u, v) => [
    (u - 0.5) * 0.146,
    0.002 + height(u, 0) * v,
    -0.104 + 0.002 * sin(u * PI) * v
  ])
  for (const s of [-1, 1]) {
    patch(bag, red, 18, 10, (u, v) => [
      s * (0.073 - 0.014 * (1 - Math.abs(2 * v - 1)) + 0.0014 * sin(u * 23) * sin(v * PI)),
      0.002 * (1 - v) + v * height(s < 0 ? 0 : 1, u),
      (u - 0.5) * 0.208
    ])
    patch(bag, kraft, 10, 4, (u, v) => [
      s * (0.071 - 0.013 * (1 - Math.abs(v * 2 - 1))),
      0.004 + v * 0.064,
      0.071 + u * 0.031
    ])
  }
  patch(bag, kraft, 18, 4, (u, v) => [
    (u - 0.5) * 0.144,
    height(u, 0.5 + (v * 0.044 + 0.059) / 0.209) - 0.0035,
    v * 0.044 + 0.059
  ])
  for (const y of [0.006, 0.067]) {
    cord(
      bag,
      0xe6d7c5,
      [
        [-0.042, y, 0.084],
        [-0.036, y, 0.121],
        [-0.021, y - 0.003, 0.138],
        [0.021, y - 0.004, 0.139],
        [0.039, y, 0.123],
        [0.042, y, 0.084]
      ],
      0.0023,
      22,
      6
    )
  }
}

function chargingCase(g, h) {
  const { group, round, box, cord, gloss, cylinder, patch } = h
  const p = group(g, -0.223, 0, 0.371, -0.62)
  round(p, 0xdfdedb, 0, 0.012, 0, 0.058, 0.024, 0.044, 0.012, 4)
  round(p, 0xf1efef, 0, 0.013, -0.011, 0.058, 0.023, 0.026, 0.011, 3)
  box(p, 0xbdbbb9, 0, 0.0239, -0.006, 0.04, 0.0004, 0.00065)
  box(p, 0x89888a, 0, 0.012, 0.022, 0.011, 0.003, 0.001)
  box(p, black, 0, 0.012, 0.028, 0.009, 0.006, 0.014)
  cylinder(p, 0x748e67, 0, 0.0242, 0.008, 0.0007, 0.0005, 1, 8)
  cord(
    g,
    wire,
    [
      [-0.242, 0.012, 0.398],
      [-0.265, 0.005, 0.414],
      [-0.338, 0.002, 0.431],
      [-0.426, 0.002, 0.501],
      [-0.503, 0.003, 0.523],
      [-0.529, 0.004, 0.472],
      [-0.56, 0.024, 0.418],
      [-0.632, 0.013, 0.335],
      [-0.637, 0.005, 0.184],
      [-0.617, 0.004, 0.087]
    ],
    0.00175,
    52,
    6
  )
  cord(
    g,
    wire,
    [
      [-0.201, 0.011, 0.391],
      [-0.238, 0.003, 0.431],
      [-0.312, 0.001, 0.496],
      [-0.333, 0.001, 0.528],
      [-0.34, 0.001, 0.511],
      [-0.295, 0.001, 0.458],
      [-0.244, 0.002, 0.422],
      [-0.196, 0.011, 0.388]
    ],
    0.001,
    45,
    5
  )
  round(g, gloss, -0.247, 0.004, 0.428, 0.006, 0.006, 0.022).rotation.y = -0.817
  round(g, cherry, -0.264, 0.004, 0.44, 0.007, 0.008, 0.01).rotation.y = -0.31
  const cloth = group(g, -0.547, 0.002, 0.315, -0.31)
  const fabric = new T.MeshStandardMaterial({ color: 0xe0cfb2, roughness: 0.95, side: T.DoubleSide })
  for (let i = 0; i < 3; i++)
    patch(cloth, fabric, 12, 10, (u, v) => [
      (u - 0.5) * 0.126 + 0.004 * i * v,
      0.004 * i + 0.002 * sin(15 * u + 2 * v) + 0.0011 * cos(31 * v - 16 * u) + 0.005 * (1 - u) * v,
      (v - 0.5) * 0.152 - 0.004 * i * u
    ])
  patch(cloth, fabric, 14, 7, (u, v) => [
    0.062 - 0.104 * u * v,
    0.013 + 0.002 * sin(12 * v + u * 3) + 0.006 * v,
    0.065 - 0.123 * u * (1 - v)
  ])
  round(cloth, ivory, -0.027, 0.025, 0.016, 0.041, 0.028, 0.062, 0.006, 2).rotation.y = 0.413
  box(cloth, 0xa9a49d, -0.012, 0.026, 0.046, 0.015, 0.005, 0.004, 0.365)
  cord(
    cloth,
    0xe0ddd5,
    [
      [-0.045, 0.007, -0.054],
      [-0.068, 0.004, -0.076],
      [-0.102, 0.002, -0.025],
      [-0.098, 0.002, 0.043],
      [-0.052, 0.005, 0.059]
    ],
    0.0014,
    26
  )
}

function shelfDetails(g, s, h) {
  const { group, round, face, box, cord, rod, edge, film, ring, gloss, print, rand } = h
  // Flush grommet and small USB hub by the end of the cable run.
  const hub = group(g, -0.596, 0, 0.078, -0.14)
  box(hub, 0x706f6d, 0, 0.0015, 0, 0.131, 0.003, 0.078)
  round(hub, 0xb9b7b2, 0, 0.004, 0, 0.125, 0.006, 0.072)
  round(hub, black, 0, 0.008, 0, 0.101, 0.008, 0.049)
  for (const side of [-1, 1]) {
    box(hub, 0x49494b, 0.019 * side, 0.0125, 0, 0.025, 0.002, 0.024)
    for (const dir of [-1, 1]) box(hub, black, 0.019 * side, 0.0138, 0.006 * dir, 0.01, 0.001, 0.003)
  }
  round(hub, ivory, -0.027, 0.028, 0.006, 0.026, 0.032, 0.029)
  cord(
    hub,
    wire,
    [
      [-0.027, 0.044, 0.005],
      [-0.031, 0.065, 0.012],
      [0.001, 0.057, 0.028],
      [0.008, 0.005, 0.055],
      [0.045, 0.002, 0.061],
      [0.062, 0.002, 0.026],
      [0.044, 0.005, 0.02]
    ],
    0.0026,
    28,
    6
  )
  const transfer = print(
    'smudge',
    160,
    100,
    (c, w, h) => {
      for (let j = 0; j < 18; j++) {
        c.lineWidth = 0.7 + rand() * 6
        c.strokeStyle = 'rgba(140,65,71,.10)'
        c.beginPath()
        c.ellipse(
          72 + rand() * 17,
          47 + rand() * 16,
          32 + rand() * 19,
          12 + rand() * 11,
          -0.36,
          0.4 + rand() * 0.9,
          2.85
        )
        c.stroke()
      }
    },
    { transparent: true, opacity: 0.42, depthWrite: false, roughness: 1 }
  )
  face(g, transfer, -0.342, 0.00036, 0.454, 0.043, 0.032, true)
  // Printed mat partly tucked beneath the low shelf.
  const mat = print('desk mat', 512, 320, (c, w, h) => {
    fill(c, '#d5862b', 0, 0, w, h)
    for (let i = 0; i < 7; i++) {
      fill(
        c,
        ['#ae3026', '#3d6f3c', '#152d5a', '#71383f', '#4f6990', '#eaead4'][i % 6],
        8 + i * 71,
        10,
        65,
        291
      )
      for (let j = 0; j < 6; j++) {
        c.fillStyle = ['#442720', '#eee7c8', '#ce9748'][j % 3]
        c.beginPath()
        c.arc(25 + i * 71, 17 + rand() * 246, 9 + 12 * rand(), 0, PI * 2)
        c.fill()
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = 14 + i * 71
      fill(c, '#17172077', x, 212, 52, 78)
      text(c, '#eee2d3', 'bold 21px serif', '0' + (4 + i), x + 6, 238)
      for (let j = 0; j < 6; j++) fill(c, '#e8d7c481', x + 6, 246 + j * 6, 23 + rand() * 21, 2)
    }
    fill(c, '#fffefa', 376, 225, 120, 65)
    text(c, '#493b36', 'bold 15px sans-serif', '工作记录', 397, 253)
  })
  box(g, 0xc76923, -0.145, 0.003, 0.168, 0.338, 0.006, 0.219, 0.02)
  face(g, mat, -0.145, 0.0062, 0.168, 0.338, 0.219).rotation.set(-PI / 2, 0.02, 0, 'YXZ')
  // A couple of postcards and tickets left next to the monitor foot.
  const card = print('postcard', 320, 185, (c, w, h) => {
    fill(c, '#9cc4d9', 0, 0, w, h)
    fill(c, '#dac9aa', 0, 108, w, 78)
    for (let i = 0; i < 10; i++) {
      const x = 16 + rand() * w,
        y = 40 + rand() * 51
      fill(c, '#707675', x, y, 19, 137 - y)
      fill(c, '#bbbeb7', x + 4, y + 2, 8, 129 - y)
    }
    text(c, '#eee3d2', 'bold 21px serif', 'POSTCARD', 16, 40)
  })
  face(s, card, -0.223, 0.0652, -0.007, 0.159, 0.096).rotation.set(-PI / 2, -0.087, 0, 'YXZ')
  const pass = print('ticket', 256, 132, (c, w, h) => {
    fill(c, '#dab651', 0, 0, w, h)
    fill(c, '#39404a', 13, 8, 230, 115)
    fill(c, '#e4d8a7', 23, 17, 189, 94)
    text(c, '#52442e', 'bold 20px serif', 'ADMIT  ONE', 41, 51)
    text(c, '#816535', '14px monospace', 'Nº 127589', 48, 86)
    for (let i = 0; i < 19; i++) fill(c, '#d8ddcf', 223, i * 6 + 10, 13, 2)
  })
  face(s, pass, -0.229, 0.066, -0.014, 0.101, 0.061).rotation.set(-PI / 2, 0.31, 0, 'YXZ')
  round(s, 0xb25e35, -0.086, 0.078, -0.014, 0.049, 0.002, 0.06).rotation.y = -0.23
  h.cylinder(s, 0xd5c3a8, -0.092, 0.0796, -0.016, 0.014, 0.001)
  h.cylinder(s, 0x7d787d, -0.093, 0.0802, -0.014, 0.004, 0.0008)
  const protector = round(s, film, -0.224, 0.067, -0.008, 0.161, 0.0016, 0.096)
  protector.rotation.y = -0.082
  cord(
    s,
    edge,
    [
      [-0.275, 0.068, 0.035],
      [-0.268, 0.068, 0.023],
      [-0.236, 0.068, 0.029],
      [-0.211, 0.068, 0.027],
      [-0.18, 0.069, 0.021],
      [-0.163, 0.069, 0.008],
      [-0.193, 0.069, -0.002],
      [-0.215, 0.067, -0.003]
    ],
    0.0012,
    30
  )
  // Slightly tinted clear case with a raised camera surround and pale insert.
  const phone = group(s, -0.032, 0.078, 0.035, -0.619)
  round(phone, 0xd6ceca, 0, 0.001, 0, 0.067, 0.0019, 0.136, 0.0008)
  round(phone, film, 0, 0.003, 0, 0.077, 0.006, 0.151, 0.003, 2)
  for (const side of [-1, 1]) {
    round(phone, edge, side * 0.037, 0.007, 0, 0.003, 0.012, 0.145, 0.0015)
    round(phone, edge, 0, 0.007, side * 0.074, 0.073, 0.012, 0.003, 0.0015)
    round(phone, 0x89898d, side * 0.038, 0.007, -0.021, 0.001, 0.003, 0.021)
  }
  round(phone, edge, -0.016, 0.008, -0.052, 0.036, 0.006, 0.038, 0.002)
  for (const [x, z] of [
    [-0.023, -0.06],
    [-0.009, -0.053],
    [-0.023, -0.045]
  ])
    ring(phone, gloss, x, 0.011, z, 0.006, 0.00075, 16)
  for (const y of [-0.008, 0.008]) {
    const loop = ring(s, 0xa32533, -0.149, 0.068, 0.017 + y, 0.008, 0.0023, 16)
    loop.scale.x = 1.39
  }
  rod(s, gloss, [-0.143, 0.068, 0.017], [-0.098, 0.068, 0.034], 0.0026)
  rod(s, gloss, [-0.143, 0.068, 0.018], [-0.098, 0.068, 0.021], 0.0026)
  cord(
    phone,
    gloss,
    [
      [-0.036, 0.014, -0.049],
      [-0.036, 0.014, 0.062],
      [-0.033, 0.014, 0.071],
      [-0.025, 0.014, 0.073],
      [0.028, 0.014, 0.073],
      [0.036, 0.014, 0.067],
      [0.036, 0.014, -0.049]
    ],
    0.00052,
    36
  )
  const caseBody = group(s, 0.189, 0.065, 0.049, -0.206)
  round(caseBody, 0x16181b, 0, 0.017, 0, 0.063, 0.034, 0.054, 0.013, 3)
  round(caseBody, 0x343537, 0, 0.019, 0, 0.064, 0.002, 0.055, 0.0009)
  box(caseBody, 0x68686b, 0, 0.019, 0.028, 0.011, 0.003, 0.001)
  cord(
    s,
    ivory,
    [
      [0.201, 0.081, 0.045],
      [0.237, 0.068, 0.036],
      [0.269, 0.068, 0.038],
      [0.272, 0.071, 0.021],
      [0.231, 0.074, 0.031],
      [0.265, 0.076, 0.034],
      [0.258, 0.074, 0.049],
      [0.223, 0.071, 0.04]
    ],
    0.00185,
    32,
    5
  )
  box(s, 0xc6c6c5, 0.133, 0.069, 0.041, 0.077, 0.006, 0.026, -0.253)
  const clip = new T.MeshStandardMaterial({ color: 0xe7e3da, roughness: 0.6, side: T.DoubleSide })
  h.patch(s, clip, 12, 4, (u, v) => [
    0.117 + 0.045 * u,
    0.073 + 0.011 * v + 0.005 * cos(6 * u),
    0.042 + 0.023 * v + 0.008 * u
  ])
  cord(
    s,
    wire,
    [
      [0.086, 0.078, 0.018],
      [0.116, 0.079, 0.071],
      [0.133, 0.079, 0.043],
      [0.113, 0.079, 0.024],
      [0.091, 0.079, -0.011],
      [0.081, 0.107, -0.039]
    ],
    0.0017,
    28,
    5
  )
  for (const t of [-1, 1])
    cord(
      s,
      wire,
      [
        [0.087, 0.23 * t * 0.14 + 0.189, -0.027],
        [0.084, 0.154, 0.011],
        [0.094, 0.086, 0.033],
        [0.113, 0.074, 0.081],
        [0.137, 0.074, 0.086],
        [0.11, 0.08, 0.035],
        [0.078, 0.081, 0.013],
        [0.067, 0.08, 0.029],
        [0.092, 0.078, 0.082],
        [0.101, 0.077, 0.049]
      ],
      0.0018,
      44,
      5
    )
  cord(
    g,
    wire,
    [
      [-0.234, 0.213, 0.07],
      [-0.219, 0.126, 0.044],
      [-0.289, 0.085, 0.031],
      [-0.407, 0.079, 0.044],
      [-0.532, 0.061, 0.056],
      [-0.582, 0.008, 0.084],
      [-0.633, 0.006, 0.117],
      [-0.592, 0.005, 0.15],
      [-0.546, 0.005, 0.069],
      [-0.611, 0.009, 0.038],
      [-0.642, 0.017, 0.049],
      [-0.632, 0.018, 0.072]
    ],
    0.0026,
    43,
    6
  )
  cord(
    g,
    wire,
    [
      [-0.335, 0.003, 0.031],
      [-0.406, 0.003, 0.085],
      [-0.443, 0.007, 0.117],
      [-0.493, 0.003, 0.205],
      [-0.397, 0.003, 0.303],
      [-0.334, 0.006, 0.295],
      [-0.299, 0.011, 0.273],
      [-0.277, 0.02, 0.124]
    ],
    0.002,
    34,
    5
  )
}

export function windowDesk(g, helpers) {
  const h = meshTools(helpers)
  const shelf = displays(g, h)
  shelfDetails(g, shelf, h)
  books(g, h)
  figurine(g, h)
  sprayBottle(g, h)
  tissues(g, h)
  keyboard(g, h)
  mouse(g, h)
  cups(g, h)
  paperBag(g, h)
  chargingCase(g, h)
}
