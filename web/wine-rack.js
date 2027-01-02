import * as T from 'three'
import { ball, box, cylinder, finish, grain, group, mesh, paint, shadow, turned, wire } from './model.js'

const wines = [
  ['VAL D’OR', 'CHARDONNAY', '1991', '#f6e7b9', '#453e2d', 0x343a16, 0xc8a053],
  ['LE COTEAU', 'SAINT-ÉMILION', '1986', '#f3dfbd', '#722a28', 0x231919, 0x963c22],
  ['ROCCA', 'CHIANTI CLASSICO', '1989', '#282423', '#e8cc91', 0x1c261a, 0x8e1524],
]

function label([estate, grape, year, paper, ink]) {
  return paint(448, 400, (c, w, h) => {
    c.fillStyle = paper
    c.fillRect(0, 0, w, h)
    c.strokeStyle = ink
    c.lineWidth = 4
    c.strokeRect(15, 15, w - 30, h - 30)
    c.lineWidth = 1.5
    c.strokeRect(22, 22, w - 44, h - 44)
    c.textAlign = 'center'
    c.fillStyle = ink
    c.font = 'bold 54px serif'
    c.fillText(estate, 224, 90, 365)
    c.font = 'italic 29px serif'
    c.fillText(year, 224, 130)
    // Draw a hillside vineyard in the style of a copper engraving.
    c.save()
    c.beginPath()
    c.ellipse(224, 211, 132, 66, 0, 0, Math.PI * 2)
    c.stroke()
    c.clip()
    c.stroke(new Path2D('M80 218Q135 184 225 215T370 189 M80 235Q155 176 370 230'))
    c.fill(new Path2D('M168 191L183 179H232L242 191Z M217 173L229 158L241 173Z'))
    c.strokeRect(172, 191, 63, 17)
    c.strokeRect(219, 173, 20, 35)
    for (let i = 0; i < 7; i++) c.fillRect(175 + i * 9, 195, 4, 8)
    for (let i = -24; i <= 24; i++) {
      c.beginPath()
      c.moveTo(239 + i * 2, 221)
      c.lineTo(200 + i * 13, 283)
      c.stroke()
    }
    for (const x of [110, 124, 136, 151, 264, 277, 315, 328]) {
      c.beginPath()
      c.ellipse(x, 194, 4, 16 + 7 * Math.sin(x), 0, 0, Math.PI * 2)
      c.fill()
    }
    c.restore()
    c.font = 'bold 33px serif'
    c.fillText(grape, 224, 324, 354)
    c.font = '17px serif'
    c.fillText('R É S E R V E     •     750 ml', 224, 357)
    grain(c, w, h, 28)
  })
}

function reflections() {
  // Use soft window and ceiling reflections on the dark glass.
  const faces = Array.from(
    { length: 6 },
    (_, i) =>
      paint(128, 128, (c, w, h) => {
        c.fillStyle = '#090707'
        c.fillRect(0, 0, w, h)
        if (i === 3) return
        c.filter = 'blur(3px)'
        c.fillStyle = i === 2 ? '#e1c6a6' : '#a9b8c1'
        c.fillRect(28, 23, 10, 83)
        c.fillRect(43, 23, 24, 83)
        c.fillStyle = '#705945'
        c.fillRect(71, 23, 27, 83)
      }).image,
  )
  const env = new T.CubeTexture(faces)
  env.colorSpace = T.SRGBColorSpace
  env.needsUpdate = true
  return env
}

function bottle(rack, envMap, gold, x, y, z, i) {
  const body = group(rack, x, y, z)
  body.rotation.x = Math.PI / 2
  const glass = finish(wines[i][5], 110, 0x706559, { envMap, combine: T.AddOperation, reflectivity: 0.13 })
  turned(body, glass, [
    [0, 14],
    [15, 10],
    [27, 1],
    [33, 0],
    [36, 1],
    [38, 4],
    [39, 9],
    [39, 169],
    [38.6, 176],
    [37, 183],
    [34, 190],
    [29, 197],
    [20, 206],
    [16, 212],
    [14, 218],
    [13, 226],
    [12, 277],
    [0, 277],
  ])
  const wrap = finish(0xffffff, 12, 0x221e18, { map: label(wines[i]) })
  mesh(body, new T.CylinderGeometry(39.35, 39.35, 90, 48, 1, true, 1.04, 2.9), wrap, 0, 95, 0)
  const foil = finish(wines[i][6], 38, 0xb69970)
  turned(body, foil, [
    [12, 249],
    [13.5, 249],
    [13.5, 251],
    [13, 285],
    [14, 290],
    [15.5, 291],
    [15.5, 299],
    [14, 301],
    [0, 301],
  ])
  for (const h of [255, 259, 292]) cylinder(body, gold, 0, h, 0, h === 292 ? 15.7 : 13.7, 1.4)
  cylinder(body, gold, 0, 301, 0, 10, 1)
  cylinder(body, foil, 0, 302, 0, 8, 1)
}

export function wineRack(rack, veneer) {
  // Dimensions are in millimetres from the counter top.
  rack.scale.setScalar(0.001)
  const iron = finish(0x252126, 36, 0x817874)
  const gold = finish(0xd7b26a, 42, 0xe6c483)
  const brass = finish(0xb1874f, 44, 0xeac58a)
  const walnut = finish(0x935d46, 28, 0x60453d, { map: veneer })
  shadow(rack, 0, 0.5, -15, 347, 237, 0.78)
  box(rack, walnut, 0, 19, -15, 336, 24, 222, 6)
  box(rack, walnut, 0, 30, -15, 325, 8, 211, 3)
  for (const x of [-144, 144]) for (const z of [-103, 73]) cylinder(rack, iron, x, 5, z, 12, 10)
  const env = reflections()
  const slots = [
    [-69, 118],
    [0, 237.5],
    [69, 118],
  ]
  const hoop = new T.TorusGeometry(64, 5.5, 12, 72)
  for (const x of [-133, 133]) cylinder(rack, iron, x, 118, -37.5, 5, 143).rotation.x = Math.PI / 2
  for (const z of [-109, 34]) {
    for (const [x, y] of slots) mesh(rack, hoop, iron, x, y, z)
    for (const side of [-1, 1]) {
      const x = side * 69
      shadow(rack, x, 34.1, z, 29, 29, 0.63)
      cylinder(rack, brass, x, 37, z, 13, 6)
      cylinder(rack, iron, x, 48, z, 7, 21)
      cylinder(rack, brass, x, 51, z, 9, 4)
      ball(rack, brass, side * 133, 118, z, 7)
      ball(rack, brass, side * 34.5, 177.75, z, 7)
    }
    ball(rack, brass, 0, 118, z, 7)
  }
  wire(
    rack,
    iron,
    [
      [0, 300, -109],
      [0, 329, -109],
      [0, 338, -98],
      [0, 338, 23],
      [0, 329, 34],
      [0, 300, 34],
    ],
    5,
    44,
  )
  cylinder(rack, walnut, 0, 338, -37.5, 12, 105).rotation.x = Math.PI / 2
  for (const z of [-91, 16]) cylinder(rack, brass, 0, 338, z, 12.5, 5).rotation.x = Math.PI / 2
  for (const [i, [x, y]] of slots.entries()) bottle(rack, env, gold, x, y - 19.5, -134 + i * 3, i)
}
