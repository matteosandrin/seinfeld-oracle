import * as T from 'three'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'
import {
  black,
  box,
  brass,
  cylinder,
  finish,
  grain,
  group,
  loft,
  moulding,
  paint,
  panel,
  ring,
  shadow,
  steel,
  topPanel,
  turned,
  wire,
} from './model.js'

// Project the texture onto the curved surface in local millimeters.
function faceMap(object, width, height, center = 0) {
  const geometry = object.geometry
  const p = geometry.attributes.position
  const uv = []
  for (let i = 0; i < p.count; i++) uv.push(0.5 + p.getX(i) / width, 0.5 + (p.getY(i) - center) / height)
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
}

function display(face) {
  const glass = paint(512, 384, (c, w, h) => {
    const glow = c.createRadialGradient(230, 166, 56, 245, 190, 300)
    glow.addColorStop(0, '#d1d9cc')
    glow.addColorStop(0.82, '#a7b3ad')
    glow.addColorStop(1, '#536065')
    c.fillStyle = glow
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#263a4818'
    for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1)
    c.transform(1, 0.35, -0.08, 1, 0, -100)
    c.fillStyle = '#dcf1ff34'
    for (let i = 0; i < 16; i++) c.fillRect(34, i * 32, 127, 12)
    grain(c, w, h, 14)
  })
  const phosphor = finish(0x656c74, 75, 0x665f62, { map: glass, emissiveMap: glass, emissive: 0xbcc6cc })
  const tube = moulding(face, phosphor, [
    [-16, 98, 127, 277, 15],
    [-11, 94, 131, 273, 16],
    [-8, 79, 142, 262, 19],
    [-5, 52, 163, 241, 20],
    [-4, 25, 183, 221, 10],
  ])
  faceMap(tube, 196, 150, 202)
}

function badge(face) {
  const apple = paint(128, 144, (c) => {
    c.clip(
      new Path2D(
        'M65 33 Q66 8 92 3 Q91 26 65 33 M107 45 C91 25 76 40 63 40 ' +
          'C16 20 0 67 22 111 C43 156 50 127 68 131 Q92 147 111 99 Q78 74 107 45',
      ),
    )
    const stripes = ['#65ad44', '#ffc51a', '#f77c22', '#e72937', '#9c419c', '#179fdb']
    stripes.forEach((color, i) => {
      c.fillStyle = color
      c.fillRect(0, i ? 36 + 18 * i : 0, 128, i ? 18 : 54)
    })
  })
  box(face, 0x9a907c, -91, 52, 0.3, 24, 25, 1, 0.5)
  box(face, 0xd1c5ad, -91, 52, 0.8, 22, 23, 1, 0.5)
  panel(face, apple, -91, 52, 1.5, 21, 22).material.alphaTest = 0.5
}

