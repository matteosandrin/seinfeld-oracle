import { baseballPrint, cityWindow, streetPhoto } from './prints.js'
import {
  ball,
  black,
  box,
  brass,
  cylinder,
  finish,
  grain,
  group,
  paint,
  panel,
  ring,
  shadow,
  steel,
  topPanel,
  wire,
} from './model.js'

const graphite = finish(0x242429, 45, 0x575455)
const ivory = 0xe4dfcd
const height = 0.754

function windowWall(side) {
  const window = group(side, 0.65, 0, 0.084)
  const casing = 0x9b9584
  const enamel = 0xc4bcaa
  box(window, casing, 0, 1.57, 0, 2.34, 1.66, 0.14)
  panel(window, cityWindow(), 0, 1.57, 0.071, 2.21, 1.52, true)
  for (const x of [-1.12, 0, 1.12]) {
    box(window, casing, x, 1.57, 0.086, 0.115, 1.66, 0.1)
    for (const s of [-1, 1]) box(window, enamel, x + s * 0.043, 1.57, 0.14, 0.012, 1.61, 0.014)
  }
  for (const y of [0.797, 1.57, 2.343])
    box(window, casing, 0, y, 0.088, 2.34, y === 1.57 ? 0.041 : 0.111, 0.069)
  for (const s of [-1, 1]) {
    const x = 1.12 * s
    box(window, casing, x, 2.343, 0.132, 0.132, 0.132, 0.048)
    ring(window, enamel, x, 2.343, 0.159, 0.045, 0.008).rotation.x = 0
    cylinder(window, casing, x, 2.343, 0.163, 0.025, 0.01).rotation.x = Math.PI / 2
    const sash = group(window, 0.56 * s, 0, 0.123)
    for (const dx of [-0.31, 0, 0.31]) box(sash, casing, dx, 1.57, -0.03, 0.028, 1.46, 0.032)
    for (let i = 0; i < 32; i++)
      box(sash, enamel, 0, 2.278 - i * 0.046, 0, 1.009, 0.005, 0.049).rotation.x = -0.27
    for (const dx of [-0.347, 0.347]) cylinder(sash, casing, dx, 1.565, 0.027, 0.004, 1.47)
  }
  box(window, enamel, 0, 0.76, 0.089, 2.4, 0.047, 0.28, 0.006)
  const radiator = group(window, 0.03, 0, 0.09)
  const iron = finish(0xc9c6bc, 42, 0x827666)
  for (let i = 0; i < 21; i++) {
    const x = (i - 10) * 0.09
    box(radiator, iron, x, 0.389, 0, 0.053, 0.586, 0.16, 0.026)
    if (i % 10 === 0) box(radiator, iron, x, 0.068, 0, 0.039, 0.136, 0.127, 0.01)
  }
  for (const y of [0.163, 0.621]) cylinder(radiator, 0x918b80, 0, y, 0, 0.039, 1.91).rotation.z = Math.PI / 2
  shadow(radiator, 0, 0, 0, 2, 0.43)
}

function deskFrame(desk) {
  const surface = paint(512, 256, (c, w, h) => {
    c.fillStyle = '#484241'
    c.fillRect(0, 0, w, h)
    grain(c, w, h, 27)
  })
  shadow(desk, 0, 0, 0, 1.2, 0.64, 0.48)
  box(desk, graphite, 0, height - 0.015, 0, 1.24, 0.029, 0.68, 0.013)
  topPanel(desk, surface, 0, height, 0, 1.217, 0.658)
  for (const x of [-0.455, 0.327]) {
    for (const z of [-0.25, 0.25]) {
      cylinder(desk, black, x, 0.368, z, 0.015, 0.722)
      cylinder(desk, graphite, x, 0.01, z, 0.022, 0.02)
    }
    for (const y of [0.087, 0.526, 0.715]) box(desk, black, x, y, 0, 0.02, 0.018, 0.51)
    for (let i = 0; i < 6; i++)
      box(desk, black, x, 0.621, (i - 2.5) * 0.082, 0.009, 0.202, 0.01).rotation.x = i % 2 ? 0.43 : -0.43
  }
  box(desk, black, -0.064, 0.646, -0.25, 0.793, 0.024, 0.017)
  const bin = group(desk, 0.494, 0, -0.066)
  bin.scale.setScalar(0.925)
  shadow(bin, 0, 0, 0, 0.37, 0.37)
  cylinder(bin, graphite, 0, 0.207, 0, 0.138, 0.414, 0.15)
  ring(bin, black, 0, 0.41, 0, 0.149, 0.006)
  ball(bin, graphite, 0, 0.413, 0, 0.151)
  const flap = group(bin, 0, 0.413, 0)
  flap.rotation.x = -0.64
  cylinder(flap, black, 0, 0, 0.133, 0.077, 0.01).rotation.x = Math.PI / 2
  cylinder(flap, 0x343339, 0, 0, 0.14, 0.069, 0.01).rotation.x = Math.PI / 2
}

