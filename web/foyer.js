import { ballpark, streetPhoto } from './prints.js'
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
  ring,
  wire,
  mesh,
  panel,
  shadow,
  sign,
  turned,
} from './model.js'

const casing = 0x948c7f
const enamel = 0xb1aa9a
const plaster = 0xb8b7b6
const china = 0xeee8db

function trim(parent, width) {
  for (const s of [-1, 1]) {
    const x = s * (width / 2 + 0.057)
    box(parent, casing, x, 1.07, 0.045, 0.118, 2.14, 0.092)
    box(parent, casing, x, 0.108, 0.051, 0.129, 0.216, 0.101, 0.006)
    for (const d of [-0.044, -0.023, 0.023, 0.044])
      box(parent, enamel, x + d, 1.147, 0.094, 0.014, 1.865, 0.019, 0.006)
    box(parent, casing, x, 2.135, 0.065, 0.133, 0.133, 0.128, 0.006)
    for (const r of [0.048, 0.029]) ring(parent, enamel, x, 2.135, 0.133, r, 0.006).rotation.x = 0
    cylinder(parent, casing, x, 2.135, 0.134, 0.023, 0.012).rotation.x = Math.PI / 2
  }
  box(parent, casing, 0, 2.135, 0.044, width, 0.112, 0.088)
  for (const d of [-0.044, -0.023, 0.023, 0.044])
    box(parent, enamel, 0, 2.135 + d, 0.094, width, 0.014, 0.019, 0.006)
}

function door(g, width, front) {
  const color = front ? 0xada799 : 0x877e71
  box(g, 0x332d2c, 0, 1.034, 0.007, width, 2.079, 0.031)
  box(g, color, 0, 1.035, 0.026, width - 0.018, 2.051, 0.045, 0.003)
  for (const s of [-1, 1]) {
    for (const [y, h] of [
      [0.468, 0.692],
      [1.472, 0.974],
    ]) {
      const x = s * width * 0.223
      const w = width * 0.318
      box(g, 0x625c52, x, y, 0.049, w + 0.036, h + 0.035, 0.005)
      box(g, enamel, x, y, 0.052, w + 0.021, h + 0.022, 0.012, 0.006)
      box(g, color, x, y, 0.06, w, h, 0.015, 0.007)
      box(g, 0x81786c, x, y + h / 2 - 0.009, 0.069, w, 0.014, 0.004)
    }
  }
  for (const y of [0.246, 1.04, 1.838]) {
    cylinder(g, brass, -width / 2, y, 0.072, 0.009, 0.088)
    box(g, brass, -width / 2, y, 0.059, 0.028, 0.068, 0.011)
  }
  const knob = width / 2 - 0.063
  box(g, brass, knob, 0.902, 0.056, front ? 0.059 : 0.044, 0.148, 0.012, 0.007)
  cylinder(g, brass, knob, 0.931, 0.084, 0.019, 0.06).rotation.x = Math.PI / 2
  ball(g, front ? brass : steel, knob, 0.931, 0.128, 0.039)
  if (!front) return
  for (const [x, y, r] of [
    [0, 1.515, 0.014],
    [knob, 1.095, 0.035],
  ]) {
    cylinder(g, brass, x, y, 0.06, r, 0.022).rotation.x = Math.PI / 2
    cylinder(g, black, x, y, 0.072, r / 2, 0.004).rotation.x = Math.PI / 2
  }
  box(g, brass, knob, 1.095, 0.083, 0.013, 0.043, 0.022, 0.004).rotation.z = -0.51
  box(g, brass, knob, 1.336, 0.058, 0.114, 0.045, 0.022, 0.005)
  box(g, 0x594732, knob, 1.336, 0.072, 0.087, 0.009, 0.006)
  box(g, brass, width / 2 + 0.03, 1.321, 0.105, 0.037, 0.068, 0.032)
  for (let i = 0; i < 16; i++) {
    const a = i / 15
    const link = ring(
      g,
      brass,
      knob + 0.094 * a,
      1.336 - 0.096 * Math.sin(Math.PI * a),
      0.086 + a * 0.038,
      0.009,
      0.0023,
    )
    link.rotation.x = i % 2 ? 0 : 0.93
    link.scale.y = 1.44
  }
}

