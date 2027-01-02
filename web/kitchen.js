import * as T from 'three'
import {
  group,
  finish,
  box,
  cylinder,
  ball,
  ring,
  wire,
  paint,
  grain,
  panel,
  shadow,
  steel,
  black,
  turned,
} from './model.js'

const china = 0xf0ebe7
const ivory = 0xe3dfc8
const slate = finish(0x515664, 39, 0x565362)
const indigo = finish(0x232454, 60, 0x919aca)
const laminate = finish(0xa49a9a, 58, 0x54464d)
const colors = [0xc2452a, 0xeac753, 0x326661, 0x273873, 0xb7ae8d, 0x93273b]

function cabinet(parent, x, base, z, w, h, boxes) {
  const g = group(parent, x, base, z)
  box(g, slate, 0, h / 2, 0, w, h, 0.364, 0.005)
  box(g, 0x151523, 0, h / 2, 0.185, w - 0.049, h - 0.048, 0.016)
  for (const s of [-1, 1]) {
    box(g, slate, s * (w / 2 - 0.037), h / 2, 0.314, 0.074, h, 0.287, 0.005)
    box(g, slate, 0, h / 2 + s * (h / 2 - 0.037), 0.318, w - 0.138, 0.074, 0.287, 0.004)
    box(g, 0x38373f, s * (w / 2 - 0.073), h / 2, 0.454, 0.011, h - 0.139, 0.021)
  }
  const glass = finish(0x3c4956, 78, 0x8792a8, { transparent: true, opacity: 0.24, depthWrite: false })
  box(g, glass, 0, h / 2, 0.439, w - 0.123, h - 0.12, 0.009)
  boxes.forEach((brand, i) => {
    const height = 0.302 + 0.029 * Math.sin(6 * i + base)
    const width = (w - 0.172) / boxes.length
    const x = width * (i - (boxes.length - 1) / 2)
    box(g, colors[i % 6], x, 0.075 + height / 2, 0.322, width - 0.004, height, 0.184)
    panel(g, brand, x, 0.075 + height / 2, 0.415, width - 0.006, height)
  })
}

function clippings() {
  return ['NEWS', 'RACING', 'SCHEDULE', 'MENU', 'SPORTS', 'PHOTO', 'WEEK'].map((name, i) =>
    paint(126, 178, (c, w, h) => {
      c.fillStyle = ['#f5f3e4', '#ebe8ce', '#fff6dc', '#f9e282', '#ede9e5', '#fff8ec', '#ebede1'][i]
      c.fillRect(0, 0, w, h)
      c.fillStyle = i % 2 ? '#0c2460' : '#b32225'
      c.font = '18px Broadcast'
      c.fillText(name, 6, 22, w - 12)
      c.fillRect(5, 28, 116, 3)
      for (let j = 0; j < 16; j++) {
        c.fillStyle = j % 4 ? '#555549' : '#b33a2e'
        c.fillRect(7, 36 + j * 8, 37, 3)
        c.fillRect(51, 36 + j * 8, 53 + (j % 4) * 4, 3)
      }
      if ([1, 5, 4, 0].includes(i)) {
        const sky = c.createLinearGradient(0, 38, 0, 171)
        sky.addColorStop(0, i === 4 ? '#40734f' : '#746693')
        sky.addColorStop(0.64, '#e1ccbc')
        sky.addColorStop(0.65, '#464242')
        sky.addColorStop(1, '#262027')
        c.fillStyle = sky
        c.fillRect(7, 36, 113, 134)
        if (i === 1 || i === 0) {
          c.fillStyle = i === 1 ? '#bd2128' : '#d6ccb7'
          c.beginPath()
          c.roundRect(15, 100, 97, 25, 10)
          c.roundRect(39, 87, 49, 22, 8)
          c.fill()
          c.fillStyle = '#17121a'
          c.fillRect(45, 90, 37, 11)
          for (const x of [36, 94]) {
            c.beginPath()
            c.arc(x, 124, 11, 0, Math.PI * 2)
            c.fill()
          }
        } else {
          for (let x = 12; x < 110; x += 18) c.fillRect(x, 74 + (x % 29), 13, 58)
          c.fillStyle = '#e7d99e'
          c.fillRect(16, 139, 96, 4)
        }
      }
      grain(c, w, h, 35)
    }),
  )
}

