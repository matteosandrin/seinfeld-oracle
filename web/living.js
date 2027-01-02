import * as T from 'three'
import {
  ball,
  box,
  brass,
  cylinder,
  finish,
  grain,
  group,
  mesh,
  paint,
  panel,
  ring,
  shadow,
  turned,
  wire,
} from './model.js'
import { bookcase } from './bookcase.js'

function framedPrint(wall, atlas, index, x, y, w, h, rail) {
  const frame = group(wall, x, y, 0)
  shadow(frame, 0.018, -0.028, 0.002, w * 1.06, h * 1.05, 0.64).rotation.x = 0
  const ebony = finish(0x231e21, 36, 0x655350)
  box(frame, ebony, 0, 0, 0.031, w, h, 0.046, 0.004)
  box(frame, 0x352822, 0, 0, 0.055, w - rail, h - rail, 0.003)
  box(frame, 0xe5d8bd, 0, 0, 0.057, w - rail * 2, h - rail * 2, 0.003)
  for (const sign of [-1, 1]) {
    box(frame, ebony, 0, (sign * (h - rail)) / 2, 0.06, w, rail, 0.016, 0.003)
    box(frame, ebony, (sign * (w - rail)) / 2, 0, 0.06, rail, h - 2 * rail, 0.016, 0.003)
  }
  const art = atlas.clone()
  art.colorSpace = T.SRGBColorSpace
  art.anisotropy = 4
  art.repeat.set(0.494, 0.998)
  art.offset.set(0.5 * index + 0.003, 0.001)
  const width = w * 0.8
  const height = (width * 4) / 3
  box(frame, 0x887863, 0, 0, 0.059, width + 0.006, height + 0.006, 0.002)
  panel(frame, art, 0, 0, 0.061, width, height)
}

export function livingWall(wall, veneer, art) {
  framedPrint(wall, art, 0, 1.22, 1.71, 0.82, 1.09, 0.026)
  framedPrint(wall, art, 1, 1.96, 1.92, 0.32, 0.42, 0.014)
  bookcase(group(wall, 0.358, 0, 0.227), veneer)
}

function linen() {
  const map = paint(512, 512, (c, w, h) => {
    const light = c.createLinearGradient(0, 0, 0, h)
    light.addColorStop(0, '#d69b5a')
    light.addColorStop(0.09, '#ffdc95')
    light.addColorStop(0.42, '#fff2bd')
    light.addColorStop(0.78, '#ffd78b')
    light.addColorStop(1, '#e4ab66')
    c.fillStyle = light
    c.fillRect(0, 0, w, h)
    for (let x = 0; x < w; x += 64) {
      const fold = c.createLinearGradient(x, 0, x + 64, 0)
      fold.addColorStop(0, '#79391b57')
      fold.addColorStop(0.24, '#8533221c')
      fold.addColorStop(0.7, '#fffffc22')
      fold.addColorStop(0.93, '#fff8da44')
      fold.addColorStop(1, '#79391b57')
      c.fillStyle = fold
      c.fillRect(x, 0, 64, h)
    }
    for (let i = 0; i < h; i += 3) {
      c.fillStyle = '#732b1015'
      c.fillRect(i, 0, 1, h)
      c.fillRect(0, i, w, 1)
    }
    grain(c, w, h, 25)
  })
  map.wrapS = T.RepeatWrapping
  map.repeat.x = 12
  return new T.MeshBasicMaterial({ map, side: T.DoubleSide })
}

export function tableLamp(lamp) {
  shadow(lamp, 0, 0.001, 0, 0.175, 0.175)
  const glaze = finish(0x462824, 32, 0x302426)
  turned(lamp, glaze, [
    [0.074, 0.012],
    [0.07, 0.021],
    [0.072, 0.055],
    [0.083, 0.15],
    [0.089, 0.21],
    [0.09, 0.243],
    [0.088, 0.259],
    [0.083, 0.275],
    [0.075, 0.29],
    [0.063, 0.303],
    [0.048, 0.314],
    [0.029, 0.322],
    [0.023, 0.328],
    [0.023, 0.343],
    [0, 0.343],
  ])
  cylinder(lamp, 0x271c19, 0, 0.007, 0, 0.086, 0.014, 0.082)
  ring(lamp, brass, 0, 0.014, 0, 0.081, 0.003)
  for (const [y, r] of [
    [0.232, 0.09],
    [0.241, 0.09],
    [0.249, 0.0895],
  ])
    ring(lamp, glaze, 0, y, 0, r, 0.0016)
  cylinder(lamp, brass, 0, 0.355, 0, 0.028, 0.047)
  ball(lamp, new T.MeshBasicMaterial({ color: 0xfff4dc }), 0, 0.415, 0, 0.04)
  for (let i = 0; i < 3; i++) {
    const t = (i * Math.PI * 2) / 3
    wire(
      lamp,
      brass,
      [
        [0.02 * Math.cos(t), 0.37, 0.02 * Math.sin(t)],
        [0.075 * Math.cos(t), 0.582, 0.075 * Math.sin(t)],
      ],
      0.0015,
      2,
    )
  }
  // Put each cloth fold between the two binding rings.
  const shade = new T.CylinderGeometry(0.075, 0.25, 0.227, 192, 1, true)
  const { position, uv } = shade.attributes
  for (let i = 0; i < position.count; i++) {
    const scale = 1 - 0.008 * Math.cos(96 * 2 * Math.PI * uv.getX(i))
    position.setX(i, position.getX(i) * scale)
    position.setZ(i, position.getZ(i) * scale)
  }
  mesh(lamp, shade, linen(), 0, 0.4695, 0)
  const binding = new T.MeshBasicMaterial({ color: 0xeabd7e })
  for (const [y, r] of [
    [0.356, 0.25],
    [0.583, 0.075],
  ])
    mesh(lamp, new T.TorusGeometry(r, 0.003, 8, 192), binding, 0, y, 0).rotation.x = Math.PI / 2
  const bulb = new T.PointLight(0xffbd76, 1.08, 2.53)
  bulb.position.y = 0.491
  lamp.add(bulb)
}