function keyboard(mac, beige) {
  const base = group(mac, 12, 0, 238)
  base.rotation.y = -0.12
  shadow(base, 0, 0.4, 0, 332, 150)
  box(base, 0x948875, 0, 5, 0, 328, 10, 139, 4)
  const deck = group(base, 0, 20, 0)
  deck.rotation.x = 0.09
  box(deck, beige, 0, -3, 0, 338, 24, 148, 5)
  box(deck, 0x51483f, 0, 9, 1, 292, 2, 100, 1)
  // M0110 layout. Each unit is one key pitch.
  const rows = [
    [...'`1234567890-=', ['backspace', 2]],
    [['tab', 1.5], ...'QWERTYUIOP[]', ['\\', 1.5]],
    [['caps lock', 1.75], ..."ASDFGHJKL;'", ['return', 2.25]],
    [['shift', 2.25], ...'ZXCVBNM,./', ['shift', 2.75]],
    [
      ['option', 1.5],
      ['\u2318', 1.5],
      ['', 9],
      ['enter', 1.5],
      ['option', 1.5],
    ],
  ]
  const count = rows.reduce((n, row) => n + row.length, 0)
  const keys = new T.InstancedMesh(new RoundedBoxGeometry(17, 14, 17, 1, 2), beige, count)
  const legends = paint(1200, 400, (c) => {
    c.translate(600, 200)
    c.fillStyle = '#372f29'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    let index = 0
    for (const [i, row] of rows.entries()) {
      let x = -7.5
      for (const [label, size = 1] of row) {
        const center = x + size / 2
        const key = new T.Matrix4().makeScale((size * 19 - 2) / 17, 1, 1)
        key.setPosition(center * 19, 17, (i - 2) * 19)
        keys.setMatrixAt(index, key)
        keys.setColorAt(index++, new T.Color(size === 1 || !label ? 0xfffdf9 : 0xc7c2bc))
        c.font = label.length > 1 ? 'bold 15px sans-serif' : 'bold 24px sans-serif'
        c.fillText(label, center * 80, (i - 2) * 80)
        x += size
      }
    }
  })
  const print = topPanel(deck, legends, 0, 24.2, 0, 285, 95)
  Object.assign(print.material, { transparent: true, depthWrite: false })
  keys.castShadow = keys.receiveShadow = true
  deck.add(keys)
  wire(
    mac,
    0x9d9584,
    [
      [-92, 15, 124],
      [-88, 6, 145],
      [-49, 5, 139],
      [-13, 17, 165],
    ],
    2.7,
  )
}

function mouse(mac, beige) {
  const body = group(mac, 247, 0, 226)
  body.rotation.y = -0.31
  shadow(body, 0, 0.4, 0, 64, 97)
  box(body, 0x837767, 0, 4, 0, 58, 8, 92, 3)
  box(body, beige, 0, 18, 0, 63, 26, 97, 6)
  box(body, 0x948775, 0, 31, -25, 49, 6, 27, 2).rotation.x = -0.14
  wire(
    mac,
    0x9d9584,
    [
      [262, 16, 181],
      [272, 6, 140],
      [264, 3, 104],
      [188, 3, 61],
      [161, 3, 16],
      [178, 3, -94],
      [159, 5, -144],
      [122, 21, -150],
      [93, 40, -123],
    ],
    2.5,
    64,
  )
}

// Macintosh 128K, 1984. The front panel tilts back from the foot.
export function macintosh(anchor) {
  const mac = group(anchor, 0, 0, -0.018)
  mac.scale.setScalar(0.001)
  const beige = finish(0xd8cdb6, 22, 0x34302a)
  const seam = 0x756b59
  shadow(mac, 0, 0.4, 0, 241, 264)
  box(mac, seam, 0, 5, -3, 221, 10, 243, 3)
  box(mac, beige, 0, 18, -3, 231, 28, 254, 4)
  box(mac, 0x4d463d, -92, 15, 124, 15, 14, 2, 1)
  const face = group(mac, 0, 33, 143)
  face.rotation.x = -0.062
  moulding(face, beige, [
    [-258, 105, 0, 277, 9],
    [-253, 111, -3, 284, 12],
    [-40, 122, -2, 312, 10],
    [-37, 122, -2, 312, 10],
  ])
  box(face, seam, 0, 155, -36, 242, 311, 4, 2)
  // Continue the lip inwards to form the recessed screen surround.
  moulding(
    face,
    beige,
    [
      [-35, 123, -2, 313, 10],
      [-4, 123, -2, 313, 10],
      [-1, 122, -1, 312, 9],
      [0, 119, 2, 309, 8],
      [0, 108, 117, 287, 18],
      [-1, 106, 119, 285, 17],
      [-13, 96, 129, 275, 14],
    ],
    false,
  )
  display(face)
  badge(face)
  box(face, 0xa69982, 47, 60, 0.4, 114, 13, 1, 0.5)
  box(face, 0x2a2320, 47, 61, 1, 107, 7, 1)
  cylinder(face, 0x554c41, 101, 47, 0.5, 1.7, 1).rotation.x = Math.PI / 2
  const vents = paint(512, 80, (c) => {
    c.fillStyle = '#463e36'
    for (let i = 0; i < 26; i++) c.fillRect(i * 20, 0, 9, 80)
  })
  for (const s of [-1, 1]) {
    const grille = panel(face, vents, s * 117.1, 30, -144, 180, 28)
    grille.rotation.y = s * (Math.PI / 2 + 0.052)
    Object.assign(grille.material, { transparent: true, depthWrite: false })
  }
  box(face, seam, 0, 302, -109, 142, 2, 49, 1).rotation.x = -0.131
  box(face, 0x473f37, 0, 302, -115, 128, 3, 30, 1).rotation.x = -0.131
  keyboard(mac, beige)
  mouse(mac, beige)
}

