import { telephone, marker, commander } from './tabletop.js'
import { deskLamp, coffee, plant, magazine } from './props.js'
import * as T from 'three'
import {
  group,
  finish,
  black,
  brass,
  steel,
  box,
  cylinder,
  ball,
  wire,
  paint,
  grain,
  wood,
  panel,
  shadow,
  sign,
} from './model.js'

export const tableY = 0.762
const trim = 0x80685b
const frame = 0x28232a
const cream = 0xd8c9af
const navy = finish(0x253770, 46, 0x8388c1)

function skyline() {
  return paint(384, 460, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#593d53')
    sky.addColorStop(0.63, '#ffa561')
    sky.addColorStop(1, '#251e36')
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 3; i++) {
      c.fillStyle = ['#65403d', '#382936', '#171425'][i]
      for (let x = 0; x < w; x += 17) {
        const y = 210 + i * 55 - Math.random() * 95
        c.fillRect(x, y, 23, h - y)
        for (let j = 0; j < 18; j++) {
          c.fillStyle = '#ffc57a77'
          c.fillRect(x + Math.random() * 18, y + Math.random() * 140, 2, 3)
          c.fillStyle = ['#65403d', '#382936', '#171425'][i]
        }
      }
    }
    for (let i = 0; i < 5; i++) c.fillRect(188 - i * 6, 18 + i * 28, 3 + 12 * i, 330)
    grain(c, w, h, 19)
  })
}

function architecture(scene) {
  const wall = group(scene, 0, 0, -5.55)
  box(wall, 0xae9486, 0, 2.7, -0.068, 16, 5.4, 0.12)
  box(wall, trim, 0, 0.46, 0.01, 16, 0.92, 0.028)
  for (const [y, h] of [
    [0.05, 0.1],
    [0.895, 0.02],
    [0.94, 0.045],
  ])
    box(wall, 0x6a584e, 0, y, 0.04, 16, h, 0.05, 0.006)
  box(scene, finish(0xffffff, 52, 0x593c28, { map: wood(true) }), 0, -0.022, -2.7, 15, 0.04, 6)
  shadow(scene, 0, 0, -5.46, 13, 0.62)
  const door = group(wall, -3.055, 0, 0.08)
  box(door, 0x312526, 0, 1.06, 0.01, 1.09, 2.12, 0.08)
  box(door, 0x887469, 0, 1.05, 0.06, 1.04, 2.1, 0.05)
  for (const s of [-1, 1]) {
    for (const y of [0.53, 1.54]) {
      box(door, 0x59483f, s * 0.23, y, 0.088, 0.346, 0.82, 0.012, 0.005)
      box(door, 0x766256, s * 0.23, y, 0.096, 0.32, 0.786, 0.021, 0.01)
      box(door, 0x887469, s * 0.23, y, 0.11, 0.277, 0.747, 0.013, 0.006)
    }
    box(door, trim, s * 0.573, 1.08, 0.055, 0.091, 2.16, 0.124, 0.012)
    box(door, 0x51413b, s * 0.612, 1.08, 0.107, 0.024, 2.16, 0.041, 0.007)
    box(door, trim, s * 0.573, 2.148, 0.076, 0.135, 0.144, 0.135, 0.01)
    for (const r of [0.044, 0.025])
      cylinder(door, 0x5e4d47, s * 0.573, 2.148, 0.16 - r * 0.3, r, 0.022).rotation.x = Math.PI / 2
    for (const y of [0.28, 1.05, 1.85]) cylinder(door, brass, -0.509, y, 0.1, 0.014, 0.1)
  }
  box(door, trim, 0, 2.15, 0.048, 1.08, 0.103, 0.13, 0.012)
  for (const [x, y, r] of [
    [0, 1.535, 0.018],
    [0.433, 1.07, 0.037],
    [0.433, 0.91, 0.04],
  ]) {
    cylinder(door, brass, x, y, 0.105, r, 0.044).rotation.x = Math.PI / 2
    if (x === 0 || y > 1) ball(door, black, x, y, 0.125, r * 0.48)
    else ball(door, brass, x, y, 0.15, 0.043)
  }
  box(door, brass, 0.488, 1.42, 0.134, 0.18, 0.048, 0.052, 0.01)
  box(door, black, 0.477, 1.42, 0.161, 0.12, 0.017, 0.002)
  const photo = skyline()
  box(wall, frame, 2.98, 1.65, 0.044, 0.52, 0.69, 0.063, 0.01)
  box(wall, cream, 2.98, 1.65, 0.078, 0.46, 0.63, 0.008)
  panel(wall, photo, 2.98, 1.65, 0.084, 0.385, 0.527)
  return photo
}

