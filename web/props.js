import * as T from 'three'
import {
  group,
  box,
  ball,
  cylinder,
  wire,
  turned,
  ring,
  mesh,
  finish,
  black,
  paint,
  grain,
  shadow,
} from './model.js'

// Victor-style diner china. Keep the print on the curved glaze.
export function coffee(stack) {
  const mug = group(stack, -0.027, 0, -0.024)
  mug.rotation.y = Math.PI + 0.27
  mug.scale.setScalar(0.001)
  shadow(mug, 0, 0.3, 0, 71, 68, 0.93)
  const porcelain = finish(0xfff1dc, 82, 0xc2bac2)
  const decal = paint(1024, 384, (c, w, h) => {
    c.fillStyle = '#fff1dc'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#153d61'
    for (const [y, d] of [
      [45, 6],
      [58, 13],
      [303, 13],
      [323, 6],
    ])
      c.fillRect(0, y, w, d)
    c.fillStyle = '#ae6e33'
    for (const y of [77, 294]) c.fillRect(0, y, w, 4)
    c.translate(w / 2, 187)
    c.fillStyle = '#153d61'
    c.beginPath()
    c.ellipse(0, 0, 176, 93, 0, 0, 2 * Math.PI)
    c.fill()
    c.strokeStyle = '#d19650'
    c.lineWidth = 4
    c.stroke()
    c.fillStyle = '#fff0cd'
    c.textAlign = 'center'
    c.font = 'bold 62px Georgia, serif'
    c.fillText("MONK'S", 0, 3, 274)
    c.font = 'bold 33px serif'
    c.fillText('C A F É', 0, 51)
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) c.fillRect(s * 188, -18 + 13 * i, s * (67 - i * 14), 7)
    grain(c, w, h, 9)
  })
  const profile = [
    [0, 2],
    [21, 2],
    [22, 0],
    [24, 0],
    [26, 1],
    [28, 4],
    [29, 8],
    [29.5, 13],
    [29, 19],
    [27.5, 30],
    [27, 39],
    [27.6, 48],
    [29, 57],
    [31, 64],
    [31.4, 67],
    [31, 69],
    [30, 70],
    [28, 70.4],
    [26, 70],
    [25, 69],
    [24.5, 67],
    [23, 57],
    [21, 40],
    [22, 15],
    [20, 10],
    [0, 10],
  ]
  const cup = turned(mug, finish(0xffffff, 88, 0xbcb4be, { map: decal }), profile)
  cup.rotation.y = Math.PI
  const uv = cup.geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    const row = i % profile.length
    uv.setY(i, row < 19 ? profile[row][1] / 70.4 : 1)
  }
  wire(
    mug,
    porcelain,
    [
      [-26, 54, 0],
      [-39, 57, 0],
      [-47, 53, 0],
      [-49, 43, 0],
      [-47, 30, 0],
      [-39, 20, 0],
      [-26, 17, 0],
    ],
    5.3,
  )
  for (const y of [17, 54]) ball(mug, porcelain, -28, y, 0, 6).scale.y = 7
  const brew = paint(256, 256, (c, w, h) => {
    const surface = c.createRadialGradient(128, 128, 80, 128, 128, 128)
    surface.addColorStop(0, '#2b1108')
    surface.addColorStop(0.86, '#56230d')
    surface.addColorStop(1, '#b05f23')
    c.fillStyle = surface
    c.fillRect(0, 0, w, h)
    c.translate(128, 128)
    for (let i = 0; i < 75; i++) {
      const a = i * 2.4,
        r = 112 + 8 * Math.cos(i * 3.2)
      c.strokeStyle = '#d09556'
      c.beginPath()
      c.arc(r * Math.cos(a), r * Math.sin(a), 1 + (i % 4), 0, Math.PI * 2)
      c.stroke()
    }
    c.fillStyle = '#ffd59866'
    c.beginPath()
    c.ellipse(-64, -68, 36, 9, -0.7, 0, 2 * Math.PI)
    c.fill()
  })
  const surface = mesh(
    mug,
    new T.CircleGeometry(24.4, 64),
    finish(0xffffff, 95, 0x493325, { map: brew }),
    0,
    62,
    0,
  )
  surface.rotation.x = -Math.PI / 2
  ring(mug, 0x683112, 0, 62, 0, 23.8, 0.62)
}