function bicycle(wall) {
  const bike = group(wall, 0, 2.37, 0.32)
  bike.scale.y = -1
  bike.rotation.z = 0.055
  // Hook the rear rim and keep the handlebars clear of the chair rail.
  box(wall, black, -0.018, 2.32, 0.012, 0.065, 0.157, 0.024, 0.005)
  wire(
    wall,
    black,
    [
      [-0.018, 2.32, 0.02],
      [-0.018, 2.32, 0.24],
      [-0.018, 2.32, 0.32],
      [-0.018, 2.34, 0.36],
      [-0.018, 2.39, 0.36],
    ],
    0.01,
  )
  const green = finish(0x10a14a, 42, 0x96a695)
  for (const y of [0.329, 1.381]) {
    const wheel = group(bike, 0, y, 0)
    for (const [r, t, mat] of [
      [0.323, 0.018, black],
      [0.304, 0.007, steel],
      [0.292, 0.005, 0x544b42],
      [0.018, 0.006, steel],
    ])
      ring(wheel, mat, 0, 0, 0, r, t).rotation.x = 0
    for (let i = 0; i < 16; i++) {
      const spoke = group(wheel)
      spoke.rotation.z = (i * Math.PI) / 16
      box(spoke, 0xa09993, 0, 0, 0, 0.0029, 0.586, 0.0028)
    }
    cylinder(wheel, steel, 0, 0, 0, 0.017, 0.109).rotation.x = Math.PI / 2
    box(wheel, 0xf1b747, 0.16, 0.161, 0, 0.025, 0.067, 0.009).rotation.z = -0.78
  }
  function tube(mat, a, b, r) {
    const v = new T.Vector3(...a)
    const u = new T.Vector3(...b)
    const mid = v.clone().lerp(u, 0.5)
    const pipe = cylinder(bike, mat, ...mid.toArray(), r, v.distanceTo(u))
    pipe.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), u.sub(v).normalize())
  }
  const crank = [0.071, 0.744, 0],
    seat = [0.506, 0.617, 0],
    stem = [0.506, 1.207, 0]
  for (const [a, b] of [
    [crank, seat],
    [seat, stem],
    [crank, [0.343, 1.236, 0]],
    [[0.323, 1.246, 0], stem],
  ])
    tube(green, a, b, 0.018)
  for (const s of [-1, 1]) {
    const rear = [0, 0.329, s * 0.051]
    tube(green, rear, crank, 0.011)
    tube(green, rear, seat, 0.01)
    tube(green, [0, 1.381, s * 0.049], [0.346, 1.235, 0], 0.013)
    tube(steel, [0.071, 0.744, 0.073 * s], [0.071 + s * 0.147, 0.744, 0.073 * s], 0.012)
    box(bike, black, 0.071 + s * 0.147, 0.744, 0.107 * s, 0.022, 0.068, 0.074)
    wire(
      bike,
      black,
      [
        [0.631, 1.282, 0],
        [0.631, 1.282, s * 0.18],
        [0.598, 1.35, s * 0.205],
        [0.52, 1.353, s * 0.209],
        [0.495, 1.185, s * 0.21],
      ],
      0.014,
    )
  }
  for (const r of [0.093, 0.072]) ring(bike, steel, 0.071, 0.744, 0.056, r, 0.007).rotation.x = 0
  for (const s of [-1, 1]) tube(black, [s * 0.044, 0.329, 0.062], [0.071 + s * 0.092, 0.744, 0.062], 0.004)
  tube(steel, seat, [0.633, 0.57, 0], 0.018)
  ball(bike, black, 0.635, 0.601, 0, 1).scale.set(0.037, 0.118, 0.071)
  tube(steel, stem, [0.631, 1.282, 0], 0.017)
  wire(
    bike,
    black,
    [
      [0.634, 1.28, -0.183],
      [0.47, 1.48, 0],
      [0.316, 1.235, 0.059],
      [0.113, 0.76, 0.073],
    ],
    0.004,
  )
}