const graphite = finish(0x313036, 32, 0x393843)
const rubber = finish(0x151419, 15, 0x242327)

function chairBase(chair) {
  shadow(chair, 0, 0.4, 0, 518, 480, 0.42)
  cylinder(chair, steel, 0, 238, 0, 21, 192)
  cylinder(chair, graphite, 0, 145, 0, 33, 126)
  cylinder(chair, rubber, 0, 213, 0, 35, 14)
  const boot = [[32, 244]]
  for (let y = 245; y < 322; y += 9) boot.push([41, y], [41, y + 3], [34, y + 7])
  turned(chair, rubber, boot)
  cylinder(chair, graphite, 0, 106, 0, 57, 58, 49)
  for (let i = 0; i < 5; i++) {
    const foot = group(chair)
    foot.rotation.y = 0.31 + (i * 2 * Math.PI) / 5
    moulding(foot, graphite, [
      [28, 34, 81, 128, 11],
      [78, 28, 76, 120, 10],
      [236, 20, 66, 97, 9],
      [287, 18, 63, 89, 8],
      [296, 14, 64, 86, 8],
    ])
    cylinder(foot, graphite, 0, 74, 279, 18, 32)
    const fork = group(foot, 0, 0, 279)
    fork.rotation.y = 0.87 - i * 0.58
    cylinder(fork, steel, 0, 54, 0, 8, 15)
    box(fork, graphite, 0, 36, 10, 17, 35, 45, 8).rotation.x = 0.45
    for (const side of [-1, 1]) {
      cylinder(fork, rubber, 15 * side, 27, 20, 27, 14).rotation.z = Math.PI / 2
      cylinder(fork, graphite, 22 * side, 27, 20, 19, 3).rotation.z = Math.PI / 2
    }
    shadow(fork, 0, 0.4, 20, 54, 46)
  }
  box(chair, rubber, 0, 350, -16, 155, 61, 212, 19)
  cylinder(chair, graphite, 0, 317, 68, 31, 38, 25)
  wire(
    chair,
    steel,
    [
      [0, 350, 46],
      [-122, 353, 52],
      [-178, 345, 98],
    ],
    6,
  )
  box(chair, graphite, -182, 345, 100, 38, 17, 72, 8).rotation.y = -0.5
}

