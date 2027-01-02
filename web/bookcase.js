import * as T from 'three'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'
import { box, cylinder, finish, grain, group, mesh, paint, panel, shadow } from './model.js'

const titles = [
  'New York Stories',
  'Baseball',
  'ON THE ROAD',
  'Dubliners',
  'The Strand',
  'Moby Dick',
  'The Maltese Falcon',
  'BROADWAY',
  'The Big Sleep',
  'Catch-22',
  'The New Yorker',
  'Radio Days',
  'East of Eden',
  'NIGHT TRAIN',
  'The Natural',
  'The Bronx Zoo',
  'Manhattan',
  'CONEY ISLAND',
  'Art of the Automobile',
  'The Comedy Years',
  'The Little Prince',
  'The Long Goodbye',
  'In Cold Blood',
  'The Sporting Life',
  'After Hours',
  'BROOKLYN',
  'The Movie Guide',
  'Side Effects',
  'Ficciones',
  'The Quiet American',
  'Of Mice and Men',
  'The Odyssey',
  'City Lights',
  'Gotham',
  'The Front Page',
  'Bright Lights, Big City',
  'MOONLIGHT',
  'The Art of Jazz',
  'The Met',
  'TALES OF THE CITY',
  'Collected Stories',
  'The Silent Screen',
  'Double Play',
  'A Farewell to Arms',
  'Central Park',
  'The Open Road',
  'THE DARKROOM',
  'The Jazz Age',
  'TAXI',
  'New York in Focus',
  'American Design',
  'The Great Gatsby',
  'The Old Man and the Sea',
  'The Last Tycoon',
  'The Punch Line',
  'PORTFOLIO',
  'Short Stories',
  'Comedy Classics',
  'The Thin Man',
  'Fifth Avenue',
  'The Crowd',
  'Invisible Cities',
  'The City Game',
  'A Moveable Feast',
  'STUDIO',
  'The Film Book',
  'The 39 Steps',
  'Grand Prix',
]

const colors = [
  '#25444a',
  '#ba452c',
  '#e8cea1',
  '#253259',
  '#47212c',
  '#ddd8c1',
  '#262328',
  '#d99640',
  '#81232b',
  '#526663',
  '#1e2535',
  '#ece1c9',
  '#833828',
  '#394b70',
  '#985449',
]

function binding(c, i) {
  const cover = (i * 4 + Math.floor(i / 7)) % colors.length
  const ink = [2, 5, 7, 11].includes(cover) ? '#271e20' : i % 3 ? '#fff0ce' : '#eaca83'
  c.fillStyle = colors[cover]
  c.fillRect(0, 0, 128, 512)
  c.fillStyle = '#ded1b6'
  c.fillRect(100, 0, 24, 512)
  for (let x = 100; x < 124; x += 2) {
    c.fillStyle = '#503b282f'
    c.fillRect(x, 0, 1, 512)
  }
  c.fillStyle = ink
  if (i % 4 === 1) {
    c.fillRect(0, 39, 80, 3)
    c.fillRect(0, 432, 80, 3)
    c.fillRect(0, 440, 80, 2)
  } else if (i % 3 === 0) {
    c.fillStyle = i % 2 ? '#bb3324' : '#201e27'
    c.fillRect(0, 68, 80, 338)
    c.fillStyle = '#ffedce'
  }
  c.save()
  c.translate(40, 235)
  c.rotate(Math.PI / 2)
  c.font = ['bold 45px serif', 'bold 34px sans-serif', 'italic bold 39px serif', '40px serif'][i % 4]
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(i % 4 === 1 ? titles[i].toUpperCase() : titles[i], 0, 1, 308)
  c.restore()
  c.fillStyle = ink
  c.font = 'bold 13px serif'
  c.textAlign = 'center'
  c.fillText(['NY', 'PRESS', 'B & B', 'ARC'][i % 4], 40, 490)
  c.beginPath()
  c.arc(40, 464, 10, 0, 2 * Math.PI)
  c.fill()
  const curve = c.createLinearGradient(0, 0, 80, 0)
  curve.addColorStop(0, '#150d0b99')
  curve.addColorStop(0.25, '#fffdec22')
  curve.addColorStop(0.5, '#fffdec00')
  curve.addColorStop(1, '#130812aa')
  c.fillStyle = curve
  c.fillRect(0, 0, 80, 512)
}

