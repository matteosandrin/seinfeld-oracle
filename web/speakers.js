import * as T from 'three'
import { black, box, finish, grain, mesh, paint, panel, shadow } from './model.js'

function enclosure(veneer) {
  // Cut the lower back around the baseboard. The rear face rests on the wall beads.
  const profile = new T.Shape()
  profile.moveTo(28, 36)
  profile.lineTo(286, 36)
  profile.lineTo(286, 752)
  profile.lineTo(4, 752)
  profile.lineTo(4, 116)
  profile.lineTo(28, 116)
  profile.closePath()
  const shell = new T.ExtrudeGeometry(profile, {
    depth: 312,
    bevelThickness: 4,
    bevelSize: 4,
    bevelSegments: 4,
  })
  shell.translate(0, 0, -156).rotateY(-Math.PI / 2)
  const { position, uv, normal } = shell.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    if (Math.abs(normal.getY(i)) > 0.7) uv.setXY(i, x / 740 + 0.5, z / 980 + 0.01)
    else uv.setXY(i, y / 850, (Math.abs(normal.getX(i)) > 0.7 ? z - 150 : x) / 1040 + 0.5)
  }
  const walnut = finish(0x805f55, 30, 0x463329, { map: veneer })
  const cabinet = new T.Group()
  cabinet.scale.setScalar(0.001)
  mesh(cabinet, shell, walnut, 0, 0, 0)
  box(cabinet, black, 0, 16, 151, 288, 32, 242, 4)
  shadow(cabinet, 0, 0.5, 161, 332, 295, 0.73)
  return cabinet
}

function grille(cabinet) {
  const weave = paint(128, 128, (c, w, h) => {
    c.fillStyle = '#272832'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < w; i += 4) {
      c.fillStyle = '#101018'
      c.fillRect(i, 0, 1, h)
      c.fillRect(0, i, w, 1)
      c.fillStyle = '#3c3c47'
      c.fillRect(i + 1, 0, 1, h)
    }
    grain(c, w, h, 10)
  })
  weave.wrapS = weave.wrapT = T.RepeatWrapping
  weave.repeat.set(6, 14)
  const cloth = finish(0xffffff, 8, 0x0b0b0e, { map: weave })
  box(cabinet, black, 0, 394, 293, 298, 700, 9, 4)
  box(cabinet, cloth, 0, 394, 304, 292, 694, 13, 6)
  const plate = paint(320, 80, (c, w, h) => {
    c.fillStyle = '#c3a374'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#231e1c'
    for (let i = 0; i < 7; i++) {
      const r = [9, 16, 23, 13, 26, 18, 10][i]
      c.fillRect(16 + i * 9, 40 - r, 6, 2 * r)
    }
    c.font = 'bold 40px sans-serif'
    c.fillText('MODEL 75', 98, 55, 205)
    grain(c, w, h, 22)
  })
  box(cabinet, black, 95, 78, 311, 70, 20, 4, 2)
  panel(cabinet, plate, 95, 78, 313.1, 66, 16.5)
}

export function speakers(right, left, veneer) {
  const cabinet = enclosure(veneer)
  grille(cabinet)
  right.add(cabinet)
  left.add(cabinet.clone())
}