// Form the shell and upholstery around the same curved seat or back profile.
function cushion(parent, cloth, back) {
  const width = back ? 220 : 238
  const height = back ? 176 : 219
  const contour = (scale, depth) =>
    Array.from({ length: 64 }, (_, i) => {
      const a = (i * Math.PI) / 32
      const x = Math.cos(a),
        y = Math.sin(a)
      const r = scale / (x ** 6 + y ** 6) ** (1 / 6)
      const u = x * r,
        v = y * r
      const bend = back ? 49 * u * u - 31 * v * v : 24 * u * u - 32 * Math.max(0, -v) ** 4
      const taper = back ? 1 + 0.065 * v : 1 - 0.06 * v
      return new T.Vector3(width * u * taper, height * v, depth + bend)
    })
  const layer = (mat, profile) =>
    loft(
      parent,
      mat,
      profile.map(([r, z]) => contour(r, z)),
      true,
    )
  layer(graphite, [
    [0.02, -36],
    [0.4, -34],
    [0.7, -30],
    [0.88, -24],
    [0.93, -18],
    [0.95, -9],
    [0.95, -3],
    [0.94, 0],
  ])
  layer(rubber, [
    [0.93, -2],
    [0.95, 1],
    [0.94, 5],
  ])
  const pad = layer(cloth, [
    [0.92, 3],
    [0.97, 7],
    [0.995, 18],
    [1, 31],
    [0.984, 45],
    [0.945, 55],
    [0.86, 61],
    [0.72, 63],
    [0.55, 62],
    [0.38, 60],
    [0.18, 59],
    [0.02, 59],
  ])
  faceMap(pad, 510, 510)
}

// Armless Herman Miller Ergon 3, mid-back.
export function swivelChair(anchor) {
  const chair = group(anchor)
  chair.scale.setScalar(0.001)
  const weave = paint(512, 512, (c, w, h) => {
    c.fillStyle = '#354e88'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#abb5de44'
    for (let x = 0; x < w; x += 4) for (let y = 0; y < h; y += 4) c.fillRect(x, y + (x % 8) / 2, 2, 2)
    grain(c, w, h, 46)
  })
  const cloth = finish(0xffffff, 9, 0x1b1921, { map: weave, bumpMap: weave, bumpScale: 0.0004 })
  chairBase(chair)
  const seat = group(chair, 0, 412, 15)
  seat.rotation.x = -Math.PI / 2
  cushion(seat, cloth, false)
  const back = group(chair, 0, 770, -224)
  back.rotation.x = -0.16
  cushion(back, cloth, true)
  const bracket = group(chair, 0, 372, 0)
  bracket.rotation.set(-Math.PI / 2, Math.PI, 0, 'YXZ')
  moulding(bracket, graphite, [
    [-11, 39, -95, -64, 8],
    [0, 42, -242, -78, 8],
    [26, 42, -273, -216, 12],
    [68, 41, -285, -242, 12],
    [209, 36, -291, -254, 10],
    [301, 36, -297, -262, 10],
  ])
  box(back, rubber, 0, -82, -57, 109, 161, 46, 22)
  box(back, graphite, 0, -78, -71, 99, 147, 32, 16)
  const dial = group(back, 0, -45, -85)
  dial.rotation.x = -Math.PI / 2
  turned(dial, rubber, [
    [32, 0],
    [36, 4],
    [36, 17],
    [32, 21],
    [0, 21],
  ])
  cylinder(dial, graphite, 0, 21, 0, 26, 3, 24)
  cylinder(dial, rubber, 0, 22, 0, 9, 2)
  box(dial, graphite, 0, 23, 0, 13, 2, 3, 1).rotation.y = 0.42
}

