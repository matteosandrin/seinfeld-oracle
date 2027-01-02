import * as T from 'three'
import {
  group,
  finish,
  black,
  vinyl,
  box,
  cylinder,
  mesh,
  loft,
  moulding,
  wire,
  ring,
  turned,
  paint,
  grain,
  topPanel,
  shadow,
} from './model.js'

// Use millimeters for small parts. Keep each origin on the desk.
function prop(scene, x, height, z, angle, scale) {
  const g = group(scene, x, height, z)
  g.rotation.y = angle
  g.scale.setScalar(scale / 1000)
  return g
}

function touchTone(phone) {
  const face = group(phone, 0, 63.2, 49)
  face.rotation.x = Math.atan(0.4)
  box(face, black, 0, 0, 0, 125, 3, 116, 1.5)
  const buttons = Array.from('123456789*0#', (digit, i) => ({
    digit,
    x: ((i % 3) - 1) * 19.05,
    z: Math.floor(i / 3) * 19.05 - 37,
    letters: ['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PRS', 'TUV', 'WXY', '', 'OPER', ''][i],
  }))
  const texture = paint(768, 704, (c, w, h) => {
    c.fillStyle = '#302e30'
    c.fillRect(0, 0, w, h)
    grain(c, w, h, 38)
    c.translate(w / 2, h / 2)
    c.scale(w / 120, h / 111)
    for (const { x, z: y } of buttons) {
      c.fillStyle = '#131216'
      c.fillRect(x - 7.8, y - 7.8, 15.6, 15.6)
      c.fillStyle = '#565258'
      c.fillRect(x - 7.3, y - 7.3, 14.6, 14.6)
      c.fillStyle = '#08070a'
      c.fillRect(x - 6.6, y - 6.6, 13.2, 13.2)
    }
  })
  const plate = topPanel(face, texture, 0, 1.65, 0, 120, 111)
  plate.material.shininess = 32
  plate.material.specular.setHex(0x1b191b)
  const key = finish(0x817e7d, 60, 0x494446)
  for (const { x, z, digit, letters } of buttons) {
    box(face, key, x, 3.6, z, 12.4, 5.8, 12.4, 1.15)
    const print = paint(128, 128, (c) => {
      c.fillStyle = '#817e7d'
      c.fillRect(0, 0, 128, 128)
      c.textAlign = 'center'
      c.fillStyle = '#fffbef'
      c.font = 'bold 41px sans-serif'
      c.fillText(letters, 64, 44, 116)
      c.font = 'bold 78px sans-serif'
      c.fillText(digit === '*' ? '\u2217' : digit, 64, digit === '#' ? 93 : 115)
    })
    topPanel(face, print, x, 6.55, z, 10.4, 10.4)
  }
  box(face, black, 0, 2, 40, 51, 1.5, 12, 0.7)
  box(face, finish(0x252428, 110, 0xbababc), 0, 2.6, 40, 48, 1, 10, 0.45)
}

// Blend the flat grip into the two angled, circular cap rims.
function handsetShell(handset, shell) {
  const axis = new T.Vector3(0, 0, 1)
  const curves = Array.from({ length: 64 }, (_, j) => {
    const a = (Math.PI * j) / 32
    const c = Math.cos(a),
      s = Math.sin(a)
    const flat = Math.pow(c ** 4 + s ** 4, -0.25)
    const grip = new T.Vector3(0, 113.3 + 11.4 * c * flat, 16 * s * flat)
    const rim = new T.Vector3(30.6 * c, 15.5, 30.6 * s)
    rim.applyAxisAngle(axis, -0.28)
    rim.x += 67
    rim.y += 60
    return new T.CubicBezierCurve3(
      grip,
      new T.Vector3(36 + 12 * c, grip.y, grip.z),
      new T.Vector3(84.5 + 40.5 * c, 105 + 13 * c, 27 * s),
      rim,
    )
  })
  const rings = []
  for (let i = -32; i <= 32; i++) {
    rings.push(
      curves.map((curve) => {
        const point = curve.getPoint(Math.abs(i) / 32)
        point.x *= Math.sign(i)
        return point
      }),
    )
  }
  loft(handset, shell, rings, false)
}

