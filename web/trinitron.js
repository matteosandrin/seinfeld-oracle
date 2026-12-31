import * as T from 'three'
import { black, box, cylinder, finish, grain, group, mesh, paint, panel, vinyl } from './model.js'

// The front elevation uses 1240 units across the cabinet. The origin is the center of the glass.
const unit = 0.85 / 1240
const glassWidth = 880
export const screen = new T.Vector3(0.49, 0.7975 + 493 * unit, -1.806)
export const screenWidth = glassWidth * unit

function silver(width, height, draw) {
  return paint(width * 2, height * 2, (c, w, h) => {
    c.scale(2, 2)
    const metal = c.createLinearGradient(0, 0, width, 0)
    metal.addColorStop(0, '#b7b3af')
    metal.addColorStop(0.14, '#e5d9c8')
    metal.addColorStop(0.53, '#d6d1cb')
    metal.addColorStop(0.94, '#e8e9f2')
    metal.addColorStop(1, '#c1c4cc')
    c.fillStyle = metal
    c.fillRect(0, 0, width, height)
    const bevel = c.createLinearGradient(0, 0, 0, height)
    bevel.addColorStop(0, '#ffffffb0')
    bevel.addColorStop(0.04, '#ffffff11')
    bevel.addColorStop(0.7, '#ffffff00')
    bevel.addColorStop(1, '#34283833')
    c.fillStyle = bevel
    c.fillRect(0, 0, width, height)
    draw(c)
    grain(c, w, h, 14)
  })
}

function speaker() {
  return paint(264, 1360, (c, w, h) => {
    c.fillStyle = '#d8d7d7'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#3c3a49'
    for (let y = 2; y < h; y += 4) {
      for (let x = y % 8; x < w; x += 8) {
        c.beginPath()
        c.arc(x, y, 2.18, 0, Math.PI * 2)
        c.fill()
      }
    }
    const rim = c.createLinearGradient(0, 0, w, 0)
    rim.addColorStop(0, '#28253155')
    rim.addColorStop(0.14, '#ffffff08')
    rim.addColorStop(0.8, '#ffffff00')
    rim.addColorStop(1, '#ffffff55')
    c.fillStyle = rim
    c.fillRect(0, 0, w, h)
  })
}

function badge(c) {
  c.save()
  c.translate(616, 43)
  c.font = 'bold 27px "Times New Roman", "Liberation Serif", serif'
  c.textAlign = 'center'
  c.scale(96 / c.measureText('SONY').width, 1)
  c.lineWidth = 2.4
  c.strokeStyle = '#262226'
  c.shadowColor = '#22191eb0'
  c.shadowOffsetY = 3
  c.shadowBlur = 3
  c.strokeText('SONY', 0, 0)
  c.shadowColor = 'transparent'
  const chrome = c.createLinearGradient(0, -19, 0, 1)
  chrome.addColorStop(0, '#fffef6')
  chrome.addColorStop(0.48, '#fff4cc')
  chrome.addColorStop(0.55, '#b9aaa1')
  chrome.addColorStop(1, '#fffbeb')
  c.fillStyle = chrome
  c.fillText('SONY', 0, 0)
  c.restore()
}

function controls(c) {
  badge(c)
  c.fillStyle = '#545357'
  c.font = 'bold 7px sans-serif'
  c.fillText('POWER', 845, 50)
  c.font = 'bold 9px sans-serif'
  c.fillText('TruSurround', 1165, 87, 47)
  c.font = '6px sans-serif'
  c.fillText('with SRS', 1176, 94)
  c.fillStyle = '#f7f2e5'
  c.fillRect(905, 64, 31, 21)
  c.fillStyle = '#585054'
  c.font = 'bold 5px sans-serif'
  c.textAlign = 'center'
  c.fillText('TIMER /', 921, 72)
  c.fillText('STANDBY', 921, 80)
}

function door(c) {
  c.fillStyle = '#515156'
  c.font = '7px sans-serif'
  c.fillText('VIDEO MULTI SYSTEM   MTS STEREO', 9, 18)
  c.font = '6px sans-serif'
  c.fillText('PUSH', 248, 10)
  c.lineWidth = 1.2
  c.strokeStyle = '#557b71'
  c.beginPath()
  c.arc(502, 24, 5, 0, Math.PI * 2)
  c.moveTo(502, 20)
  c.lineTo(502, 25)
  c.stroke()
}

export function trinitron(scene, glass) {
  const tv = group(scene, screen.x, screen.y, screen.z)
  tv.scale.setScalar(unit)
  const trim = finish(0xddd9ce, 38, 0x686568, { emissive: 0x898582 })
  const shell = finish(0x68666c, 24)
  const face = (map, x, y, z, w, h) => {
    const { material } = panel(tv, map, x, y, z, w, h)
    material.emissiveMap = map
    material.emissive.setHex(0xb3afad)
  }

  // Deep tube housing and the two steps of the dark base.
  box(tv, shell, 0, -15, -279, 1208, 848, 516, 24)
  box(tv, shell, 0, -15, -564, 890, 660, 288, 52)
  box(tv, black, 0, -471, -302, 1152, 28, 504, 5)
  box(tv, vinyl, 0, -484, -225, 902, 18, 490, 4)

  box(tv, trim, 0, -15, -58, 1240, 884, 84, 7)
  box(tv, 0x363337, 0, 0, -6, 916, 700, 10, 3)
  const tube = new T.PlaneGeometry(glassWidth, glassWidth * 0.75)
  mesh(tv, tube, glass, 0, 0, 0).castShadow = false
  box(tv, trim, 0, 386, -3, 1240, 82, 28, 5)
  box(tv, trim, 0, -401, -3, 1240, 112, 28, 5)
  const grille = speaker()
  for (const side of [-1, 1]) {
    box(tv, trim, side * 536.5, 0, -4, 167, 690, 27, 3)
    face(grille, side * 548, 0, 10, 132, 680)
  }
  const top = silver(1232, 74, (c) => {
    c.fillStyle = '#fff8dc'
    c.fillRect(0, 4, 1232, 2)
    c.fillStyle = '#4b4a4e'
    c.font = 'bold 13px sans-serif'
    c.fillText('Trinitron', 155, 66)
  })
  face(top, 0, 386, 11.5, 1232, 74)
  face(silver(1232, 104, controls), 0, -401, 11.5, 1232, 104)

  // Separate the push-open door and power switch with a recessed seam.
  box(tv, shell, 0, -431, 12, 526, 50, 1)
  box(tv, trim, -21, -432, 13, 482, 47, 2, 1)
  box(tv, trim, 242, -432, 13, 39, 47, 2, 1)
  face(silver(522, 45, door), 0, -432, 14.5, 522, 45)
  box(tv, shell, 221, -432, 15, 1.6, 48, 1)
  const led = new T.MeshBasicMaterial({ color: 0xff3925 })
  for (const [x, mat, r] of [[305, led, 3.8], [335, black, 5.8]]) {
    cylinder(tv, trim, x, -441, 12, 7, 2).rotation.x = Math.PI / 2
    cylinder(tv, mat, x, -441, 13, r, 2).rotation.x = Math.PI / 2
  }
  return tv
}