export function plant(scene) {
  const pot = group(scene, -0.615, 0.54, 0.058)
  const clay = paint(512, 256, (c, w, h) => {
    const glaze = c.createLinearGradient(0, 0, 0, h)
    glaze.addColorStop(0, '#763a21')
    glaze.addColorStop(0.34, '#d57e51')
    glaze.addColorStop(0.53, '#854325')
    glaze.addColorStop(0.64, '#bc643e')
    glaze.addColorStop(1, '#874023')
    c.fillStyle = glaze
    c.fillRect(0, 0, w, h)
    grain(c, w, h, 44)
  })
  const ceramic = finish(0xffffff, 10, 0x39211b, { map: clay, bumpMap: clay, bumpScale: 0.0008 })
  turned(pot, ceramic, [
    [0, 0],
    [0.074, 0],
    [0.076, 0.003],
    [0.095, 0.106],
    [0.101, 0.107],
    [0.104, 0.11],
    [0.106, 0.141],
    [0.104, 0.145],
    [0.095, 0.145],
    [0.093, 0.141],
    [0.092, 0.116],
  ])
  ring(pot, ceramic, 0, 0.143, 0, 0.1, 0.004)
  turned(pot, ceramic, [
    [0, 0],
    [0.1, 0],
    [0.109, 0.003],
    [0.114, 0.024],
    [0.109, 0.026],
    [0.101, 0.008],
    [0, 0.008],
  ])
  const soil = paint(128, 128, (c, w, h) => {
    c.fillStyle = '#25150c'
    c.fillRect(0, 0, w, h)
    grain(c, w, h, 57)
  })
  cylinder(pot, finish(0xffffff, 4, 0x0b0603, { map: soil }), 0, 0.129, 0, 0.093, 0.006)
  cylinder(pot, 0x4c3530, 0, -0.012, 0, 0.122, 0.024)
  cylinder(pot, black, 0, -0.272, 0, 0.026, 0.5)
  cylinder(pot, black, 0, -0.521, 0, 0.115, 0.036)
  const leafMap = paint(128, 256, (c, w, h) => {
    c.fillStyle = '#75913f'
    c.fillRect(0, 0, w, h)
    for (const s of [-1, 1]) {
      c.fillStyle = s > 0 ? '#3e662b' : '#5e712d'
      c.fillRect(64, 0, s * 64, h)
      for (let y = 10; y < h + 40; y += 16) {
        c.strokeStyle = '#dcc7786a'
        c.lineWidth = 2
        c.beginPath()
        c.moveTo(64, y)
        c.quadraticCurveTo(64 + s * 36, y - 14, 64 + s * 65, y - 58)
        c.stroke()
      }
    }
    c.fillStyle = '#b5b960'
    c.fillRect(63, 0, 2, h)
    for (let i = 0; i < 190; i++) {
      c.fillStyle = '#d5d37962'
      c.beginPath()
      c.ellipse(
        35 + 15 * Math.sin(i) + 6 * Math.cos(i * 2.3),
        (i * 77) % h,
        1 + (i % 5),
        7,
        -0.8,
        0,
        2 * Math.PI,
      )
      c.fill()
    }
    grain(c, w, h, 30)
  })
  const leaf = finish(0xffffff, 36, 0x89966a, { side: T.DoubleSide, map: leafMap })
  for (let i = 0; i < 21; i++) {
    const angle = i * 2.399,
      length = 0.105 + 0.08 * Math.sin(i * 1.6) ** 2
    const x = 0.108 * Math.cos(angle),
      z = 0.096 * Math.sin(angle),
      y = 0.191 + i * 0.013
    const stem = group(pot, x, y, z)
    wire(
      pot,
      0x5e7139,
      [
        [0, 0.115, 0],
        [x * 0.45, y - 0.029, z * 0.5],
        [x, y, z],
      ],
      0.0023,
    )
    stem.rotation.y = -angle
    stem.rotation.z = 0.65 * Math.sin(i * 1.1)
    stem.rotation.x = 0.86 * Math.cos(i * 4)
    const geo = new T.PlaneGeometry(1, 1, 6, 16)
    const p = geo.attributes.position
    for (let j = 0; j < p.count; j++) {
      const t = p.getY(j) + 0.5,
        u = p.getX(j)
      const width = Math.sin(Math.PI * t) ** 0.69 * (1.44 - t)
      p.setXYZ(
        j,
        t * length,
        (0.25 * Math.sin(t * Math.PI) - 0.31 * t * t - 0.2 * Math.abs(u) * width) * length,
        u * width * length * 0.71,
      )
    }
    geo.computeVertexNormals()
    mesh(stem, geo, leaf, 0, 0, 0)
  }
}