function officeChair(desk) {
  const chair = group(desk, -0.137, 0, 0.685)
  chair.rotation.y = 0.114
  shadow(chair, 0, 0, 0, 0.68, 0.64)
  cylinder(chair, steel, 0, 0.25, 0, 0.024, 0.34)
  cylinder(chair, graphite, 0, 0.206, 0, 0.043, 0.25)
  for (let i = 0; i < 5; i++) {
    const foot = group(chair)
    foot.rotation.y = (i * 2 * Math.PI) / 5
    box(foot, graphite, 0, 0.094, 0.142, 0.044, 0.036, 0.289, 0.009).rotation.x = 0.116
    cylinder(foot, black, 0, 0.035, 0.266, 0.035, 0.049).rotation.z = Math.PI / 2
  }
  const blue = finish(0x1f387a, 9, 0x29283a)
  box(chair, black, 0, 0.408, 0, 0.417, 0.059, 0.396, 0.029)
  box(chair, blue, 0, 0.458, 0, 0.46, 0.09, 0.437, 0.045)
  box(chair, graphite, 0, 0.574, 0.227, 0.064, 0.382, 0.034).rotation.x = 0.2
  const back = group(chair, 0, 0.772, 0.226)
  back.rotation.x = 0.25
  box(back, graphite, 0, 0, 0.032, 0.398, 0.326, 0.06, 0.03)
  box(back, blue, 0, 0, -0.004, 0.42, 0.35, 0.106, 0.053)
}

function macintosh(top) {
  const mac = group(top, -0.296, 0, -0.104)
  mac.rotation.y = 0.158
  const plastic = finish(0xd7d3c5, 21, 0x3d3a37)
  shadow(mac, 0, 0, 0, 0.412, 0.419)
  box(mac, 0x867f73, 0, 0.011, 0, 0.366, 0.022, 0.35, 0.008)
  box(mac, plastic, 0, 0.057, 0, 0.399, 0.087, 0.37, 0.009)
  box(mac, ivory, 0, 0.057, 0.181, 0.4, 0.087, 0.018, 0.006)
  box(mac, graphite, 0.096, 0.065, 0.191, 0.137, 0.006, 0.004)
  box(mac, 0x98958e, 0.015, 0.04, 0.191, 0.306, 0.002, 0.002)
  for (const [i, color] of [0x629c43, 0xf5bc2b, 0xe9672d, 0xc5263a, 0x773790, 0x3583ae].entries())
    box(mac, color, -0.17, 0.073 - i * 0.003, 0.191, 0.016, 0.003, 0.002)
  cylinder(mac, 0xa9a699, 0, 0.114, 0, 0.125, 0.028, 0.149)
  const crt = group(mac, 0, 0.287, 0)
  crt.rotation.x = -0.056
  box(crt, plastic, 0, 0, -0.05, 0.327, 0.278, 0.285, 0.037)
  box(crt, plastic, 0, 0, 0.104, 0.38, 0.316, 0.136, 0.016)
  box(crt, ivory, 0, 0, 0.17, 0.38, 0.316, 0.024, 0.012)
  box(crt, 0x817e78, 0, 0.009, 0.183, 0.311, 0.246, 0.008, 0.004)
  for (let i = 0; i < 11; i++) box(crt, 0x817f7a, 0.164, 0.032, -0.115 + i * 0.009, 0.002, 0.117, 0.004)
  for (const x of [0.097, 0.122, 0.147]) box(crt, 0xbab6aa, x, -0.132, 0.183, 0.017, 0.006, 0.004)
  const glass = paint(384, 288, (c, w, h) => {
    const glow = c.createRadialGradient(90, 95, 0, 135, 116, 278)
    glow.addColorStop(0, '#424c4f')
    glow.addColorStop(1, '#151923')
    c.fillStyle = glow
    c.fillRect(0, 0, w, h)
    c.transform(1, 0.33, -0.08, 1, 0, -128)
    const reflection = c.createLinearGradient(0, 0, 310, 0)
    reflection.addColorStop(0, '#d3eaff56')
    reflection.addColorStop(1, '#d3eaff00')
    c.fillStyle = reflection
    for (let i = 0; i < 16; i++) {
      c.fillRect(40, i * 27, 82, 11)
      c.fillRect(135, i * 27, 180, 11)
    }
    grain(c, w, h, 10)
  })
  box(crt, finish(0xffffff, 64, 0x747883, { map: glass }), 0, 0.009, 0.187, 0.29, 0.221, 0.021, 0.01)

  const keyboard = group(top, -0.326, 0, 0.22)
  keyboard.rotation.y = 0.056
  shadow(keyboard, 0, 0, 0, 0.45, 0.18)
  box(keyboard, plastic, 0, 0.019, 0, 0.442, 0.032, 0.157, 0.009).rotation.x = 0.065
  const keys = paint(660, 210, (c, w, h) => {
    c.fillStyle = '#79746f'
    c.fillRect(0, 0, w, h)
    for (let row = 0; row < 6; row++) {
      for (let i = 0; i < 23; i++) {
        if (i === 15 || i === 19 || (row === 5 && i > 3 && i < 10)) continue
        c.fillStyle = i > 0 && i < 13 && row > 0 ? '#ece7db' : '#c5bfb6'
        c.fillRect(3 + i * 28.5, 3 + row * 35, row === 5 && i === 3 ? 196 : 25, 29)
      }
    }
  })
  const caps = topPanel(keyboard, keys, 0, 0.036, 0, 0.422, 0.133)
  caps.rotation.x += 0.065
  box(top, plastic, -0.047, 0.018, 0.214, 0.061, 0.036, 0.101, 0.017)
  wire(
    top,
    0xb0ab9e,
    [
      [-0.047, 0.018, 0.18],
      [-0.064, 0.008, 0.08],
      [-0.133, 0.022, 0.146],
    ],
    0.003,
  )
}