function receiver(phone, shell) {
  const handset = group(phone, 0, 0, -51)
  handsetShell(handset, shell)
  for (const s of [-1, 1]) {
    const support = group(handset, s * 32, 0, 0)
    for (const side of [-1, 1]) {
      const hook = group(support)
      hook.rotation.y = side === 1 ? 0 : Math.PI
      moulding(hook, shell, [
        [10, 7, 46, 82, 3],
        [17, 6.5, 46, 103, 4],
        [20, 6, 46, 108, 4],
        [24, 6, 46, 109, 4],
        [28, 6, 46, 107, 4],
        [31, 6.5, 46, 100, 4],
        [35, 8, 55, 83, 5],
      ])
    }
    cylinder(support, black, 0, 70, 0, 7, 44)
    cylinder(support, 0x736e68, 0, 94, 0, 5, 7)
    const end = group(handset, s * 67, 60, 0)
    end.rotation.z = -s * 0.28
    turned(end, shell, [
      [0, 2],
      [21, 1],
      [26, 0],
      [28, 0],
      [29.6, 0.8],
      [30.5, 3],
      [30.6, 13],
      [30, 14],
      [29.5, 14.4],
      [29.6, 15],
      [30.6, 15.5],
    ])
    ring(end, black, 0, 14.6, 0, 29.75, 0.48)
  }
}

function phoneCord(phone) {
  const rubber = finish(0x141318, 45, 0x393539)
  wire(
    phone,
    rubber,
    [
      [-95, 89, -51],
      [-114, 88, -49],
      [-121, 81, -40],
      [-122, 79, -38],
    ],
    2.1,
  )
  // Wrap the coil around the bend without stretching the pitch.
  const path = new T.CatmullRomCurve3(
    [
      [-121, 81, -40],
      [-126, 59, -20],
      [-125, 14, 8],
      [-120, 8, 42],
      [-125, 8, 98],
      [-138, 8, 140],
      [-126, 8, 156],
      [-105, 8, 145],
      [-89, 8, 99],
      [-85, 15, 56],
    ].map((p) => new T.Vector3(...p)),
  )
  const contact = paint(256, 512, (c, w, h) => {
    c.scale(w / 100, h / 200)
    c.translate(160, 20)
    c.filter = 'blur(9px)'
    c.lineCap = 'round'
    c.lineWidth = 13
    c.strokeStyle = '#120a09'
    c.beginPath()
    for (const { x, y, z } of path.getPoints(100)) if (y < 13) c.lineTo(x, z)
    c.stroke()
  })
  const shade = topPanel(phone, contact, -110, 0.45, 80, 100, 200)
  Object.assign(shade.material, { transparent: true, opacity: 0.75, depthWrite: false })
  const turns = Math.round(path.getLength() / 4.6)
  const steps = turns * 12
  const frames = path.computeFrenetFrames(steps, false)
  const points = []
  for (let i = 0; i <= steps; i++) {
    const a = (i * Math.PI) / 6,
      r = 5.6 * Math.min(1, i / 14, (steps - i) / 14)
    points.push(
      path
        .getPointAt(i / steps)
        .addScaledVector(frames.normals[i], r * Math.cos(a))
        .addScaledVector(frames.binormals[i], r * Math.sin(a))
        .toArray(),
    )
  }
  wire(phone, rubber, points, 2)
  wire(
    phone,
    rubber,
    [
      [-85, 15, 56],
      [-82, 19, 46],
      [-69, 20, 43],
    ],
    2.1,
  )
  box(phone, rubber, -69, 20, 43, 11, 10, 13, 1.5)
  const line = new T.CatmullRomCurve3(
    [
      [0, 15, -110],
      [8, 4, -142],
      [54, 4, -186],
      [84, 3, -218],
      [90, -3, -224],
      [92, -16, -225],
      [99, -165, -239],
      [102, -332, -245],
      [101, -372, -241],
      [94, -377, -221],
      [78, -377, -80],
      [237, -377, 154],
      [417, -377, 290],
      [790, -377, 384],
    ].map((p) => new T.Vector3(...p)),
  )
  wire(
    phone,
    rubber,
    line.getPoints(100).map((v) => [v.x, Math.max(-377, v.y), v.z]),
    2.4,
  )
}

