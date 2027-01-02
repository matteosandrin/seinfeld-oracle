import * as T from 'three'
import { box, grain, mesh, paint, shadow } from './model.js'

// Trace the off-center chevrons of the original print in millimetres.
const width = 165
const height = 250
const radius = 15
const stripes = [
  [-14, 64, -73],
  [58, 120, 7],
  [118, 176, 80],
  [177, 238, 136],
  [230, 294, 189],
  [289, 349, 242],
]

function stripeY(x, i) {
  const [left, tip, right] = stripes[i]
  const fold = 36 + 3 * i
  if (x < fold) return left + ((tip - left) * x) / fold
  const t = (x - fold) / (width - fold)
  return tip + (right - tip) * t - 6 * Math.sin(Math.PI * t)
}

function cotton() {
  const map = paint(width * 4, height * 4, (c, w, h) => {
    c.fillStyle = '#fff1d8'
    c.fillRect(0, 0, w, h)
    c.save()
    c.scale(4, 4)
    c.lineJoin = 'round'
    function stitch(color) {
      c.save()
      c.setLineDash([2.4, 1.4])
      c.strokeStyle = color
      c.lineWidth = 0.55
      c.stroke()
      c.restore()
    }
    for (let i = 0; i < stripes.length; i++) {
      c.beginPath()
      for (let x = -8; x <= width + 8; x++) c.lineTo(x, stripeY(x, i))
      c.strokeStyle = '#382e2b'
      c.lineWidth = 21
      c.stroke()
      stitch('#baa08b88')
    }
    c.shadowColor = '#26130dc0'
    c.shadowBlur = 8
    c.shadowOffsetY = 5
    c.fillStyle = '#ca3825'
    c.fillRect(0, 219, 97, 31)
    c.beginPath()
    c.moveTo(0, 221)
    c.lineTo(95, 221)
    c.lineTo(95, height)
    stitch('#ffb68b')
    c.beginPath()
    c.roundRect(0, 0, width, height, radius)
    c.lineWidth = 13
    c.strokeStyle = '#372e29'
    c.stroke()
    c.shadowBlur = 12
    c.shadowOffsetY = 8
    c.fillRect(0, 173, width, 14)
    c.shadowColor = 'transparent'
    c.beginPath()
    c.roundRect(4, 4, width - 8, height - 8, radius - 4)
    stitch('#d6bfa5')
    c.beginPath()
    for (const y of [175, 185]) {
      c.moveTo(0, y)
      c.lineTo(width, y)
    }
    stitch('#ffb68b')
    c.restore()
    c.fillStyle = '#26160922'
    for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1)
    for (let x = 0; x < w; x += 4) c.fillRect(x, 0, 1, h)
    grain(c, w, h, 35)
  })
  return new T.MeshStandardMaterial({ map, roughness: 0.96, vertexColors: true })
}

export function potholder(anchor) {
  anchor.scale.setScalar(0.001)
  const fabric = cotton()
  const pad = new T.BoxGeometry(width, height, 2, 48, 72, 4)
  const { position, uv } = pad.attributes
  const color = new T.BufferAttribute(new Uint8Array(position.count * 3), 3, true)
  pad.setAttribute('color', color)
  for (let i = 0; i < position.count; i++) {
    const y = height / 2 - position.getY(i)
    const side = position.getZ(i)
    const end = Math.max(0, radius - Math.min(y, height - y))
    const half = width / 2 - radius + Math.sqrt(radius ** 2 - end ** 2)
    const x = width / 2 + position.getX(i) * half / (width / 2)
    const edge = Math.min(half - Math.abs(x - width / 2), y, height - y)
    // Pinch the batting at each seam and let the lower edge curl away from the fridge.
    let seam = 100
    for (let j = 0; j < stripes.length; j++) seam = Math.min(seam, Math.abs(stripeY(x, j) - y))
    const pinch = Math.exp(-seam / 5)
    const binding = Math.exp(-Math.abs(edge - 6) / 3)
    const loft = 5 + (1 - Math.exp(-edge / 12)) * (10 - 5 * pinch) - 2 * binding
    const bend = 4 * Math.sin(x / 19 + y / 60) + 5 * (y / height) ** 3
    const band = Math.abs(y - 180) < 7 ? 2 : 0
    const roll = 2 * (1 - side * side)
    const sag = 0.0007 * (x - 72) ** 2 + 1.5 * Math.sin(x / 13 + y / 23)
    position.setXYZ(
      i,
      (x - width / 2) * (1 + roll / half) + 1.2 * Math.sin(y / 17),
      (height / 2 - y) * (1 + (2 * roll) / height) - sag,
      bend + side * (loft + band),
    )
    const shade = 1 - 0.28 * pinch - 0.35 * binding - 0.26 * (1 - Math.abs(side))
    color.setXYZ(i, shade, shade, shade)
    uv.setXY(i, x / width, 1 - y / height)
  }
  pad.computeVertexNormals()
  mesh(anchor, pad, fabric, 0, 0, 0)
  box(anchor, 0x382e2b, -11, 124, 0, 14, 15, 8, 3)
  shadow(anchor, -6, -7, -26, width, height, 0.53).rotation.x = 0
}