function kitchen(scene) {
  const k = group(scene, 0, 0, -5.42)
  const fridge = group(k, -1.672, 0, 0.362)
  box(fridge, 0xb8ac97, 0, 0.96, 0, 0.965, 1.91, 0.81, 0.042)
  box(fridge, 0x30282a, 0, 0.945, 0.404, 0.918, 1.85, 0.04)
  for (const s of [-1, 1]) {
    box(fridge, cream, s * 0.233, 0.954, 0.45, 0.455, 1.848, 0.096, 0.025)
    box(fridge, 0x716052, s * 0.05, 1.01, 0.528, 0.034, 0.69, 0.07, 0.016)
  }
  box(fridge, frame, -0.255, 0.93, 0.504, 0.32, 0.413, 0.035, 0.013)
  box(fridge, black, -0.255, 0.921, 0.526, 0.27, 0.287, 0.035, 0.016)
  box(fridge, steel, -0.255, 1.101, 0.529, 0.266, 0.033, 0.025)
  const colors = [0xaa3423, 0xe6af31, 0x537c80, 0x314d7f, 0x598354, 0xbd522a]
  for (let i = 0; i < 8; i++) {
    const g = group(
      fridge,
      [-0.32, 0.31, 0.19, -0.15, 0.12, 0.32, -0.32, 0.28][i],
      [1.61, 1.72, 1.48, 1.38, 1.78, 1.2, 1.29, 0.65][i],
      0.515,
    )
    g.rotation.z = 0.18 * Math.sin(i * 7)
    if (i % 3 === 2 || i === 3) {
      box(g, 0xe0d4b8, 0, -0.06, 0, 0.14, 0.178, 0.006)
      for (let j = 0; j < 5; j++)
        box(g, 0x64575a, 0, -0.035 - j * 0.019, 0.004, 0.09 - (j % 2) * 0.027, 0.003, 0.001)
    }
    box(g, colors[i % 6], 0, 0, 0.012, 0.075, 0.049, 0.018, 0.007)
    ball(g, cream, 0, 0, 0.021, 0.012)
  }

  const cabinet = 0x333440
  const brands = ['OATS', 'Crisps', 'FLAKES', 'RICE', 'Corn', 'BRAN'].map((name, i) =>
    sign(name, 112, 68, '#f7d790', ['#94272a', '#2a3067'][i % 2], 'bold 34px serif'),
  )

  for (let i = 0; i < 7; i++) {
    const x = -1.98 + i * 0.557
    const bottom = i < 2 ? 1.941 : 1.486
    const h = 2.663 - bottom
    box(k, 0x181923, x, bottom + h / 2, 0.158, 0.553, h, 0.34)
    for (let j = 0; j < (i < 2 ? 1 : 2); j++) {
      const y = bottom + (j * h) / 2
      box(k, cabinet, x, y, 0.4, 0.557, 0.06, 0.247, 0.008)
      for (let n = 0; n < 4; n++) {
        const m = n + 3 * i + j
        const food = group(k, x + (n - 1.5) * 0.107, y, 0.409)
        const height = 0.245 + 0.105 * Math.sin(m) ** 2
        box(food, colors[m % 6], 0, 0.033 + height / 2, 0, 0.097, height, 0.132)
        panel(food, brands[m % 6], 0, height * 0.76, 0.069, 0.085, 0.054)
        box(food, 0xedd1aa, 0, height * 0.61, 0.069, 0.061, 0.007, 0.001)
        ball(food, colors[(m + 2) % 6], 0, height * 0.4, 0.067, 0.029).scale.z = 0.004
      }
    }
    for (const s of [-1, 1]) {
      box(k, cabinet, x + 0.244 * s, bottom + h / 2, 0.517, 0.067, h, 0.073, 0.01)
      box(k, cabinet, x, bottom + h / 2 + (h / 2 - 0.042) * s, 0.517, 0.48, 0.084, 0.076, 0.008)
    }
    box(
      k,
      finish(0x131425, 45, 0x331f18, { transparent: true, opacity: 0.69 }),
      x,
      bottom + h / 2,
      0.51,
      0.415,
      h - 0.16,
      0.012,
    )
    ball(k, brass, x + (i % 2 ? -0.24 : 0.24), bottom + 0.16, 0.581, 0.021)
  }
  box(k, 0x706c60, 0.2, 0.44, 0.35, 2.87, 0.88, 0.8)
  box(k, cream, 0.2, 0.902, 0.35, 2.92, 0.06, 0.82, 0.01)
  for (let i = 0; i < 18; i++)
    for (let j = 0; j < 4; j++)
      box(k, 0xcabca1, -1.16 + i * 0.16, 1 + j * 0.157, 0.005, 0.158, 0.155, 0.035, 0.004)
  box(k, 0xccc3ae, -0.81, 1.087, 0.416, 0.62, 0.31, 0.371, 0.018)
  box(k, black, -0.86, 1.094, 0.603, 0.455, 0.227, 0.01, 0.005)
  for (let j = 0; j < 3; j++) box(k, frame, -0.558, 1.16 - j * 0.06, 0.607, 0.046, 0.026, 0.01)
  box(k, 0xad6434, -0.12, 1.127, 0.21, 0.26, 0.396, 0.055, 0.022).rotation.z = -0.1
  cylinder(k, steel, -1.178, 1.013, 0.512, 0.075, 0.178)
  for (let i = 0; i < 5; i++) {
    const x = -1.18 + (i - 2) * 0.046
    wire(
      k,
      frame,
      [
        [-1.18, 1.02, 0.508],
        [x, 1.22, 0.508],
        [x, 1.25, 0.508],
      ],
      0.011,
    )
    ball(k, frame, x, 1.25, 0.51, 0.026).scale.y = 0.046
  }
  cylinder(k, 0xac7353, -0.29, 0.997, 0.56, 0.1, 0.126, 0.188)
  for (let i = 0; i < 5; i++)
    ball(
      k,
      0xffb322,
      -0.29 + 0.096 * Math.cos(i * 2),
      1.06 + (i === 4 ? 0.088 : 0),
      0.56 + 0.06 * Math.sin(i * 2),
      0.062,
    )
  const front = paint(512, 384, (c, w, h) => {
    const fill = c.createLinearGradient(0, 0, 0, h)
    fill.addColorStop(0, '#392018')
    fill.addColorStop(0.12, '#b78b6e')
    fill.addColorStop(0.47, '#edc3a1')
    fill.addColorStop(1, '#916e5d')
    c.fillStyle = fill
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 24; i++) {
      c.fillStyle = '#25111188'
      c.fillRect((w * i) / 24, 0, 1, h)
      c.fillStyle = '#ffe4ca80'
      c.fillRect((w * i) / 24 + 1, 0, 1, h)
    }
    grain(c, w, h, 12)
  })
  panel(k, front, 0, 0.476, 1.54, 2.83, 0.89)
  box(k, cream, 0, 0.48, 1.26, 2.83, 0.96, 0.51)
  box(k, trim, 0, 0.035, 1.525, 2.83, 0.06, 0.032, 0.006)
  box(k, 0xd1beaa, 0, 0.981, 1.26, 2.975, 0.066, 0.71, 0.014)
  shadow(k, 0, 0, 1.45, 3, 0.58)
  for (const x of [-1.024, -0.49]) {
    const ao = shadow(k, x, 0.302, 1.545, 0.335, 0.924, 0.58)
    ao.rotation.x = 0
    const stool = group(k, x, 0, 1.8)
    cylinder(stool, navy, 0, 0.682, 0, 0.195, 0.055)
    cylinder(stool, navy, 0, 0.712, 0, 0.19, 0.014, 0.175)
    shadow(stool, 0, 0, 0, 0.48, 0.46)
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        const leg = box(stool, navy, 0.129 * a, 0.338, b * 0.129, 0.044, 0.68, 0.044, 0.006)
        leg.rotation.z = 0.126 * a
        leg.rotation.x = -0.126 * b
      }
      box(stool, navy, 0, 0.215, 0.147 * a, 0.289, 0.024, 0.026, 0.005)
      box(stool, navy, 0.146 * a, 0.242, 0, 0.025, 0.024, 0.29, 0.004)
    }
  }

  const bulb = new T.MeshBasicMaterial({ color: 0xffe3a0 })
  box(k, bulb, -0.615, 1.45, 0.39, 0.514, 0.022, 0.107)
  const lamp = group(k, -0.79, 1.881, 1.32)
  cylinder(lamp, black, 0, 0.48, 0, 0.009, 0.96)
  cylinder(lamp, 0xa8361a, 0, 0.08, 0, 0.17, 0.142, 0.043)
  cylinder(lamp, bulb, 0, 0.006, 0, 0.166, 0.01)
  ball(lamp, bulb, 0, -0.004, 0, 0.048)
  const under = new T.PointLight(0xffac55, 0.83, 1.12)
  under.position.set(-0.614, 1.39, 0.344)
  const pendant = new T.PointLight(0xffb66c, 1.78, 2.94)
  pendant.position.set(-0.79, 1.737, 1.26)
  k.add(under, pendant)
}