function hallway(hall, wall) {
  // The hall turns left behind the stereo.
  const rear = group(hall, 0, 0, -1.62)
  wall(rear, -1.79, 0, 0, 3.14)
  wall(hall, 0.91, -0.81, -Math.PI / 2, 1.62)
  wall(hall, -2.055, -0.16, Math.PI, 2.61)
  box(hall, plaster, 0.83, 1.51, -0.07, 0.16, 3.02, 0.14)
  box(hall, plaster, -1.225, 3.01, -0.81, 4.27, 0.02, 1.62)

  const bedroom = group(hall, -3.36, 0, -0.89)
  bedroom.rotation.y = Math.PI / 2
  box(bedroom, plaster, 0, 1.51, -0.07, 1.46, 3.02, 0.14)
  trim(bedroom, 0.88)
  door(bedroom, 0.88, false)

  box(rear, plaster, 0.345, 1.51, -0.07, 1.13, 3.02, 0.14)
  const bathroom = group(rear, 0.32, 0, 0)
  bathroom.scale.x = -1
  trim(bathroom, 0.84)
  door(bathroom, 0.84, false)
  const print = group(rear, -0.742, 1.55, 0)
  box(print, 0x49362b, 0, 0, 0.021, 0.566, 0.83, 0.042)
  box(print, china, 0, 0, 0.043, 0.539, 0.8, 0.006)
  panel(print, sign('NEW YORK', 360, 68, '#ad6242', '#eed3a6', 'bold 52px serif'), 0, 0.29, 0.047, 0.46, 0.087)
  panel(print, streetPhoto(), 0, -0.044, 0.047, 0.46, 0.58).material.color.set(0xe5af88)
  bicycle(group(rear, -0.855, 0, 0))

  const wash = new T.SpotLight(0xffecda, 1.75, 3.5, 1.22, 0.7)
  wash.position.set(0, 1.96, -0.65)
  wash.target.position.set(-0.26, 1.39, -1.62)
  wash.castShadow = true
  wash.shadow.autoUpdate = false
  wash.shadow.needsUpdate = true
  wash.shadow.normalBias = 0.005
  wash.shadow.radius = 4
  hall.add(wash, wash.target)
  const light = new T.MeshBasicMaterial({ color: 0xfff6d6 })
  cylinder(hall, black, 0, 2.56, -0.74, 0.009, 0.88)
  cylinder(hall, 0xb82718, 0, 2.081, -0.74, 0.205, 0.094, 0.114)
  cylinder(hall, light, 0, 2.033, -0.74, 0.195, 0.009)
}