// Luceplan Berenice D12. Use millimeters for the two 450 mm arms and reflector.
export function deskLamp(anchor) {
  const lamp = group(anchor)
  lamp.scale.setScalar(0.001)
  const enamel = finish(0x22232a, 56, 0x685e56)
  const alloy = finish(0x494850, 72, 0x918780)
  shadow(lamp, 0, 0.4, 0, 152, 152)
  cylinder(lamp, rubber, 0, 2, 0, 71, 4)
  turned(lamp, enamel, [
    [73, 3],
    [75, 5],
    [75, 13],
    [74, 15],
    [71, 17],
    [44, 20],
    [20, 21],
    [0, 21],
  ])
  ring(lamp, alloy, 0, 6, 0, 74.8, 0.7)
  cylinder(lamp, black, 0, 22, 0, 20, 5, 17)
  cylinder(lamp, alloy, 0, 27, 0, 13, 8)
  wire(
    lamp,
    rubber,
    [
      [0, 9, -70],
      [0, 6, -91],
      [25, 3, -143],
      [35, 3, -184],
      [34, 0, -199],
      [31, -24, -207],
      [-14, -280, -210],
      [-36, -671, -230],
      [-40, -722, -233],
      [-62, -736, -234],
      [-172, -736, -247],
    ],
    2.4,
    64,
  )

  const frame = group(lamp)
  frame.rotation.y = 0.5
  function pivot(x, y, radius) {
    const joint = group(frame, x, y, 0)
    joint.rotation.x = Math.PI / 2
    cylinder(joint, black, 0, 0, 0, radius, 20)
    for (const side of [-1, 1]) {
      cylinder(joint, enamel, 0, side * 11, 0, radius - 1, 3)
      cylinder(joint, brass, 0, side * 13, 0, radius * 0.62, 2)
      box(joint, black, 0, side * 14, 0, radius * 0.76, 0.6, 1.6).rotation.y = 0.7
    }
  }
  function arm(x, y, angle) {
    const link = group(frame, x, y, 0)
    link.rotation.z = angle
    cylinder(link, enamel, 0, 225, 0, 5, 450)
    cylinder(link, alloy, -15, 225, 0, 2, 430)
    for (const end of [12, 438]) {
      box(link, enamel, -7, end, 0, 23, 9, 9, 4)
      cylinder(link, enamel, 0, end, 0, 7, 23)
      cylinder(link, steel, -15, end, 0, 2.7, 10).rotation.x = Math.PI / 2
    }
    return [x - 450 * Math.sin(angle), y + 450 * Math.cos(angle)]
  }
  pivot(0, 42, 14)
  const elbow = arm(0, 42, -0.18)
  pivot(...elbow, 15)
  const wrist = arm(...elbow, 1.71)
  pivot(...wrist, 11)

  const head = group(frame, ...wrist, 0)
  head.rotation.z = -0.31
  box(head, enamel, -28, 0, 0, 56, 11, 15, 5)
  const shade = group(head, -59, -28, 0)
  shade.rotation.x = -0.14
  turned(shade, enamel, [
    [46, 0],
    [50, 0],
    [51, 1],
    [51, 4],
    [48, 9],
    [41, 15],
    [30, 20],
    [18, 22],
    [0, 22],
  ])
  ring(shade, alloy, 0, 2, 0, 50.6, 0.9)
  cylinder(shade, black, 0, 26, 0, 19, 13, 15)
  cylinder(shade, enamel, 0, 34, 0, 14, 5)
  box(shade, graphite, 0, 38, 0, 14, 6, 12, 2).rotation.z = 0.2
  // The lathe maps the center of the lens to the bottom of the texture.
  const glow = paint(4, 128, (c, w, h) => {
    const gradient = c.createLinearGradient(0, h, 0, 0)
    gradient.addColorStop(0, '#fffbe1')
    gradient.addColorStop(0.48, '#ffdc99')
    gradient.addColorStop(0.77, '#e99848')
    gradient.addColorStop(1, '#87532a')
    c.fillStyle = gradient
    c.fillRect(0, 0, w, h)
  })
  const glass = finish(0x685445, 32, 0x574c36, { emissive: 0xffffff, emissiveMap: glow })
  turned(shade, glass, [
    [0, -7],
    [24, -6],
    [38, -4],
    [46, -1],
    [47, 1],
  ])
  const beam = new T.SpotLight(0xffcf91, 0.52, 0.78, 0.69, 0.72)
  beam.position.y = -8
  beam.target.position.y = -400
  beam.castShadow = true
  beam.shadow.camera.near = 0.03
  beam.shadow.normalBias = 0.001
  beam.shadow.autoUpdate = false
  beam.shadow.needsUpdate = true
  shade.add(beam, beam.target)
}