export function magazine(scene, height, skyline) {
  const mag = group(scene, -0.232, height, -0.465)
  mag.rotation.y = -0.17
  shadow(mag, 0, 0, 0, 0.086, 0.11, 0.9)
  for (let i = 0; i < 5; i++) {
    const page = box(
      mag,
      [0x80311c, 0xc4b296, 0x8b8375, 0xead9c0, 0xb6a484][i],
      i * -0.0002,
      i * 0.00057 + 0.0003,
      0,
      0.077,
      0.00057,
      0.101,
    )
    page.rotation.y = i * 0.002
  }
  const cover = paint(576, 768, (c, w, h) => {
    c.drawImage(skyline.image, 0, 0, w, h)
    c.fillStyle = '#ffebbd'
    c.beginPath()
    c.arc(424, 299, 73, 0, 2 * Math.PI)
    c.fill()
    c.fillStyle = '#f8ecd1'
    c.fillRect(0, 0, w, 159)
    c.fillStyle = '#b32415'
    c.font = 'italic bold 142px Georgia,serif'
    c.fillText('New York', 10, 125, 551)
    c.fillStyle = '#301f21'
    c.font = 'bold 17px sans-serif'
    c.fillText('SEPTEMBER 21, 1992', 22, 150)
    c.fillText('$2.50', 510, 150)
    c.fillStyle = '#fff0d3'
    c.font = 'bold 35px serif'
    c.fillText('THE', 33, 536)
    c.font = 'bold 85px serif'
    c.fillText('COMEDY', 28, 613, 482)
    c.fillText('ISSUE', 28, 687)
    c.fillStyle = '#efb63a'
    c.fillRect(32, 711, 300, 5)
    c.fillStyle = '#fff9eb'
    c.fillRect(426, 647, 129, 97)
    c.fillStyle = '#1a1517'
    for (let x = 435; x < 544; x += 4) c.fillRect(x, 657, 1 + (x % 3), 69)
    c.font = '12px monospace'
    c.fillText('0 70989 36780 1', 435, 738)
    const spine = c.createLinearGradient(0, 0, 36, 0)
    spine.addColorStop(0, '#201316aa')
    spine.addColorStop(0.32, '#ffffff77')
    spine.addColorStop(0.65, '#140c1780')
    spine.addColorStop(1, '#140c1700')
    c.fillStyle = spine
    c.fillRect(0, 0, 36, h)
    grain(c, w, h, 22)
  })
  const paper = new T.PlaneGeometry(0.077, 0.101, 32, 12)
  const pos = paper.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + 0.0385
    const curl = Math.max(0, x - pos.getY(i) - 0.103)
    pos.setZ(i, 0.0014 * Math.exp(-x * 340) + 5 * curl ** 2)
  }
  paper.computeVertexNormals()
  const gloss = finish(0xffffff, 50, 0x503731, { map: cover, side: T.DoubleSide })
  mesh(mag, paper, gloss, -0.0008, 0.003, 0).rotation.x = -Math.PI / 2
}