function books(shelf) {
  const map = paint(1536, 3072, (c, w, h) => {
    for (let i = 0; i < titles.length; i++) {
      c.save()
      c.translate((i % 12) * 128, Math.floor(i / 12) * 512)
      binding(c, i)
      c.restore()
    }
    grain(c, w, h, 24)
  })
  // Batch the books. Each tile has a spine, a strip of cloth and a page block.
  const positions = [],
    normals = [],
    uvs = []
  let index = 0
  function book(x, y, z, w, h, depth, angle) {
    const geo = new RoundedBoxGeometry(w, h, depth, 1, 0.003)
    geo.rotateZ(angle).translate(x, y, z - depth / 2)
    const { position, normal, uv } = geo.attributes
    positions.push(...position.array)
    normals.push(...normal.array)
    for (let j = 0; j < uv.count; j++) {
      const face = Math.floor((6 * j) / uv.count)
      const u = uv.getX(j)
      const px = face === 4 ? 3 + 74 * u : face < 2 ? 86 : 97 + 30 * u
      uvs.push(
        ((index % 12) * 128 + px) / 1536,
        1 - (Math.floor(index / 12) * 512 + 508 - 504 * uv.getY(j)) / 3072,
      )
    }
    index++
  }
  for (let row = 0; row < 6; row++) {
    let y = 0.11 + 0.36 * row
    if (row === 1 || row === 4) {
      for (let j = 0; j < (row === 1 ? 6 : 4); j++) {
        const w = 0.041 + 0.009 * Math.cos(index * 7)
        book(
          0.024 * Math.sin(index),
          y + w / 2,
          0.14 + 0.012 * Math.cos(index),
          w,
          0.39 + 0.045 * Math.sin(index * 8),
          0.25,
          Math.PI / 2,
        )
        y += w + 0.001
      }
      if (row === 4) camera(group(shelf, 0.067, y, 0.052))
      continue
    }
    const count = row === 5 || row === 3 ? 14 : 15
    const widths = Array.from({ length: count }, (_, j) => 0.035 + 0.013 * Math.sin((j + index) * 4))
    const gap = row === 5 ? 0.061 : row === 0 ? 0.045 : 0
    const scale = (0.538 - gap - count * 0.002) / widths.reduce((a, b) => a + b)
    let x = -0.269
    for (const [j, width] of widths.entries()) {
      const w = width * scale
      const h =
        j === count - 1 && gap ? 0.28 : 0.245 + 0.041 * Math.sin(index * 2.54) + 0.016 * Math.cos(index * 4)
      const tilt = j >= count - 2 ? Math.atan(gap / 0.28) : 0
      book(
        x + w / 2 + (h * Math.sin(tilt)) / 2,
        y + (w * Math.sin(tilt) + h * Math.cos(tilt)) / 2,
        0.134 + 0.015 * Math.cos(index * 8),
        w,
        h,
        0.208 + 0.017 * Math.sin(index),
        -tilt,
      )
      x += w + 0.002
    }
  }
  const batch = new T.BufferGeometry()
  batch.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  batch.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  batch.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  mesh(shelf, batch, finish(0xffffff, 14, 0x24201c, { map }), 0, 0, 0)
}

function camera(body) {
  body.rotation.y = 0.29
  const silver = finish(0xccc5b5, 55, 0xffffff)
  const black = finish(0x18161b)
  box(body, black, 0, 0.043, 0, 0.148, 0.082, 0.052, 0.008)
  box(body, silver, 0, 0.006, 0, 0.148, 0.012, 0.053, 0.004)
  box(body, silver, 0, 0.078, 0, 0.148, 0.022, 0.053, 0.004)
  box(body, black, -0.048, 0.078, 0.027, 0.015, 0.013, 0.002)
  box(body, 0xf2ead6, -0.029, 0.078, 0.027, 0.016, 0.013, 0.002)
  box(body, black, 0.05, 0.078, 0.027, 0.024, 0.014, 0.002)
  for (const x of [-0.05, 0.05]) {
    cylinder(body, silver, x, 0.094, 0, 0.015, 0.011)
    cylinder(body, black, x, 0.099, 0, 0.012, 0.003)
  }
  cylinder(body, silver, -0.024, 0.092, 0.012, 0.006, 0.007)
  cylinder(body, silver, -0.05, 0.05, 0.028, 0.005, 0.004).rotation.x = Math.PI / 2
  for (const [z, r, mat] of [
    [0.03, 0.034, silver],
    [0.042, 0.031, black],
    [0.051, 0.03, silver],
    [0.059, 0.028, black],
  ])
    cylinder(body, mat, 0, 0.042, z, r, 0.013).rotation.x = Math.PI / 2
  const lens = paint(256, 256, (c) => {
    c.translate(128, 128)
    const glass = c.createRadialGradient(-24, -36, 6, 0, 0, 100)
    glass.addColorStop(0, '#6e98a4')
    glass.addColorStop(0.24, '#243843')
    glass.addColorStop(0.72, '#090711')
    glass.addColorStop(1, '#564874')
    c.fillStyle = glass
    c.beginPath()
    c.arc(0, 0, 96, 0, 2 * Math.PI)
    c.fill()
    c.fillStyle = '#ffffffad'
    c.fillRect(-52, -57, 19, 34)
    c.fillRect(-29, -57, 12, 34)
    c.fillStyle = '#dcdbce'
    for (let i = 0; i < 60; i++) {
      c.fillRect(0, -123, 3, i % 5 ? 6 : 14)
      c.rotate(Math.PI / 30)
    }
  })
  const front = panel(body, lens, 0, 0.042, 0.066, 0.053, 0.053)
  front.material.alphaTest = 0.5
}

export function bookcase(shelf, veneer) {
  const oak = finish(0xb8998d, 26, 0x43332a, { map: veneer })
  function board(x, y, z, w, h, d, vertical = false) {
    const geo = new RoundedBoxGeometry(w, h, d, 1, 0.004)
    const { position, uv } = geo.attributes
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i),
        v = position.getY(i),
        depth = position.getZ(i)
      uv.setXY(
        i,
        vertical ? v * 0.72 : u + depth,
        0.5 + (vertical ? u + depth : v) * 0.8 + 0.07 * Math.sin(16 * y),
      )
    }
    mesh(shelf, geo, oak, x, y, z)
  }
  box(shelf, 0x32201a, 0, 1.142, -0.132, 0.6, 2.28, 0.052)
  for (const x of [-0.29, 0.29]) {
    board(x, 1.142, 0, 0.038, 2.28, 0.325, true)
    board(x, 1.162, 0.166, 0.041, 2.19, 0.014, true)
  }
  board(0, 0.043, 0.141, 0.55, 0.082, 0.032)
  board(0, 2.285, 0, 0.645, 0.034, 0.365)
  for (let i = 0; i < 7; i++) {
    const y = 0.09 + i * 0.36
    board(0, y, 0, 0.542, 0.04, 0.326)
    board(0, y + 0.006, 0.164, 0.542, 0.021, 0.013)
    if (i < 6) shadow(shelf, 0, y + 0.02, 0.018, 0.52, 0.245)
  }
  books(shelf)
}
