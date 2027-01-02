import * as T from 'three'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'
import { group, mesh, finish, ball, wire, loft, paint } from './model.js'

const enamel = finish(0x128751, 48, 0xabcaba)
const alloy = finish(0xbfc1bb, 58, 0xfff8ea)
const graphite = finish(0x33333a, 38, 0x958e83)
const rubber = finish(0x17171b, 15, 0x262324)
const leather = finish(0x262127, 23, 0x514437)
const amber = finish(0xed8c22, 35, 0xffdf98)
const sides = [-1, 1]
const up = new T.Vector3(0, 1, 0)
const shaft = new T.CylinderGeometry(1, 1, 1, 20)
const pin = new T.CylinderGeometry(1, 1, 1, 8)

function box(parent, material, x, y, z, w, h, d, radius = 0) {
  const geometry = radius ? new RoundedBoxGeometry(w, h, d, 1, radius) : new T.BoxGeometry(w, h, d)
  return mesh(parent, geometry, material, x, y, z)
}

function tube(parent, material, a, b, radius) {
  const start = new T.Vector3(...a)
  const axis = new T.Vector3(...b).sub(start)
  const part = mesh(parent, radius < 4 ? pin : shaft, material, ...start.addScaledVector(axis, 0.5).toArray())
  part.scale.set(radius, axis.length(), radius)
  part.quaternion.setFromUnitVectors(up, axis.normalize())
  return part
}

function axle(parent, material, x, y, z, radius, length) {
  return tube(parent, material, [x, y, z - length / 2], [x, y, z + length / 2], radius)
}

function hoop(parent, material, x, y, z, radius, thickness) {
  return mesh(parent, new T.TorusGeometry(radius, thickness, 8, 72), material, x, y, z)
}

function wheel(bike, x) {
  const hub = group(bike, x, 0, 0)
  const section = (material, profile) => {
    const points = profile.map(([r, z]) => new T.Vector2(r, z))
    mesh(hub, new T.LatheGeometry(points, 96), material, 0, 0, 0).rotation.x = Math.PI / 2
  }
  section(rubber, [
    [298, -12],
    [311, -21],
    [322, -22],
    [334, -16],
    [339, -8],
    [339, 8],
    [334, 16],
    [322, 22],
    [311, 21],
    [298, 12],
  ])
  section(alloy, [
    [282, 0],
    [287, -11],
    [300, -12],
    [300, 12],
    [287, 11],
    [282, 0],
  ])
  for (const s of sides) {
    hoop(hub, 0xac7946, 0, 0, s * 14, 306, 6)
    hoop(hub, graphite, 0, 0, s * 11, 290, 1.2)
    axle(hub, alloy, 0, 0, s * 29, 24, 5)
    axle(hub, graphite, 0, 0, s * 67, 10, 9)
  }
  axle(hub, alloy, 0, 0, 0, 13, 132)
  const block = new T.BoxGeometry(15, 7, 28)
  for (let i = 0; i < 72; i++) {
    const tread = group(hub)
    tread.rotation.z = (i * Math.PI) / 36
    mesh(tread, block, rubber, 0, 338, 0).rotation.y = i % 2 ? 0.26 : -0.26
  }
  // Cross the spokes between the two flanges and alternating rim holes.
  for (let i = 0; i < 32; i++) {
    const spoke = group(hub)
    spoke.rotation.z = ((i + 0.5) * Math.PI) / 16
    const s = i % 2 ? 1 : -1
    tube(spoke, alloy, [i % 4 < 2 ? 19 : -19, 8, s * 29], [0, 285, s * 3], 1.05)
    tube(spoke, graphite, [0, 273, s * 4], [0, 286, s * 3], 2.2)
  }
  const reflector = group(hub)
  reflector.rotation.z = x < 0 ? -0.69 : 0.69
  box(reflector, graphite, 0, 234, 0, 64, 20, 14, 4)
  box(reflector, amber, 0, 234, 0, 58, 15, 17, 3)
  tube(hub, graphite, [0, 285, 0], [0, 254, 0], 3)
}

function label(text, size) {
  const map = paint(256, 1024, (c, w, h) => {
    c.fillStyle = '#128751'
    c.fillRect(0, 0, w, h)
    for (const y of [90, 884]) {
      c.fillStyle = '#f4dfaa'
      c.fillRect(0, y, w, 7)
      c.fillStyle = '#e8a527'
      c.fillRect(0, y + 13, w, 18)
      c.fillStyle = '#102b2b'
      c.fillRect(0, y + 31, w, 8)
    }
    c.translate(w / 2, h / 2)
    c.rotate(-Math.PI / 2)
    c.font = 'italic bold ' + size + 'px sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.scale(1.6, 1)
    c.fillStyle = '#102c2a'
    c.fillText(text, 2, 4, 336)
    c.fillStyle = '#fff2d2'
    c.fillText(text, 0, 0, 336)
  })
  return finish(0xffffff, 48, 0xabcaba, { map })
}