function sofa(scene) {
  const couch = group(scene, -1.39, 0.36, -0.68)
  const weave = paint(512, 512, (c, w, h) => {
    c.fillStyle = '#305567'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < w; i += 3) {
      c.fillStyle = '#12213255'
      c.fillRect(i, 0, 1, h)
      c.fillStyle = '#ccf0ff2d'
      c.fillRect(0, i, w, 1)
    }
    grain(c, w, h, 44)
  })
  const upholstery = finish(0xffffff, 8, 0x202a39, { map: weave, bumpMap: weave, bumpScale: 0.0009 })
  box(couch, upholstery, 0, 0.117, 0.008, 1.53, 0.25, 0.585, 0.066)
  box(couch, upholstery, 0.658, 0.31, -0.045, 0.188, 0.39, 0.782, 0.057)
  box(couch, upholstery, 0.658, 0.46, -0.045, 0.214, 0.154, 0.788, 0.072)
  for (const s of [-1, 1]) {
    wire(
      couch,
      0x486477,
      [
        [0.658 + s * 0.03, 0.46, -0.438],
        [0.658 + s * 0.084, 0.46, -0.425],
        [0.658 + s * 0.106, 0.46, -0.375],
        [0.658 + s * 0.106, 0.46, 0.274],
        [0.658 + s * 0.078, 0.46, 0.334],
      ],
      0.004,
    )
    box(couch, upholstery, s * 0.28, 0.35, 0.026, 0.553, 0.214, 0.614, 0.058)
    box(couch, upholstery, s * 0.28, 0.52, 0.262, 0.575, 0.56, 0.173, 0.08).rotation.x = 0.19
  }
}