function stereo(parent) {
  const rack = group(parent, -1.281, 0, 0.232)
  rack.scale.x = 0.81
  shadow(rack, 0, 0, 0, 1.08, 0.635)
  for (const x of [-0.488, 0.488]) {
    for (const z of [-0.191, 0.191]) box(rack, black, x, 0.926, z, 0.045, 1.852, 0.049, 0.004)
    for (const y of [0.207, 0.493, 0.791, 1.034, 1.297, 1.626]) box(rack, black, x, y, 0, 0.009, 0.009, 0.383)
  }
  for (const y of [0.091, 0.378, 0.686, 0.939, 1.191, 1.467, 1.838])
    box(rack, black, 0, y, 0, 0.985, 0.033, 0.423)
  box(rack, 0xad3920, 0, 0.613, 0.09, 0.935, 0.129, 0.25, 0.004)
  for (const x of [-0.298, 0.298]) ball(rack, black, x, 0.617, 0.222, 0.01)
  const covers = [0xc64132, 0xf5e6c4, 0x312733, 0x1b2126, 0x9e5f2b, 0x414457, 0xf1eaac]
  for (const [j, y] of [0.709, 0.966, 1.218].entries()) {
    const unit = group(rack, -0.018, y, 0.053)
    box(unit, black, 0, 0.096, 0, 0.466, 0.19, 0.326, 0.006)
    box(unit, 0x302a30, 0, 0.094, 0.165, 0.453, 0.17, 0.007)
    box(unit, black, -0.037, 0.128, 0.17, 0.246, 0.045, 0.005)
    if (j === 0) cylinder(unit, steel, 0.158, 0.096, 0.181, 0.048, 0.022).rotation.x = Math.PI / 2
    for (let i = 0; i < 8; i++) box(unit, 0x79726e, -0.15 + 0.029 * i, 0.044, 0.171, 0.018, 0.009, 0.009)
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const x = s * (0.282 + 0.031 * i)
        const h = 0.184 + 0.033 * Math.sin(i * 5 + j)
        box(rack, covers[(i + 3 * j + (s + 1)) % 7], x, y + h / 2, 0.103, 0.029, h, 0.183)
        for (const dy of [0.027, h - 0.025])
          box(rack, i % 2 ? black : china, x, y + dy, 0.196, 0.023, 0.009, 0.002)
      }
  }
  for (let i = 0; i < 10; i++)
    box(rack, covers[(i * 4) % 7], 0.338, 0.738 + i * 0.019, 0.233, 0.162, 0.017, 0.055)
  for (let i = 0; i < 13; i++) {
    const tape = group(rack, -0.219 + 0.037 * i, 0.466, 0.114)
    box(tape, black, 0, 0, 0, 0.035, 0.138, 0.19)
    box(tape, covers[(i * 2) % 7], 0, 0, 0.096, 0.027, 0.102, 0.002)
  }
  for (let i = 0; i < 15; i++) {
    const h = 0.127 + 0.034 * Math.cos(4 * i)
    const x = (i - 7) * 0.054
    box(rack, covers[i % 7], x, 0.127 + h / 2, 0.037, 0.051, h, 0.202)
  }
  for (const [x, y, w, h, color, title] of [
    [0.127, 1.88, 0.683, 0.05, '#b94558', 'Adverteasing'],
    [0.089, 1.929, 0.662, 0.048, '#24232b', 'WIN, LOSE OR DRAW'],
    [0.145, 1.985, 0.442, 0.064, '#bf211c', 'Yahtzee'],
    [0.042, 2.042, 0.405, 0.05, '#31495e', 'TRIVIAL PURSUIT'],
  ]) {
    box(rack, color, x, y, 0.038, w, h, 0.291)
    panel(rack, sign(title, 480, 54, color, '#eee4d6', 'bold 40px serif'), x, y, 0.186, w, h)
  }
  for (let i = 0; i < 4; i++) box(rack, covers[i + 1], -0.438 + 0.052 * i, 1.959, 0.061, 0.05, 0.208, 0.203)
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const x = s * (0.414 - 0.044 * i)
      box(rack, covers[(i + (s + 1)) % 7], x, 1.595, 0.047, 0.043, 0.214, 0.141)
      box(rack, china, x, 1.636, 0.119, 0.027, 0.062, 0.004)
    }
  box(rack, black, 0, 1.517, 0.072, 0.246, 0.06, 0.102, 0.01)
  cylinder(rack, black, 0, 1.585, 0.071, 0.076, 0.093).rotation.x = Math.PI / 2
  cylinder(rack, china, 0, 1.585, 0.121, 0.049, 0.005).rotation.x = Math.PI / 2
  box(rack, black, 0, 1.6, 0.126, 0.006, 0.032, 0.003)
  box(rack, black, 0.011, 1.585, 0.126, 0.027, 0.005, 0.003)
}

function jacket(entry) {
  const leather = finish(0x322827, 19, 0x514339, { side: T.DoubleSide })
  const coat = group(entry, 1.168, 1.764, 0.197)
  coat.scale.x = 0.691
  coat.rotation.y = 0.503
  coat.rotation.z = -0.064
  const body = new T.PlaneGeometry(1, 1, 48, 24)
  const p = body.attributes.position
  for (let i = 0; i < p.count; i++) {
    const t = 0.5 - p.getY(i)
    const angle = p.getX(i) * 5.83
    const width = 0.056 + 0.106 * Math.min(1, t * 4) + 0.012 * Math.sin(7 * angle + 3 * t)
    p.setXYZ(
      i,
      Math.sin(angle) * width,
      -t * (0.796 + 0.052 * Math.cos(4 * angle) + 0.045 * Math.sin(angle)),
      -Math.cos(angle) * width * 0.697,
    )
  }
  body.computeVertexNormals()
  mesh(coat, body, leather, 0, 0, 0)
  for (const s of [-1, 1]) {
    wire(
      coat,
      leather,
      [
        [0, 0, 0.038],
        [s * 0.054, -0.089, 0.072],
        [s * 0.113, -0.151, 0.078],
      ],
      0.032,
    )
    wire(
      coat,
      leather,
      [
        [s * 0.068, -0.108, 0.015],
        [s * 0.151, -0.188, 0.015],
        [s * 0.169, -0.405, 0.027],
        [s * 0.154, -0.688, 0.129],
      ],
      0.058,
    )
    wire(
      coat,
      0x58463a,
      [
        [s * 0.104, -0.161, 0.085],
        [s * 0.044, -0.394, 0.115],
        [s * 0.053, -0.747, 0.097],
      ],
      0.004,
    )
  }
}