function frame(bike, steering) {
  const crank = [-84, -42, 0]
  const seat = [-235, 493, 0]
  const head = [350, 493, 0]
  const crown = [394, 356, 0]
  tube(bike, enamel, crank, [-241, 514, 0], 16)
  tube(bike, label('ALPINE', 78), crank, [382, 383, 0], 19).rotateY(Math.PI)
  tube(bike, label('TRAIL  26', 42), seat, head, 15).rotateY(Math.PI)
  tube(bike, enamel, crown, head, 22)
  for (const s of sides) {
    const rear = [-508, 0, s * 60]
    tube(bike, enamel, rear, [-84, -42, s * 29], 10)
    tube(bike, enamel, rear, [-235, 493, s * 12], 8)
    wire(
      steering,
      enamel,
      [[508, 0, s * 55], [467, 68, s * 52], [400, 314, s * 40], [395, 346, s * 32], crown],
      13,
    )
    axle(bike, enamel, -508, 0, s * 59, 16, 11)
    axle(steering, enamel, 508, 0, s * 59, 16, 11)
    const rail = s * 25
    wire(
      bike,
      alloy,
      [
        [-37, 19, 0],
        [-54, 62, rail],
        [30, 139, rail],
        [64, 162, rail],
        [92, 151, rail],
        [115, 165, s * 8],
      ],
      2.8,
    )
  }
  tube(bike, alloy, [115, 165, -8], [115, 165, 8], 2.8)
  for (const x of [-225, 339]) tube(bike, enamel, [x - 14, 493, 0], [x + 14, 493, 0], 17)
  for (const y of [358, 495]) {
    const x = 350 - (y - 493) * 0.32
    tube(bike, graphite, [x + 2, y - 6, 0], [x - 2, y + 6, 0], 24)
    tube(bike, alloy, [x, y, 0], [x - 1, y + 4, 0], 25)
  }
  tube(bike, graphite, [-213, 415, 0], [-215, 422, 0], 16.6)
  tube(bike, amber, [-216, 425, 0], [-217, 429, 0], 16.6)
  tube(bike, alloy, [-239, 507, 0], [-268, 610, 0], 13)
  tube(bike, graphite, [-237, 500, 0], [-241, 515, 0], 19)
  axle(bike, alloy, -258, 508, 0, 6, 43)
  wire(
    bike,
    graphite,
    [
      [-258, 508, 21],
      [-247, 500, 25],
      [-220, 500, 24],
    ],
    4,
  )
  ball(bike, graphite, -218, 500, 24, 1).scale.set(9, 5, 4)
  ball(bike, graphite, -258, 508, 22, 3)
}

function saddle(bike) {
  const seat = group(bike, -269, 613, 0)
  axle(seat, graphite, 0, 0, 0, 13, 51)
  axle(seat, alloy, 0, 0, 0, 7, 55)
  axle(seat, rubber, 0, 0, 0, 3, 56)
  // Shape the raised tail and narrow nose with transverse sections.
  const sections = [
    [-119, 46, 8, 6],
    [-114, 44, 48, 15],
    [-100, 41, 66, 22],
    [-72, 38, 72, 23],
    [-44, 35, 68, 22],
    [-13, 34, 52, 19],
    [26, 34, 32, 16],
    [64, 35, 24, 15],
    [117, 36, 20, 14],
    [135, 36, 15, 11],
    [141, 36, 4, 5],
  ]
  loft(
    seat,
    leather,
    sections.map(([x, y, width, height]) =>
      Array.from({ length: 24 }, (_, i) => {
        const a = (i * Math.PI) / 12
        return new T.Vector3(x, y + height * Math.cos(a), width * Math.sin(a))
      }),
    ),
  )
  for (const s of sides) {
    wire(
      seat,
      alloy,
      [
        [-94, 27, s * 49],
        [-60, 3, s * 26],
        [0, 1, s * 20],
        [55, 4, s * 19],
        [98, 26, s * 10],
      ],
      3.5,
    )
    wire(
      seat,
      0x806249,
      sections.map(([x, y, w, h]) => [x, y - h * 0.32, s * w * 0.95]),
      1.4,
    )
    ball(seat, alloy, -72, 39, s * 71, 3)
  }
}

