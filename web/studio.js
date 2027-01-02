import * as T from 'three'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'
import { box, cylinder, finish, group, paint, panel, ring, shadow, sign, wire, black } from './model.js'

const iron = finish(0x393a4b, 28, 0x777d9d)
const chrome = finish(0x85849a, 53, 0x9fa4c2)
const red = new T.MeshBasicMaterial({ color: 0xc42b20 })
const amber = new T.MeshBasicMaterial({ color: 0x927557 })

function camera(stage, x, z, number) {
  const dolly = group(stage, x, 0, z)
  dolly.rotation.y = -Math.atan2(x, -z)
  shadow(dolly, 0, 0, 0, 1.5, 1.3)
  for (let i = 0; i < 3; i++) {
    const foot = group(dolly)
    foot.rotation.y = (i * 2 * Math.PI) / 3
    box(foot, iron, 0, 0.16, 0.21, 0.13, 0.1, 0.5, 0.02)
    cylinder(foot, black, 0, 0.084, 0.43, 0.084, 0.12).rotation.z = Math.PI / 2
  }
  cylinder(dolly, iron, 0, 0.46, 0, 0.15, 0.56, 0.121)
  cylinder(dolly, chrome, 0, 0.89, 0, 0.069, 0.48)
  cylinder(dolly, black, 0, 1.14, 0, 0.123, 0.19)
  ring(dolly, iron, 0, 0.91, 0, 0.31, 0.021)
  for (const side of [-1, 1]) {
    box(dolly, iron, side * 0.17, 0.91, 0, 0.27, 0.02, 0.036)
    wire(
      dolly,
      iron,
      [
        [side * 0.1, 1.21, 0],
        [side * 0.31, 1.16, -0.31],
        [side * 0.39, 0.98, -0.72],
      ],
      0.018,
    )
  }
  const body = group(dolly, 0, 1.46, 0)
  body.rotation.x = 0.08
  box(body, iron, 0, 0, -0.1, 0.415, 0.43, 0.74, 0.028)
  box(body, black, 0, 0.315, -0.26, 0.28, 0.2, 0.29, 0.018)
  box(body, iron, 0, 0.13, 0.28, 0.54, 0.15, 0.31, 0.01)
  box(body, red, 0, 0.213, 0.32, 0.106, 0.025, 0.06)
  const label = sign(String(number), 128, 128, '#eee5d1', '#130e13', '112px Broadcast')
  panel(body, label, 0.188, 0.129, 0.438, 0.115, 0.115)
  box(body, black, 0, -0.1, 0.407, 0.536, 0.313, 0.315, 0.016)
  for (const [r, depth, mat] of [
    [0.147, 0.565, iron],
    [0.131, 0.575, black],
    [0.109, 0.586, 0x293259],
  ]) {
    cylinder(body, mat, 0, -0.1, depth, r, 0.015).rotation.x = Math.PI / 2
  }
  const glass = paint(128, 128, (c) => {
    const grad = c.createRadialGradient(54, 42, 2, 64, 64, 64)
    grad.addColorStop(0, '#414765')
    grad.addColorStop(0.5, '#0b1224')
    grad.addColorStop(0.87, '#1e274c')
    grad.addColorStop(1, '#080a16')
    c.fillStyle = grad
    c.beginPath()
    c.arc(64, 64, 64, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#adcaff'
    c.fillRect(36, 31, 10, 7)
    c.fillRect(49, 31, 5, 7)
  })
  panel(body, glass, 0, -0.1, 0.596, 0.215, 0.215, true).material.transparent = true
  wire(
    dolly,
    black,
    [
      [0.16, 1.36, -0.22],
      [0.26, 0.76, -0.41],
      [0.16, 0.05, -0.56],
      [0.34, 0.012, -0.78],
      [1, 0.012, -0.53],
      [1.1, 0.012, 0.4],
      [2.6, 0.012, 1.1],
    ],
    0.015,
  )
}

function grid(stage, z, y) {
  const truss = group(stage, 0, y, z)
  for (const h of [0, 0.37]) cylinder(truss, iron, 0, h, 0, 0.038, 18).rotation.z = Math.PI / 2
  for (let i = -18; i <= 18; i++)
    box(truss, iron, i * 0.48, 0.19, 0, 0.032, 0.61, 0.032).rotation.z = i % 2 ? -0.92 : 0.92
  for (const x of [-6, -4.8, -3.64, -2.84, -1, 1, 2.84, 3.64, 4.8, 6]) {
    const high = Math.abs(x) === 1
    const lamp = group(truss, x, high ? 0.74 : -0.38, 0)
    box(lamp, iron, 0, high ? -0.215 : 0.215, 0, 0.06, 0.39, 0.048)
    lamp.rotation.y = -Math.atan2(x, -z)
    const head = group(lamp)
    head.rotation.x = 0.31
    cylinder(head, iron, 0, 0, 0, 0.205, 0.51).rotation.x = Math.PI / 2
    cylinder(head, black, 0, 0, 0.25, 0.226, 0.065).rotation.x = Math.PI / 2
    cylinder(head, amber, 0, 0, 0.284, 0.148, 0.009).rotation.x = Math.PI / 2
    for (const s of [-1, 1]) {
      box(head, black, 0, s * 0.246, 0.392, 0.41, 0.012, 0.24).rotation.x = -s * 0.45
      box(head, black, s * 0.26, 0, 0.384, 0.014, 0.39, 0.25).rotation.y = s * 0.56
    }
  }
}

function gallery(stage) {
  const velvet = finish(0x602232, 10, 0x462837)
  const backs = new T.InstancedMesh(new RoundedBoxGeometry(0.46, 0.58, 0.152, 1, 0.076), velvet, 120)
  const seat = new T.Object3D()
  let index = 0
  for (let i = 0; i < 5; i++) {
    const z = -6.7 - 0.78 * i
    const y = i * 0.301
    box(stage, iron, 0, y - 0.18, z, 16, 0.36, 0.8)
    for (const s of [-1, 1]) {
      for (let j = 0; j < 12; j++) {
        const x = s * (0.32 + j * 0.536 + (j >= 6 ? 0.91 : 0))
        seat.position.set(x, y + 0.716, z - 0.26)
        seat.rotation.x = -0.12
        seat.updateMatrix()
        backs.setMatrixAt(index++, seat.matrix)
      }
      for (const x of [1.66, 5.78]) {
        box(stage, 0x100e1a, s * x, y + 0.166, z, 3.18, 0.29, 0.38)
        box(stage, 0x381623, s * x, y + 0.343, z, 3.18, 0.113, 0.54)
      }
      box(stage, amber, s * 3.72, y - 0.06, z + 0.405, 0.16, 0.016, 0.01)
    }
  }
  stage.add(backs)
  const curtain = paint(512, 256, (c, w, h) => {
    for (let x = 0; x < w; x++) {
      const v = Math.sin((x * Math.PI) / 8 + Math.sin((x * Math.PI) / 16))
      c.fillStyle = 'rgb(' + [24 + 11 * v, 23 + 10 * v, 47 + 19 * v].join(',') + ')'
      c.fillRect(x, 0, 1, h)
    }
  })
  panel(stage, curtain, 0, 3.5, -10.44, 22, 7, true)
  const exit = sign('EXIT', 192, 82, '#56131a', '#ab8068', '68px Broadcast')
  for (const s of [-1, 1]) {
    panel(stage, exit, s * 3.72, 2.49, -10.39, 0.65, 0.27, true)
    const wing = group(stage, s * 7.9, 0, -5)
    wing.rotation.y = (-s * Math.PI) / 2
    panel(wing, curtain, 0, 3, 0, 12, 6, true)
  }
}

function ceiling(stage) {
  // Extend the grid past the sightlines over the apartment walls.
  const columns = 4
  const rows = 8
  const halfWidth = columns * 3
  const halfDepth = rows * 1.618
  const beams = new T.InstancedMesh(new T.BoxGeometry(), iron, 2 * (columns + rows + 1))
  const matrix = new T.Matrix4()
  let index = 0
  for (let i = -columns; i <= columns; i++) {
    const edge = Math.abs(i) === columns
    matrix.makeScale(edge ? 0.16 : 0.091, edge ? 0.32 : 0.19, 2 * halfDepth + 0.16)
    beams.setMatrixAt(index++, matrix.setPosition(i * 3, edge ? 5.12 : 5.17, 2))
  }
  for (let i = -rows; i <= rows; i++) {
    const edge = Math.abs(i) === rows
    matrix.makeScale(2 * halfWidth, edge ? 0.3 : 0.08, edge ? 0.16 : 0.092)
    beams.setMatrixAt(index++, matrix.setPosition(0, edge ? 5.12 : 5.035, 2 + i * 1.618))
  }
  stage.add(beams)
}

export function studio(stage) {
  box(stage, finish(0x353345, 18), 0, -0.04, -4.24, 16, 0.08, 12.48)
  ceiling(stage)
  for (const x of [-6, -3, 0, 3, 6]) {
    for (const z of [-7.54, -3.65])
      cylinder(stage, iron, x, z < -5 ? 4.11 : 4.8, z, 0.023, z < -5 ? 2.08 : 0.73)
  }
  for (const x of [-3, 0, 3])
    wire(
      stage,
      black,
      [
        [x, 4.15, -3.65],
        [x + 0.52, 3.76, -3.65],
        [x + 1, 4.18, -3.65],
        [x + 1.81, 3.91, -3.65],
        [x + 3, 4.19, -3.65],
      ],
      0.019,
    )
  gallery(stage)
  camera(stage, -1.65, -4.39, 1)
  camera(stage, 1.78, -4.63, 2)
  camera(stage, 4.9, -4.12, 3)
  camera(stage, -5.45, -2.1, 4)
  grid(stage, -7.54, 3.09)
  grid(stage, -3.65, 4.14)
  // Keep the apartment's shared materials at full brightness.
  const dimmed = new Map()
  const brightness = 0.13
  stage.traverse((obj) => {
    const source = obj.material
    if (!source) return
    if (!dimmed.has(source)) {
      const material = source.clone()
      material.color.multiplyScalar(brightness)
      material.specular?.multiplyScalar(brightness)
      dimmed.set(source, material)
    }
    obj.material = dimmed.get(source)
    obj.castShadow = false
    obj.receiveShadow = false
  })
}
