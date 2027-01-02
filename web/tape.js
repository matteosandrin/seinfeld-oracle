import * as T from 'three'
import { group, finish, black, vinyl, box, cylinder, paint, grain, panel, topPanel, shadow } from './model.js'
import { tableY } from './apartment.js'

// The TV stand is the origin. All tapes have the same size on the table and in the deck.
export const tapeScale = 0.91
export const spineDepth = 0.0586
export const step = 0.027 * tapeScale
export const home = new T.Vector3(0, tableY + step / 2, 1.18)
export const stack = new T.Vector3(-0.02, tableY + step / 2, 0.966)

const plastic = finish(0x1e1d23, 42, 0x484250)
const stipple = paint(1024, 512, (c, w, h) => {
  c.fillStyle = '#1d1b21'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#393338'
  for (let x = 0; x < w; x += 6) for (let y = 0; y < h; y += 6) c.fillRect(x, y, 3, 2)
  grain(c, w, h, 11)
})
const shell = finish(0xffffff, 28, 0x423a42, { map: stipple, bumpMap: stipple, bumpScale: 0.00016 })

// TDK HS cassette. Draw the tape pack and the clear flange beneath each window.
function reelMap(side) {
  return paint(384, 576, (c, w, h) => {
    c.fillStyle = '#100e14'
    c.fillRect(0, 0, w, h)
    c.save()
    c.beginPath()
    c.roundRect(8, 9, w - 16, h - 18, 30)
    c.clip()
    c.translate(w / 2 - 98 * side, h / 2)
    const disc = (r, color) => {
      c.fillStyle = color
      c.beginPath()
      c.arc(0, 0, r, 0, 2 * Math.PI)
      c.fill()
    }
    disc(365, '#504952')
    disc(359, '#161721')
    disc(351, '#302c34')
    const radius = side < 0 ? 330 : 201
    for (let r = radius; r > 128; r -= 2) disc(r, r % 4 < 2 ? '#1c171a' : '#362521')
    const shine = c.createConicGradient(side * 0.34, 0, 0)
    for (let i = 0; i <= 8; i++) shine.addColorStop(i / 8, i % 2 ? '#cd966a73' : '#0e0b17a0')
    disc(radius, shine)
    disc(143, '#100e13')
    disc(138, '#cec3ae')
    disc(131, '#7e7065')
    disc(127, '#e9ddc5')
    c.rotate(side * 0.44)
    for (let i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3)
      c.fillStyle = '#605550'
      c.fillRect(-6, 77, 12, 46)
      c.fillStyle = '#fffae4'
      c.fillRect(4, 77, 6, 45)
      c.save()
      c.translate(53, 88)
      disc(11, '#fff5db')
      disc(9, '#6d655d')
      disc(6, '#292128')
      c.restore()
    }
    disc(79, '#a79886')
    disc(71, '#fff3d8')
    disc(66, '#6c625a')
    disc(59, '#29262c')
    for (let i = 0; i < 9; i++) {
      c.rotate((Math.PI * 2) / 9)
      c.fillStyle = '#bbae98'
      c.fillRect(-6, 46, 12, 16)
    }
    disc(41, '#100f16')
    disc(29, '#746b67')
    disc(25, '#433b3c')
    c.restore()
    const reflection = c.createLinearGradient(0, 0, w, h)
    for (const [t, a] of [
      [0, 0.22],
      [0.31, 0.06],
      [0.32, 0.16],
      [0.5, 0.08],
      [0.51, 0.02],
      [1, 0.15],
    ])
      reflection.addColorStop(t, 'rgba(180,208,242,' + a + ')')
    c.fillStyle = reflection
    c.fillRect(0, 0, w, h)
    c.strokeStyle = '#090914aa'
    c.lineWidth = 9
    c.beginPath()
    c.roundRect(7, 7, w - 14, h - 14, 31)
    c.stroke()
    c.strokeStyle = '#e1ebfd80'
    c.lineWidth = 2
    c.stroke()
    for (let i = 0; i <= 20; i++) {
      c.fillStyle = '#edf3f994'
      c.fillRect(side < 0 ? 27 : w - 27, h / 2 + (i - 10) * 23, (i % 5 ? 11 : 26) * side, 3)
    }
    grain(c, w, h, 8)
  })
}