function fridge(scene, brands) {
  const g = group(scene, -3.456, 0, 1.357)
  g.rotation.y = 2.947
  shadow(g, 0, 0, 0, 1.16, 1.036)
  box(g, black, 0, 0.079, 0, 0.855, 0.151, 0.774)
  box(g, 0xc1baa4, 0, 0.943, 0, 0.931, 1.717, 0.778, 0.024)
  box(g, 0x312c30, 0, 0.939, 0.394, 0.911, 1.723, 0.038)
  for (const s of [-1, 1]) {
    box(g, ivory, s * 0.228, 0.945, 0.449, 0.448, 1.705, 0.097, 0.017)
    box(g, steel, s * 0.021, 0.945, 0.508, 0.027, 1.684, 0.027, 0.004)
    box(g, 0x554c42, s * 0.029, 0.94, 0.534, 0.021, 0.912, 0.027, 0.006)
  }
  box(g, steel, -0.234, 0.869, 0.502, 0.387, 0.363, 0.027, 0.008)
  box(g, black, -0.234, 0.876, 0.518, 0.368, 0.33, 0.019)
  for (const x of [-0.312, -0.161]) {
    box(g, 0x393436, x, 0.845, 0.532, 0.076, 0.135, 0.007)
    box(g, steel, x, 0.912, 0.541, 0.058, 0.022, 0.014)
  }
  for (let j = 0; j < 5; j++) box(g, 0x5c534e, -0.231, 1.014 - j * 0.008, 0.535, 0.339, 0.003, 0.003)
  const notes = clippings()
  for (const [i, x, y, w, h, angle] of [
    [0, -0.258, 1.55, 0.224, 0.317, 0.041],
    [4, -0.142, 1.416, 0.142, 0.163, -0.06],
    [2, 0.136, 1.611, 0.155, 0.293, -0.053],
    [3, 0.089, 1.366, 0.087, 0.203, 0.064],
    [6, 0.186, 1.216, 0.172, 0.195, 0.014],
    [5, 0.351, 1.287, 0.118, 0.173, -0.072],
    [1, 0.246, 0.984, 0.244, 0.168, 0.143],
    [6, 0.321, 1.702, 0.175, 0.109, -0.042],
  ]) {
    const z = 0.499 + i * 0.001
    panel(g, notes[i], x, y, z, w, h).rotation.z = angle
    cylinder(g, colors[i % 6], x - w * 0.26, y + h * 0.39, 0.513, 0.015, 0.013).rotation.x = Math.PI / 2
  }
  const race = paint(160, 162, (c, w, h) => {
    c.fillStyle = '#f1eacb'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 3; j++) {
        c.fillStyle = (i + j) % 2 ? '#172044' : '#eee8c9'
        c.fillRect(i * 20, j * 20, 20, 20)
      }
    c.fillStyle = '#ae231e'
    c.font = '48px Broadcast'
    c.fillText('GT', 42, 116)
    c.fillStyle = '#1c2157'
    c.fillRect(21, 128, 121, 11)
  })
  panel(g, race, 0.326, 1.539, 0.51, 0.169, 0.169).rotation.z = 0.25
  for (let i = 0; i < 4; i++) {
    const x = -0.376 + i * 0.084
    box(g, colors[i], x, 1.154 + 0.012 * Math.sin(i * 2), 0.508, 0.049, 0.068, 0.015, 0.003).rotation.z =
      0.21 * Math.sin(i)
    ball(g, ivory, x, 1.164, 0.519, 0.012)
  }
  for (const x of [-0.238, 0.245])
    cabinet(g, x, 1.959, -0.069, 0.479, 0.576, brands.slice(x < 0 ? 0 : 4, x < 0 ? 4 : 8))
  const bread = group(g, 0.057, 1.864, 0.222)
  ball(bread, 0xe29c36, 0, 0, 0, 1).scale.set(0.214, 0.071, 0.086)
  box(bread, 0xb32922, 0.029, 0, 0.073, 0.159, 0.066, 0.027, 0.013)
  cylinder(bread, 0xeec73e, -0.232, 0, 0, 0.079, 0.109, 0.024).rotation.z = -1.57
  turned(
    g,
    china,
    [
      [0, 0],
      [0.079, 0],
      [0.126, 0.051],
      [0.137, 0.088],
      [0.126, 0.088],
      [0, 0.007],
    ],
    -0.295,
    1.803,
    0.226,
  )
  cylinder(g, china, 0.35, 1.854, 0.239, 0.048, 0.108)
  ring(g, china, 0.402, 1.855, 0.239, 0.029, 0.008).rotation.x = 0
}