function brakes(bike, x, y, slope, stop) {
  for (const s of sides) {
    const pivot = [x, y, s * 45]
    const end = [x + slope * 24, y + 24, s * 75]
    tube(bike, graphite, pivot, end, 7)
    tube(bike, alloy, pivot, [x, y, s * 19], 5)
    axle(bike, alloy, x, y, s * 52, 9, 23)
    axle(bike, graphite, x, y, s * 64, 4, 3)
    box(bike, rubber, x, y, s * 16, 37, 9, 9, 2).rotation.z = -Math.atan(slope)
    tube(bike, alloy, end, stop, 1.3)
  }
  axle(bike, graphite, ...stop, 6, 10)
}

function controls(bike, steering) {
  tube(steering, alloy, [349, 496, 0], [325, 571, 0], 13)
  tube(steering, graphite, [347, 502, 0], [343, 515, 0], 19)
  tube(steering, graphite, [325, 571, 0], [439, 608, 0], 16)
  axle(steering, graphite, 439, 608, 0, 21, 49)
  axle(steering, alloy, 325, 571, 0, 7, 35)
  axle(steering, alloy, 439, 608, 0, 13, 153)
  axle(steering, graphite, 325, 571, 0, 4, 36)
  for (const z of [-18, 18]) axle(steering, alloy, 439, 608, z, 22, 3)
  const outlets = []
  for (const s of sides) {
    wire(
      steering,
      alloy,
      [
        [439, 608, 71 * s],
        [438, 609, 95 * s],
        [427, 626, 138 * s],
        [413, 628, 240 * s],
        [410, 628, 260 * s],
      ],
      11,
    )
    const handle = group(steering, 427, 626, s * 138)
    handle.rotation.y = -s * 0.14
    axle(handle, rubber, 0, 0, 66 * s, 16, 116)
    for (let i = 0; i < 13; i++) axle(handle, graphite, 0, 0, (20 + i * 8) * s, 16.7, 2.5)
    axle(handle, graphite, 0, 0, 124 * s, 17.5, 6)
    axle(handle, alloy, 0, 0, 128 * s, 10, 2)
    axle(handle, graphite, 0, 0, 129 * s, 5, 2)
    axle(handle, graphite, 0, 0, 0, 20, 20)
    axle(handle, alloy, 0, 0, 10 * s, 18, 4)
    tube(handle, graphite, [0, 0, 0], [37, -20, -7 * s], 10)
    tube(handle, alloy, [35, -11, -7 * s], [35, -29, -7 * s], 6)
    wire(
      handle,
      alloy,
      [
        [36, -20, -7 * s],
        [55, -23, 22 * s],
        [56, -26, 58 * s],
        [64, -30, 90 * s],
      ],
      4.5,
    )
    ball(handle, alloy, 64, -30, 90 * s, 6)
    const ferrule = [46, -22, -30 * s]
    tube(handle, alloy, [35, -20, -7 * s], ferrule, 5)
    outlets.push(handle.localToWorld(new T.Vector3(...ferrule)))
    tube(handle, graphite, [1, -14, 0], [-17, -31, 16 * s], 4)
    box(handle, rubber, -19, -33, 17 * s, 15, 9, 23, 3)
  }
  const [rear, front] = outlets
  brakes(steering, 413, 277, -0.34, [446, 361, 0])
  wire(
    steering,
    rubber,
    [steering.worldToLocal(front).toArray(), [551, 570, 77], [565, 482, 37], [487, 393, 15], [446, 361, 0]],
    2.7,
    48,
  )
  brakes(bike, -366, 256, 0.55, [-317, 345, 0])
  const outlet = (x, y, z) => steering.localToWorld(new T.Vector3(x, y, z)).toArray()
  wire(
    bike,
    rubber,
    [
      rear.toArray(),
      [554, 585, -40],
      [561, 537, 18],
      [425, 517, 28],
      [284, 512, 8],
      [-154, 512, 8],
      [-268, 485, 28],
      [-317, 345, 0],
    ],
    2.7,
    80,
  )
  wire(
    bike,
    graphite,
    [
      outlet(430, 610, 132),
      [515, 552, 163],
      [519, 472, 85],
      [416, 386, 34],
      [306, 310, 22],
      [-84, -51, 22],
      [-458, -22, 62],
      [-536, -47, 70],
    ],
    2.3,
    84,
  )
  for (const x of [-154, 110, 284]) tube(bike, graphite, [x, 506, 7], [x, 516, 7], 5)
}

