import * as T from 'three'
import {
  group,
  finish,
  black,
  vinyl,
  box,
  cylinder,
  mesh,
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

// Western Electric 2500 desk set with a G-series handset.
export function telephone(scene, height) {
  const p = prop(scene, -0.264, height, -0.634, 0.19, 0.68)
  const ivory = finish(0xe1c9a7, 52, 0x827467)
  const bakelite = finish(0xc7ae8a, 40, 0x807163)
  shadow(p, 0, 0.4, 0, 175, 196)
  box(p, black, 0, 4, 0, 140, 8, 171, 4)
  box(p, bakelite, 0, 22, 0, 151, 37, 185, 10)
  box(p, ivory, 0, 44, -47, 150, 55, 91, 12)
  const face = group(p, 0, 57, 35)
  face.rotation.x = 0.39
  box(face, ivory, 0, -13, 0, 151, 32, 132, 10)
  box(face, 0x756855, 0, 3, 1, 83, 3, 98, 1.4)
  box(face, 0xcab99c, 0, 4.5, 1, 80, 2, 95, 0.9)
  const keypad = paint(480, 528, (c) => {
    c.fillStyle = '#e5d5bc'
    c.fillRect(0, 0, 480, 528)
    c.textAlign = 'center'
    for (let i = 0; i < 12; i++) {
      const x = 120 + (i % 3) * 120,
        y = 78 + Math.floor(i / 3) * 111
      c.fillStyle = '#261f1b'
      c.fillRect(x - 52, y - 38, 104, 76)
      c.fillStyle = '#433d39'
      c.fillRect(x - 45, y - 32, 90, 61)
      c.fillStyle = '#fff6ea'
      c.font = 'bold 48px sans-serif'
      c.fillText('123456789*0#'[i], x, y + 16)
      c.fillStyle = '#412924'
      c.font = 'bold 23px sans-serif'
      c.fillText(['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PRS', 'TUV', 'WXY', '', 'OPER', ''][i], x, y + 64)
    }
    c.fillStyle = '#493f39'
    c.fillRect(43, 454, 394, 67)
    c.fillStyle = '#fffae5'
    c.fillRect(49, 460, 382, 55)
    c.fillStyle = '#2e2b29'
    c.font = 'bold 39px monospace'
    c.fillText('212   555-0134', 240, 502)
  })
  topPanel(face, keypad, 0, 5.7, 1, 78, 91)
  for (let i = 0; i < 12; i++) {
    const x = ((i % 3) - 1) * 19.5,
      z = -31 + Math.floor(i / 3) * 19.13
    box(face, black, x, 7.4, z, 15.7, 5, 11.8, 1.5)
    const numeral = paint(80, 60, (c) => {
      c.drawImage(keypad.image, 80 + (i % 3) * 120, 48 + Math.floor(i / 3) * 111, 80, 60, 0, 0, 80, 60)
    })
    topPanel(face, numeral, x, 10, z, 13, 9)
  }
  const handset = group(p, 0, 0, -54)
  for (const s of [-1, 1]) {
    for (const z of [-23, 23]) {
      box(handset, ivory, 46 * s, 77, z, 19, 39, 16, 7)
    }
    cylinder(handset, 0x706052, s * 44, 82, 0, 5, 20)
    const end = group(handset, 86 * s, 66, 0)
    end.rotation.z = -s * 0.28
    turned(end, ivory, [
      [0, 0],
      [28, 0],
      [31, 2],
      [31, 11],
      [29, 13],
      [26, 35],
      [24, 40],
      [18, 44],
      [8, 46],
      [0, 46],
    ])
    ring(end, 0x806951, 0, 12, 0, 29.5, 0.75)
    ring(end, bakelite, 0, 4, 0, 31, 0.7)
  }
  const handle = box(handset, ivory, 0, 108, 0, 190, 27, 38, 12)
  handle.geometry = handle.geometry.clone()
  const pos = handle.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getX(i) / 95) ** 2
    pos.setY(i, pos.getY(i) * (0.76 + 0.35 * t) - 7 * t)
    pos.setZ(i, pos.getZ(i) * (0.78 + 0.38 * t))
  }
  handle.geometry.computeVertexNormals()
  const cord = [
    [-111, 83, 0],
    [-126, 83, 0],
    [-133, 74, 0],
  ]
  for (let i = 0; i <= 360; i++) {
    const t = i / 360,
      a = (Math.PI * i) / 5
    cord.push([
      -132 - 14 * Math.sin(t * Math.PI) + 5.5 * Math.cos(a),
      8 + 61 * (1 - t) ** 5 + 5.5 * Math.sin(a),
      5 + 157 * t,
    ])
  }
  cord.push([-129, 7, 170], [-108, 6, 167], [-93, 8, 132], [-84, 18, 103], [-73, 21, 99])
  wire(handset, bakelite, cord, 2.05)
  box(handset, 0x907a64, -77, 21, 99, 13, 11, 14, 2)
  wire(
    p,
    0x86735e,
    [
      [-37, 12, -84],
      [-32, 5, -124],
      [19, -5, -187],
      [34, -130, -205],
    ],
    2.5,
  )
}

// Sony TV remote. The long axis points from the infrared window to the wrist.
export function commander(scene, height) {
  const remote = prop(scene, 0.222, height, -0.487, 1.055, 0.76)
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
  const pen = prop(scene, 0.166, height, -0.417, -0.85, 0.76)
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