export function foyer(scene, wall) {
  const back = wall(scene, 2.055, 2.94, Math.PI, 2.61)
  const opening = group(scene, 0, 0, 2.94)
  opening.rotation.y = Math.PI
  box(opening, plaster, 0, 2.55, -0.071, 1.5, 0.94, 0.142)
  trim(opening, 1.5)
  hallway(opening, wall)
  stereo(opening)
  box(back, black, 0.774, 2.038, 0.034, 0.594, 0.404, 0.038)
  panel(back, ballpark(), 0.774, 2.038, 0.055, 0.559, 0.37)
  const angle = 2.68
  const width = 2.76
  const entry = wall(
    scene,
    -0.75 + (Math.cos(angle) * width) / 2,
    2.94 - (Math.sin(angle) * width) / 2,
    angle,
    width,
  )
  const front = group(entry, 0.266, 0, 0.024)
  trim(front, 1.001)
  door(front, 1.001, true)
  jacket(entry)
  const bell = group(entry, 0.916, 1.345, 0.045)
  wire(
    entry,
    brass,
    [
      [1.168, 1.721, 0.032],
      [1.168, 1.697, 0.126],
      [1.168, 1.797, 0.166],
    ],
    0.009,
  )
  ball(entry, brass, 1.168, 1.795, 0.166, 0.016)
  cylinder(entry, casing, 1.264, 1.458, 0.075, 0.034, 2.916)
  box(entry, black, 1.198, 0.174, 0.23, 0.254, 0.348, 0.278, 0.014)
  box(entry, 0x292329, 1.198, 0.344, 0.23, 0.266, 0.025, 0.286, 0.006)
  box(bell, 0x6d583c, 0, 0, 0, 0.136, 0.271, 0.03, 0.007)
  for (let i = 0; i < 12; i++) box(bell, black, 0, 0.101 - i * 0.009, 0.016, 0.088, 0.004, 0.003)
  for (let i = 0; i < 3; i++)
    cylinder(bell, china, 0, -0.029 - i * 0.034, 0.02, 0.009, 0.018).rotation.x = Math.PI / 2
  box(entry, 0x342e29, 0.917, 1.029, 0.046, 0.078, 0.116, 0.024)
  box(entry, enamel, 0.917, 1.029, 0.065, 0.014, 0.041, 0.024)
  cylinder(bell, black, 0, 0.067, 0.026, 0.046, 0.016).rotation.x = Math.PI / 2
  ring(bell, brass, 0, 0.067, 0.035, 0.046, 0.003).rotation.x = 0
  const speaker = group(entry, -0.976, 0, 0.273)
  box(speaker, 0x1a1b27, 0, 0.373, 0, 0.418, 0.746, 0.388, 0.008)
  box(speaker, black, 0, 0.374, 0.198, 0.392, 0.716, 0.02, 0.005)
  box(speaker, brass, 0, 0.061, 0.209, 0.049, 0.012, 0.003)
  box(entry, casing, -0.95, 1.303, 0.047, 0.287, 0.368, 0.034)
  box(entry, china, -0.95, 1.303, 0.068, 0.247, 0.328, 0.012)
  panel(entry, streetPhoto(), -0.95, 1.303, 0.076, 0.186, 0.244)
  const sconce = group(entry, -0.95, 1.724, 0.044)
  turned(sconce, finish(0xf3d9b0, 18, 0x775b47, { emissive: 0x6e441c }), [
    [0, 0],
    [0.066, 0.024],
    [0.118, 0.076],
    [0.141, 0.165],
    [0, 0.165],
  ]).scale.z = 0.68
  cylinder(sconce, brass, 0, 0.166, 0, 0.145, 0.011).scale.z = 0.68
  return back
}