function drive(bike) {
  const crank = group(bike, -84, -42, 0)
  axle(crank, graphite, 0, 0, 0, 24, 132)
  for (const r of [61, 87]) hoop(crank, alloy, 0, 0, r === 61 ? 37 : 46, r, 5)
  for (let i = 0; i < 5; i++) {
    const arm = group(crank)
    arm.rotation.z = (i * 2 * Math.PI) / 5
    box(arm, alloy, 0, 44, 46, 13, 88, 8, 2)
    axle(arm, graphite, 0, 63, 46, 5, 14)
  }
  for (let i = 0; i < 6; i++) axle(bike, i % 2 ? graphite : alloy, -508, 0, 31 + i * 5, 59 - 6 * i, 5)
  hoop(bike, graphite, -508, 0, 46, 43, 4)
  hoop(crank, graphite, 0, 0, 46, 93, 4)
  tube(bike, graphite, [-508, 43, 46], [-84, 51, 46], 4)
  for (let i = 0; i < 33; i++) axle(bike, alloy, -504 + i * 12.7, 43 + i * 0.24, 50, 2, 1.5)
  wire(
    bike,
    graphite,
    [
      [-546, -21, 46],
      [-544, -52, 63],
      [-489, -98, 64],
      [-416, -108, 56],
      [-84, -135, 46],
    ],
    4,
  )
  tube(bike, alloy, [-508, 0, 68], [-536, -47, 68], 9)
  tube(bike, graphite, [-536, -47, 71], [-485, -84, 71], 9)
  for (const [x, y] of [
    [-536, -47],
    [-485, -84],
  ]) {
    axle(bike, graphite, x, y, 62, 17, 12)
    axle(bike, alloy, x, y, 74, 6, 5)
  }
  for (const s of sides) {
    const arm = group(crank, 0, 0, 72 * s)
    arm.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2
    box(arm, alloy, 0, 84, 0, 26, 173, 14, 6)
    axle(arm, alloy, 0, 0, 0, 18, 17)
    axle(arm, graphite, 0, 0, 0, 10, 19)
    axle(arm, alloy, 0, 170, 18 * s, 9, 55)
    const pedal = group(arm, 0, 170, s * 65)
    pedal.rotation.z = -arm.rotation.z + 0.15
    axle(pedal, graphite, 0, 0, 0, 11, 86)
    for (const side of sides) {
      box(pedal, graphite, 35 * side, 0, 0, 12, 23, 86, 3)
      box(pedal, graphite, 0, 0, 38 * side, 72, 20, 11, 3)
      box(pedal, amber, 41 * side, 0, 0, 3, 12, 58)
    }
  }
}

// Combine static parts by material to keep the spokes and tread out of separate draw calls.
function assemble(parts, bike) {
  parts.updateMatrixWorld()
  const batches = new Map()
  parts.traverse((part) => {
    if (!part.isMesh) return
    const { material, geometry, matrixWorld } = part
    if (!batches.has(material)) batches.set(material, { positions: [], normals: [], uv: [], indices: [] })
    const { positions, normals, uv, indices } = batches.get(material)
    const { position, normal } = geometry.attributes
    const offset = positions.length / 3
    const transform = new T.Matrix3().getNormalMatrix(matrixWorld)
    const v = new T.Vector3()
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrixWorld).toArray(positions, positions.length)
      v.fromBufferAttribute(normal, i).applyNormalMatrix(transform).toArray(normals, normals.length)
    }
    if (material.map) uv.push(...geometry.attributes.uv.array)
    const count = geometry.index ? geometry.index.count : position.count
    for (let i = 0; i < count; i++) indices.push(offset + (geometry.index ? geometry.index.getX(i) : i))
  })
  for (const [material, { positions, normals, uv, indices }] of batches) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    if (uv.length) geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.setIndex(indices)
    mesh(bike, geometry, material, 0, 0, 0)
  }
}

export function bicycle(anchor) {
  // Build in millimetres with X forward and Y up, then hang the rear wheel.
  const bike = group(anchor)
  bike.scale.setScalar(0.001)
  bike.rotation.set(Math.PI, 0, -Math.PI / 2)
  const parts = new T.Group()
  // Shorten the hook and angle the wheels into the recess behind the trim.
  const inset = 110
  bike.position.z = inset / 1000
  box(parts, graphite, -806, 0, -308 + inset, 124, 54, 18, 6)
  wire(
    parts,
    rubber,
    [
      [-781, 0, -302 + inset],
      [-781, 0, -64],
      [-783, 0, 24],
      [-821, 0, 44],
      [-858, 0, 38],
      [-866, 0, 6],
    ],
    9,
  )
  const frameMount = new T.Group()
  // Turn the bars, fork and front wheel together about the headset.
  const pivot = group(frameMount, 350, 493, 0)
  pivot.quaternion.setFromAxisAngle(new T.Vector3(-44, 137, 0).normalize(), 0.12)
  const steering = group(pivot, -350, -493, 0)
  wheel(frameMount, -508)
  wheel(steering, 508)
  frame(frameMount, steering)
  saddle(frameMount)
  controls(frameMount, steering)
  drive(frameMount)
  frameMount.rotation.x = 0.29
  parts.add(frameMount)
  assemble(parts, bike)
}