const windows = [reelMap(-1), reelMap(1)]
const flap = paint(1600, 128, (c, w, h) => {
  c.fillStyle = '#212127'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 2; i++) {
    c.translate(0, i ? -3 : 2)
    c.fillStyle = c.strokeStyle = i ? '#08080e' : '#595658'
    c.lineWidth = 4
    c.font = 'italic bold 58px sans-serif'
    c.fillText('VHS', 63, 84)
    c.strokeRect(53, 31, 141, 65)
    c.font = 'bold 28px sans-serif'
    c.fillText('Insert this side into recorder', 566, 65)
    c.font = '23px sans-serif'
    c.fillText('Do not touch the tape inside', 582, 94)
    c.beginPath()
    c.moveTo(471, 70)
    c.lineTo(512, 28)
    c.lineTo(553, 70)
    c.closePath()
    c.fill()
    c.font = 'bold 51px sans-serif'
    c.fillText('TDK', 1407, 82)
  }
  grain(c, w, h, 13)
})
const grip = paint(64, 512, (c, w, h) => {
  c.fillStyle = '#19191f'
  c.fillRect(0, 0, w, h)
  for (let y = 3; y < h; y += 12) {
    c.fillStyle = '#49454c'
    c.fillRect(0, y, w, 3)
    c.fillStyle = '#090910'
    c.fillRect(0, y + 5, w, 4)
  }
})

const inks = ['#ec733e', '#53a4a4', '#e0ac3b', '#b93e44', '#78589e']
function stripes(ctx, x, y, width, height) {
  for (const [i, color] of ['#f7c44b', '#ee753a', '#d03743', '#2284a1'].entries()) {
    ctx.fillStyle = color
    ctx.fillRect(x, y + (i * height) / 4, width, height / 4 + 0.3)
  }
}

function writeSpine(c, text, number) {
  const ink = inks[number % inks.length]
  c.fillStyle = text ? ink : '#1f2025'
  c.fillRect(0, 0, 640, 66)
  c.textBaseline = 'middle'
  c.textAlign = 'left'
  if (!text) {
    stripes(c, 0, 18, 106, 31)
    c.fillStyle = '#fff2da'
    c.font = '39px Broadcast'
    c.fillText('TDK', 120, 35)
    c.font = 'italic 39px Broadcast'
    c.fillText('HS', 222, 35)
    c.font = '27px OSD'
    c.fillText('HIGH STANDARD', 313, 35)
    c.fillStyle = '#dfb45f'
    c.font = '31px Broadcast'
    c.fillText('T-120', 507, 35)
  } else {
    c.fillStyle = '#fbefd6'
    c.fillRect(83, 4, 489, 58)
    c.textAlign = 'center'
    c.font = '34px Broadcast'
    c.fillStyle = '#171824'
    c.fillText(String(number).padStart(2, '0'), 41, 36, 65)
    c.font = '53px Marker'
    c.fillText(text.length > 26 ? text.slice(0, 25) + '...' : text, 329, 39, 465)
    c.font = 'italic 22px Broadcast'
    c.fillText('VHS', 605, 34)
  }
  grain(c, 640, 66, 18)
}

function writeLabel(c, text, caret) {
  const w = c.canvas.width,
    h = c.canvas.height
  const stripeHeight = 28
  c.fillStyle = '#ffefd0'
  c.fillRect(0, 0, w, h)
  c.strokeStyle = '#b49e8144'
  for (let y = 98; y < h; y += 100) {
    c.beginPath()
    c.moveTo(0, y)
    c.lineTo(w, y)
    c.stroke()
  }
  stripes(c, 0, 0, w, stripeHeight)
  grain(c, w, h, 15)
  let lines = [],
    size = 122
  const letters = Array.from(text)
  do {
    c.font = size + 'px Marker, sans-serif'
    lines = ['']
    for (const letter of letters) {
      if (c.measureText(lines.at(-1) + letter).width > w - 72) {
        const prev = lines.at(-1)
        const cut = prev.lastIndexOf(' ') + 1 || prev.length
        lines[lines.length - 1] = prev.slice(0, cut)
        lines.push(prev.slice(cut))
      }
      lines[lines.length - 1] += letter
    }
    if (lines.length * size < h - stripeHeight - 28) break
    size -= 4
  } while (size >= 28)
  c.fillStyle = '#18151b'
  c.textBaseline = 'middle'
  let pos = 0
  lines.forEach((line, i) => {
    const x = text ? (w - c.measureText(line).width) / 2 : 37
    const y = (h + stripeHeight) / 2 + (i - (lines.length - 1) / 2) * size
    c.fillText(line, x, y + size * 0.085)
    if (caret !== null && caret >= pos && (caret < pos + line.length || i === lines.length - 1))
      c.fillRect(x + c.measureText(line.slice(0, caret - pos)).width + 4, y - size * 0.43, 5, size * 0.86)
    pos += line.length
  })
}