function worktop(k, brands) {
  box(k, 0x89827a, 0, 0.438, 0.356, 2.911, 0.876, 0.702)
  box(k, laminate, 0, 0.902, 0.356, 2.932, 0.063, 0.744, 0.008)
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.48
    for (const [y, h] of [
      [0.37, 0.548],
      [0.757, 0.171],
    ]) {
      box(k, 0xaba595, x, y, 0.716, 0.459, h, 0.039, 0.008)
      box(k, 0x817f79, x, y, 0.739, 0.368, h - 0.065, 0.012)
      box(k, steel, x, y + 0.024, 0.763, 0.145, 0.016, 0.046, 0.006)
    }
    cabinet(k, x, 1.94, 0.006, 0.478, 0.64, brands.slice(i, i + 4))
  }
  for (let i = 0; i < 19; i++)
    for (let j = 0; j < 7; j++)
      box(k, 0xcac5ba, -1.398 + i * 0.155, 1.004 + j * 0.151, 0.029, 0.151, 0.147, 0.032)
  for (const x of [-1.201, 1.201]) cabinet(k, x, 1.441, 0.006, 0.478, 0.503, brands.slice(0, 4))
  box(k, slate, 0, 1.475, 0.24, 1.96, 0.046, 0.487)
  for (let i = 0; i < 21; i++) {
    const x = -0.903 + 0.09 * i
    const h = 0.344 + 0.044 * Math.sin(i * 11)
    box(k, colors[i % 6], x, 1.499 + h / 2, 0.316, 0.085, h, 0.237)
    panel(k, brands[i % brands.length], x, 1.499 + h / 2, 0.436, 0.085, h)
  }
  const oven = group(k, -1.058, 1.084, 0.445)
  box(oven, ivory, 0, 0, 0, 0.604, 0.301, 0.388, 0.017)
  box(oven, 0x35343a, -0.054, 0, 0.195, 0.446, 0.223, 0.008, 0.004)
  box(oven, black, 0.234, 0.072, 0.196, 0.083, 0.049, 0.004)
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++)
      box(oven, 0x757067, 0.21 + 0.025 * j, 0.017 - 0.027 * i, 0.198, 0.02, 0.02, 0.005)
  for (const x of [-0.56, 0.278, 1.09]) {
    cylinder(k, 0x795138, x, 1.03, 0.247, 0.067, 0.196)
    cylinder(k, 0x352a31, x, 1.137, 0.247, 0.071, 0.019)
  }
  box(k, steel, 0.02, 0.94, 0.376, 0.666, 0.013, 0.427, 0.005)
  box(k, 0x504c4e, 0.02, 0.948, 0.376, 0.59, 0.006, 0.363)
  wire(
    k,
    steel,
    [
      [0, 0.94, 0.141],
      [0, 1.193, 0.14],
      [0, 1.264, 0.253],
      [0, 1.15, 0.352],
    ],
    0.019,
  )
  for (const x of [-0.106, 0.106]) cylinder(k, steel, x, 0.991, 0.144, 0.023, 0.105)
  cylinder(k, china, 0.612, 1.365, 0.292, 0.067, 0.326).rotation.z = 1.571
  const under = new T.PointLight(0xffda9f, 0.43, 1.44)
  under.position.set(-0.713, 1.34, 0.369)
  k.add(under)
}