function accessories(top) {
  const printer = group(top, 0.136, 0, -0.138)
  shadow(printer, 0, 0, 0, 0.37, 0.32)
  box(printer, 0xbebcb0, 0, 0.093, 0, 0.352, 0.186, 0.281, 0.014)
  box(printer, ivory, 0, 0.162, 0.01, 0.362, 0.065, 0.287, 0.009)
  box(printer, graphite, 0, 0.086, 0.142, 0.285, 0.067, 0.026)
  box(printer, 0x99998c, 0, 0.055, 0.161, 0.272, 0.01, 0.092)
  box(printer, ivory, 0, 0.062, 0.16, 0.221, 0.006, 0.092)
  box(printer, 0xf1eddf, 0, 0.198, -0.02, 0.264, 0.009, 0.183).rotation.y = 0.081
  const files = group(top, 0.383, 0, -0.095)
  box(files, black, 0, 0.007, 0, 0.123, 0.014, 0.253)
  for (const s of [-1, 1]) box(files, graphite, s * 0.059, 0.094, 0, 0.007, 0.171, 0.25)
  for (const [i, color] of [ivory, 0xadab98, 0x393a42, ivory, 0x7f2c28].entries())
    box(files, color, i * 0.02 - 0.04, 0.118, -0.013, 0.018, 0.209 + 0.018 * (i % 3), 0.21)
  const basket = group(top, 0.359, 0, 0.131)
  box(basket, black, 0, 0.006, 0, 0.167, 0.012, 0.096)
  for (let i = 0; i < 5; i++) {
    box(
      basket,
      [0xe9ddba, 0xa5b8cb, 0xf9f5e3, 0xc2b79e, ivory][i],
      0,
      0.092 - i * 0.009,
      (i - 2) * 0.015,
      0.136,
      0.18 - i * 0.018,
      0.011,
    ).rotation.z = 0.14 * Math.sin(i * 7)
  }
  for (let i = 0; i < 5; i++) box(basket, graphite, 0, 0.02 + 0.023 * i, 0.048, 0.17, 0.01, 0.004)
  for (let i = -4; i <= 4; i++) box(basket, graphite, 0.02 * i, 0.06, 0.048, 0.008, 0.112, 0.005)
  for (const s of [-1, 1]) box(basket, graphite, 0.084 * s, 0.06, 0, 0.004, 0.112, 0.096)

  const phone = group(top, 0.267, 0, 0.25)
  phone.rotation.y = 0.058
  shadow(phone, 0, 0, 0, 0.245, 0.126)
  box(phone, graphite, 0, 0.023, 0, 0.221, 0.046, 0.113, 0.011)
  box(phone, black, 0, 0.053, 0.022, 0.212, 0.031, 0.052, 0.015)
  for (const x of [-0.08, 0.08]) box(phone, black, x, 0.046, 0.022, 0.051, 0.045, 0.055, 0.014)
  wire(
    phone,
    steel,
    [
      [0.101, 0.044, -0.028],
      [0.205, 0.205, -0.082],
    ],
    0.003,
  )

  const lamp = group(top, 0.527, 0, -0.063)
  shadow(lamp, 0, 0, 0, 0.18, 0.18)
  cylinder(lamp, graphite, 0, 0.019, 0, 0.078, 0.038, 0.06)
  for (const z of [-0.015, 0.015])
    wire(
      lamp,
      black,
      [
        [0, 0.031, z],
        [-0.048, 0.207, 0.04 + z],
        [-0.242, 0.389, 0.115 + z],
      ],
      0.007,
    )
  for (const [x, y, z] of [
    [0, 0.05, 0],
    [-0.242, 0.389, 0.115],
  ]) {
    cylinder(lamp, graphite, x, y, z, 0.021, 0.05).rotation.x = Math.PI / 2
    cylinder(lamp, brass, x, y, z + 0.026, 0.009, 0.004).rotation.x = Math.PI / 2
  }
  const shade = group(lamp, -0.32, 0.372, 0.115)
  shade.rotation.z = -0.206
  ball(shade, graphite, 0, 0.009, 0, 0.095).scale.set(0.096, 0.036, 0.064)
  cylinder(shade, black, 0, -0.005, 0, 0.097, 0.019, 0.089).scale.z = 0.68
  cylinder(shade, 0xc4beac, 0, -0.015, 0, 0.086, 0.004).scale.z = 0.65
}