// Western Electric 2500DMG-03. The desk set measures 8.30 x 4.91 x 9 inches.
export function telephone(scene, height) {
  const p = prop(scene, 0.435, height, 0.1, Math.PI + 0.47, 1)
  const shell = finish(0x101016, 105, 0x8d8b94)
  shadow(p, 0, 0.4, 0, 153, 240)
  for (const x of [-54, 54]) for (const z of [-98, 98]) cylinder(p, black, x, 3.5, z, 11, 7)
  box(p, black, 0, 6, 0, 131, 5, 219, 2)
  moulding(p, shell, [
    [-114, 58, 10, 52, 3],
    [-113, 63, 7, 56, 4],
    [-110, 66, 6, 59, 5],
    [-105, 68, 6, 60, 6],
    [-90, 68, 6, 61, 7],
    [-80, 68, 6, 59, 8],
    [-67, 68, 6, 52, 10],
    [-51, 68, 6, 49, 10],
    [-35, 68, 6, 53, 10],
    [-25, 68, 6, 68, 9],
    [-19, 68, 6, 80, 8],
    [-14, 68, 6, 85, 7],
    [-8, 68, 6, 86, 6],
    [0, 68, 6, 82.8, 6],
    [100, 68, 6, 42.8, 6],
    [105, 68, 6, 40.8, 6],
    [109, 67, 6, 39, 5],
    [112, 65, 6, 37, 4],
    [113.5, 62, 7, 34, 3],
    [114, 59, 9, 31, 2],
  ])
  touchTone(p)
  receiver(p, shell)
  phoneCord(p)
}