function peninsula(scene) {
  const bar = group(scene, -2.918, 0, -0.369)
  bar.rotation.y = 1.8
  box(bar, 0x9e9997, 0, 0.478, 0, 1.923, 0.956, 0.598)
  box(bar, 0x494047, 0, 0.047, 0, 1.933, 0.091, 0.612)
  for (let i = 0; i < 21; i++) box(bar, 0xb9b1a2, (i - 10) * 0.091, 0.49, 0.305, 0.089, 0.845, 0.024, 0.003)
  box(bar, laminate, 0, 0.961, 0.05, 2.055, 0.065, 0.803, 0.008)
  shadow(bar, 0, 0, 0, 2.164, 0.819)
  for (const [x, angle] of [
    [-0.715, 0.064],
    [-0.118, -0.136],
  ]) {
    const seat = group(bar, x, 0, 0.609)
    seat.rotation.y = angle
    shadow(seat, 0, 0, 0, 0.493, 0.476)
    box(seat, indigo, 0, 0.711, 0, 0.373, 0.049, 0.366, 0.021)
    box(seat, indigo, 0, 0.676, 0, 0.298, 0.044, 0.296, 0.007)
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        const leg = box(seat, indigo, s * 0.146, 0.338, t * 0.146, 0.042, 0.677, 0.042, 0.005)
        leg.rotation.x = -t * 0.115
        leg.rotation.z = s * 0.115
      }
      for (const y of [0.163, 0.418]) {
        const r = 0.183 - y * 0.115
        box(seat, indigo, 0, y, s * r, 2 * r, 0.034, 0.031, 0.004)
        box(seat, indigo, s * r, y + 0.027, 0, 0.03, 0.034, 2 * r, 0.004)
      }
    }
  }
  const board = group(bar, -0.568, 0.995, 0.062)
  board.rotation.y = 0.062
  shadow(board, 0, 0, 0, 0.655, 0.495)
  for (let i = 0; i < 13; i++)
    box(
      board,
      [0xdb9c55, 0xeeaf6d, 0xdeaa65, 0xd5954f][i % 4],
      0,
      0.024,
      (i - 6) * 0.032,
      0.587,
      0.046,
      0.032,
      0.002,
    )
  box(board, 0x723316, -0.295, 0.024, 0, 0.004, 0.014, 0.139, 0.002)
  const phone = group(bar, -0.574, 1.018, 0.342)
  phone.rotation.y = -0.172
  box(phone, black, 0, 0, 0, 0.216, 0.041, 0.063, 0.014)
  for (const x of [-0.08, 0.08]) box(phone, black, x, 0.012, 0, 0.055, 0.045, 0.061, 0.012)
  cylinder(phone, steel, 0.155, 0, 0, 0.006, 0.117).rotation.z = 1.57
  const block = group(bar, 0.079, 1.102, -0.091)
  block.rotation.z = 0.171
  box(block, 0xaa6d3d, 0, 0, 0, 0.117, 0.231, 0.165, 0.009)
  for (let i = 0; i < 5; i++)
    box(block, ivory, 0, 0.175 - i * 0.006, (i - 2) * 0.029, 0.029, 0.132, 0.021, 0.006)
  const fruit = group(bar, 0.542, 0.996, 0.039)
  turned(fruit, steel, [
    [0, 0],
    [0.086, 0],
    [0.18, 0.081],
    [0.193, 0.124],
    [0.182, 0.124],
    [0, 0.018],
  ])
  for (let i = 0; i < 4; i++) {
    ball(
      fruit,
      i % 2 ? 0xd63f1c : 0xf49a32,
      0.102 * Math.cos(i * 1.71),
      0.139,
      0.097 * Math.sin(i * 1.71),
      0.061,
    )
    wire(
      fruit,
      0xf1cc3f,
      [
        [-0.18, 0.296, i * 0.031],
        [-0.1, 0.193, i * 0.031],
        [0.045, 0.164, i * 0.031],
      ],
      0.019,
    )
  }
  box(bar, ivory, 0.227, 1.051, 0.29, 0.154, 0.119, 0.053, 0.008)
  box(bar, steel, 0.227, 1.039, 0.32, 0.111, 0.093, 0.009, 0.004)
}

export function kitchen(scene) {
  const brands = [
    'CORN FLAKES',
    'Honey Comb',
    'WHEATIES',
    'KIX',
    'Cheerios',
    'LIFE',
    'Chex',
    'CRISPIX',
    'Raisin Bran',
    'Total',
    'Trix',
    'FROOT LOOPS',
  ].map((name, i) =>
    paint(112, 462, (c, w, h) => {
      const label = ['#d13421', '#f5c631', '#f76317', '#3864ad', '#fcdf62', '#ede1c9'][i % 6]
      c.fillStyle = label
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#f0e8d4'
      c.fillRect(6, 73, w - 12, h - 87)
      c.font = '25px Broadcast'
      c.fillStyle = i % 6 === 1 ? '#422c29' : '#ffffff'
      c.fillText(name, 5, 45, w - 10)
      c.fillStyle = '#432f2b'
      c.font = '14px Broadcast'
      c.fillText('Nutrition Facts', 10, 109, 89)
      for (let j = 0; j < 42; j++) c.fillRect(11, 117 + j * 7, j % 5 ? 56 + (j % 8) * 3 : 87, j % 5 ? 1 : 4)
      grain(c, w, h, 19)
    }),
  )
  fridge(scene, brands)
  const k = group(scene, -4.277, 0, -0.95)
  k.rotation.y = Math.PI / 2
  worktop(k, brands)
  peninsula(scene)
}