function wallArt(side, back) {
  const night = paint(300, 240, (c, w, h) => {
    c.fillStyle = '#12151b'
    c.fillRect(0, 0, w, h)
    const light = c.createRadialGradient(150, 145, 0, 150, 145, 90)
    light.addColorStop(0, '#e29f59')
    light.addColorStop(1, '#291616')
    c.fillStyle = light
    c.fillRect(40, 107, 220, 73)
    c.fillStyle = '#657082'
    c.fillRect(127, 65, 46, 21)
    for (let i = 0; i < 180; i++) {
      c.fillStyle = i % 2 ? '#edcc91' : '#7d5542'
      c.fillRect(40 + Math.random() * 220, 90 + Math.random() * 16, 3, 2)
    }
    grain(c, w, h, 16)
  })
  box(side, black, 2.265, 1.57, 0.026, 0.338, 0.266, 0.045)
  panel(side, night, 2.265, 1.57, 0.05, 0.317, 0.245)

  box(back, black, -0.61, 1.78, 0.03, 0.568, 0.835, 0.051)
  panel(back, baseballPrint(), -0.61, 1.78, 0.058, 0.529, 0.793)
  const sunlight = paint(420, 560, (c, w, h) => {
    const light = c.createRadialGradient(204, 265, 0, 204, 265, 240)
    light.addColorStop(0, '#e0ecff90')
    light.addColorStop(1, '#ccdeff00')
    c.fillStyle = light
    c.transform(1, 0.35, 0, 1, 0, -160)
    c.filter = 'blur(3px)'
    for (let i = 0; i < 26; i++) {
      c.fillRect(48, i * 28, 122, 14)
      c.fillRect(187, i * 28, 192, 14)
    }
  })
  const stripes = panel(back, sunlight, -0.607, 1.396, 0.061, 0.692, 0.922, true)
  Object.assign(stripes.material, { transparent: true, depthWrite: false })
  const pier = group(back, 0.172, 0, 0.127)
  box(pier, 0xb4b7b0, 0, 1.5, 0, 0.304, 3, 0.23)
  box(pier, 0xaaa292, 0, 0.47, 0.012, 0.306, 0.94, 0.234)
  for (const [y, h] of [
    [0.07, 0.14],
    [0.91, 0.025],
    [0.956, 0.055],
    [2.96, 0.12],
  ])
    box(pier, 0xd8c9af, 0, y, 0.01, 0.336, h, 0.274, 0.005)
  box(pier, black, 0, 1.579, 0.13, 0.229, 0.337, 0.029)
  box(pier, ivory, 0, 1.579, 0.146, 0.207, 0.312, 0.005)
  panel(pier, streetPhoto(), 0, 1.579, 0.15, 0.151, 0.229)
}

// The Checks, 05:40 and 06:11. The desk faces the same wall as the stereo.
export function writingNook(side, back) {
  windowWall(side)
  wallArt(side, back)
  const desk = group(back, -0.633, 0, 0.372)
  deskFrame(desk)
  officeChair(desk)
  const top = group(desk, 0, height, 0)
  macintosh(top)
  accessories(top)
}