export function apartment(scene) {
  const room = group(scene, 0, 0.157, 0)
  room.scale.y = 0.864
  const photo = architecture(room)
  kitchen(room)
  sofa(scene)
  const surface = wood()
  const table = finish(0xf8e7cd, 64, 0x614839, { map: surface, bumpMap: surface, bumpScale: 0.0015 })
  box(scene, table, 0, tableY - 0.023, -0.499, 1.13, 0.046, 0.51, 0.018)
  telephone(scene, tableY)
  const lamp = deskLamp(scene, tableY)
  coffee(scene, tableY)
  plant(scene)
  magazine(scene, tableY, photo)
  const pen = marker(scene, tableY)
  const remote = commander(scene, tableY)
  return { remote, pen, ...lamp }
}

export function lighting(scene) {
  scene.add(new T.HemisphereLight(0xabc5ff, 0xaa7e88, 0.414))
  const fill = new T.DirectionalLight(0xffd1a2, 0.37)
  fill.position.set(-1.32, 3, 1.33)
  fill.target.position.set(0, 0.715, -0.63)
  fill.castShadow = true
  Object.assign(fill.shadow.camera, { left: -1, right: 1, bottom: -1, top: 1, near: 0.3, far: 6 })
  fill.shadow.mapSize.set(1024, 1024)
  fill.shadow.normalBias = 0.001
  fill.shadow.bias = -0.00013
  fill.shadow.radius = 3
  scene.add(fill.target)
  scene.add(fill)
  const light = (x, y, z, color, intensity, distance) => {
    const l = new T.PointLight(color, intensity, distance)
    l.position.set(x, y, z)
    scene.add(l)
    return l
  }
  light(-2.46, 1.97, -4.13, 0x94adf9, 1.96, 3.8)
  light(1.76, 1.36, -3.2, 0xa1b7f7, 2.65, 3.6)
  light(0.12, 1.09, -0.228, 0xffdfa3, 0.222, 1.01)
  light(0.25, 1.64, -2.15, 0x899aff, 1.49, 3.17)
  return light(0.454, 0.983, -1.188, 0x6bbaff, 0.44, 1.42)
}