// Sony TV remote. The long axis points from the infrared window to the wrist.
export function commander(scene, height) {
  const remote = prop(scene, 0.14, height, -0.09, Math.PI + 0.2, 1)
  remote.userData.action = 'sound'
  shadow(remote, 0, 0.4, 0, 59, 195)
  box(remote, vinyl, 0, 8, 0, 49, 16, 181, 7)
  box(remote, black, 0, 12, 0, 50, 3, 182, 1.5)
  box(remote, 0x35333e, 0, 16, 0, 51, 8, 182, 3.8)
  box(remote, finish(0x1d0c17, 90), 0, 13, -90, 40, 12, 5, 2)
  const pad = paint(288, 1104, (c, w, h) => {
    c.fillStyle = '#292833'
    c.fillRect(0, 0, w, h)
    c.translate(w / 2, h / 2)
    c.scale(6, 6)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#f3e9d8'
    c.font = 'bold 2.8px sans-serif'
    for (const [label, x, z] of [
      ['MUTING', -14, -81],
      ['TV/VIDEO', 0, -81],
      ['POWER', 14, -81],
      ['VOL', -14, 27],
      ['CH', 14, 27],
      ['MENU', 0, 29],
    ])
      c.fillText(label, x, z)
    c.font = 'bold 8px serif'
    c.fillText('SONY', 0, 69)
    c.font = '3px sans-serif'
    c.fillText('RM-Y167', 0, 77)
    c.strokeStyle = '#98929c'
    c.lineWidth = 0.35
    c.strokeRect(-20, -49, 40, 55)
    grain(c, w, h, 12)
  })
  topPanel(remote, pad, 0, 20.1, 0, 45, 172)
  function key(x, z, w, d, color, label = '') {
    box(remote, black, x, 20.2, z, w + 1.5, 1, d + 1.5, 0.45)
    box(remote, color, x, 21.5, z, w, 4.1, d, 1.95)
    if (!label) return
    const icon = paint(96, 72, (c) => {
      c.fillStyle = color === 0xc2bdba ? '#221f25' : '#fff9ee'
      c.textAlign = 'center'
      c.font = 'bold 64px sans-serif'
      c.fillText(label, 48, 58, 90)
    })
    const m = topPanel(remote, icon, x, 23.65, z, w * 0.8, 5.1)
    m.material.transparent = true
  }
  for (const [i, color] of [0xaba7a1, 0x73717a, 0x48a673].entries()) key((i - 1) * 13, -69, 10, 6, color)
  for (let i = 0; i < 12; i++)
    key(
      ((i % 3) - 1) * 12,
      -40 + 12 * Math.floor(i / 3),
      9,
      8,
      0xc2bdba,
      i < 9 ? String(i + 1) : ['JUMP', '0', 'ENTER'][i - 9],
    )
  for (let i = 0; i < 3; i++) {
    key((i - 1) * 13, -55, 10, 6, 0x524e5a, ['TV', 'VTR', 'DBS'][i])
    key((i - 1) * 13, 14, 10, 6, 0x526581, ['<<', 'PLAY', '>>'][i])
  }
  for (const x of [-13, 13]) {
    key(x, 35, 10, 12, 0x686771, '+')
    key(x, 48, 10, 12, 0x686771, '-')
  }
  cylinder(remote, black, 0, 20.7, 41, 6.5, 2)
  cylinder(remote, 0xb3a585, 0, 22.5, 41, 5.2, 3)
  return remote
}

export function marker(scene, height) {
  const pen = prop(scene, -0.166, height, -0.11, 1.31, 1)
  shadow(pen, 0, 0.4, 0, 142, 16)
  const shaft = group(pen, 0, 7, 0)
  shaft.rotation.z = Math.PI / 2
  const ink = finish(0x131318, 69, 0x6d6560)
  const print = paint(256, 768, (c, w, h) => {
    c.fillStyle = '#d7d2c8'
    c.fillRect(0, 0, w, h)
    c.translate(146, 0)
    c.rotate(Math.PI / 2)
    c.fillStyle = '#141217'
    c.font = 'italic bold 91px Marker, cursive'
    c.fillText('Sharpie', 44, 27)
    c.font = 'bold 34px sans-serif'
    c.fillText('FINE POINT', 416, -10)
    c.font = 'italic 28px sans-serif'
    c.fillText('Permanent Marker', 405, 27)
    grain(c, w, h, 10)
  })
  const barrel = finish(0xffffff, 46, 0x615c52, { map: print })
  mesh(shaft, new T.CylinderGeometry(6.2, 5.6, 91, 48, 1, true, -Math.PI), barrel, 0, -21, 0)
  turned(shaft, ink, [
    [0, -68],
    [4.4, -68],
    [5.6, -67],
    [5.6, -66],
    [0, -66],
  ])
  ring(shaft, 0xbeb8ae, 0, -66, 0, 5.3, 0.48)
  turned(shaft, ink, [
    [0, 23],
    [6.6, 23],
    [7, 24],
    [6.9, 28],
    [6.3, 29],
    [6, 62],
    [5.1, 68],
    [4, 69],
    [0, 69],
  ])
  ring(shaft, vinyl, 0, 26, 0, 6.8, 0.3)
  box(shaft, ink, 3, 62, 5.5, 4, 10, 3, 1)
  box(shaft, ink, 3, 47, 7.5, 4, 39, 2, 0.95).rotation.x = -0.022
  return pen
}