export function cassette(scene) {
  const obj = group(scene)
  box(obj, vinyl, 0, -0.0067, 0, 0.21, 0.0126, 0.116, 0.0015)
  box(obj, plastic, 0, 0.004, 0, 0.21, 0.008, 0.116, 0.001)
  box(obj, black, 0, 0.009, 0, 0.207, 0.002, 0.114)
  for (const s of [-1, 1]) {
    const pane = topPanel(obj, windows[s < 0 ? 0 : 1], s * 0.068, 0.0117, 0, 0.049, 0.068)
    pane.material.shininess = 88
    pane.material.specular.setHex(0x897e84)
    box(obj, shell, s * 0.098, 0.011, 0, 0.012, 0.004, 0.069, 0.0007)
    const ribs = topPanel(obj, grip, s * 0.098, 0.0131, 0, 0.009, 0.061)
    ribs.material.bumpMap = grip
    ribs.material.bumpScale = 0.0003
    box(obj, plastic, s * 0.094, 0.003, -0.055, 0.019, 0.015, 0.006, 0.001)
    box(obj, black, s * 0.099, 0, 0.058, 0.009, 0.009, 0.0006)
    box(obj, plastic, s * 0.099, 0.001, 0.0584, 0.007, 0.005, 0.0005)
    cylinder(obj, black, s * 0.0555, -0.0131, 0, 0.016, 0.0005)
    cylinder(obj, 0xbab2aa, s * 0.0555, -0.0133, 0, 0.013, 0.0005)
    cylinder(obj, black, s * 0.0555, -0.0135, 0, 0.009, 0.0005)
  }
  box(obj, shell, 0, 0.011, 0.045, 0.208, 0.004, 0.023, 0.0009)
  box(obj, shell, 0, 0.011, -0.037, 0.208, 0.004, 0.007, 0.0006)
  box(obj, plastic, 0, 0.0105, -0.0495, 0.207, 0.005, 0.0165, 0.0009)
  const lid = topPanel(obj, flap, 0, 0.0131, -0.0495, 0.203, 0.015)
  lid.material.bumpMap = flap
  lid.material.bumpScale = 0.00025
  box(obj, shell, 0, 0.011, 0, 0.088, 0.004, 0.069, 0.001)
  box(obj, black, 0, 0.0126, 0, 0.083, 0.001, 0.06, 0.0005)
  const paper = paint(720, 490, () => {})
  const label = topPanel(obj, paper, 0, 0.0134, 0, 0.081, 0.058)
  label.material.specular.setHex(0x060606)
  const spine = panel(
    obj,
    paint(640, 66, () => {}),
    0,
    0,
    spineDepth,
    0.189,
    0.021,
  )
  spine.material.emissiveMap = spine.material.map
  spine.material.emissive.setHex(0x696058)
  // Only the contact patch moves. Keep tapes out of the cached room shadows.
  obj.traverse((part) => {
    part.castShadow = false
  })
  const contact = shadow(scene, 0, tableY, 0, 0.22, 0.128)
  box(obj, black, 0, -0.002, 0.0581, 0.185, 0.019, 0.0005, 0.00025)
  let previous
  function mark(text, caret = null, number = 0) {
    const key = text + '|' + caret + '|' + number
    if (previous === key) return
    previous = key
    writeLabel(paper.image.getContext('2d'), text, caret)
    paper.needsUpdate = true
    writeSpine(spine.material.map.image.getContext('2d'), text, number)
    spine.material.map.needsUpdate = true
  }
  function ground() {
    const { y, z } = obj.position
    contact.visible = obj.visible && z > 0.733 && z < 1.397 && y >= tableY && y < tableY + 0.115
    contact.position.x = obj.position.x
    contact.position.z = obj.position.z
    contact.rotation.z = obj.rotation.y
    contact.scale.setScalar(obj.scale.x)
    contact.material.opacity = Math.max(0.04, 0.92 - (obj.position.y - tableY) * 7)
  }
  return { obj, mark, ground }
}
