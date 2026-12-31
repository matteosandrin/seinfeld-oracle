import * as T from 'three'
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js'

export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}

export function paint(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d', { willReadFrequently: true }), w, h)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function grain(ctx, w, h, power) {
  const pixels = ctx.getImageData(0, 0, w, h)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const v = (Math.random() - 0.5) * power
    for (let k = 0; k < 3; k++) pixels.data[i + k] += v
  }
  ctx.putImageData(pixels, 0, 0)
}

// Follow a curved growth ring across each strip of walnut veneer.
function walnut(c, w, h) {
  const tones = [2, -4, 1, 5]
  const width = h / tones.length
  const pixels = c.createImageData(w, h)
  for (let y = 0; y < h; y++) {
    const board = Math.floor(y / width)
    const v = (y % width) - 105 + board * 9
    for (let x = 0; x < w; x++) {
      const u = x / width + board * 4
      const offset = v + 9 * Math.sin(u + v * 0.012) + 3 * Math.sin(u * 3.1 - v * 0.017)
      const ring = Math.hypot(offset, 29 + 11 * Math.sin(u * 0.93)) + 0.7 * Math.sin(u * 4 + v * 0.34)
      const pore = Math.sin(0.76 * ring + 1.4 * Math.sin(ring * 0.19))
      const tint =
        tones[board] +
        6 * Math.sin(ring * 0.11) +
        3 * Math.sin(ring * 0.34) -
        14 * Math.max(0, pore) ** 6 +
        2 * Math.sin(3 * ring + u)
      const i = (y * w + x) * 4
      pixels.data[i] = 119 + tint
      pixels.data[i + 1] = 55 + tint * 0.74
      pixels.data[i + 2] = 33 + tint * 0.42
      pixels.data[i + 3] = 255
    }
  }
  c.putImageData(pixels, 0, 0)
}

export function wood(floor = false) {
  return paint(1536, 768, (c, w, h) => {
    if (floor) {
      c.fillStyle = '#99583a'
      c.fillRect(0, 0, w, h)
    } else walnut(c, w, h)
    for (let i = 0; i < 5000; i++) {
      const x = Math.random() * w,
        y = Math.random() * h
      c.strokeStyle = Math.random() < 0.5 ? '#ffba7018' : '#26091425'
      c.lineWidth = Math.random() * 1.6
      c.beginPath()
      c.moveTo(x - 230, y)
      c.bezierCurveTo(x - 90, y + 4 * Math.sin(y / 40), x + 60, y - 7 * Math.sin(y / 50), x + 300, y)
      c.stroke()
    }
    if (floor)
      for (let i = 0; i < h; i += 48) {
        c.fillStyle = '#15090288'
        c.fillRect(0, i, w, 2)
        for (let x = Math.random() * 390; x < w; x += 390) {
          c.fillRect(x, i, 2, 48)
          c.fillStyle = 'rgba(24,10,6,' + Math.random() * 0.19 + ')'
          c.fillRect(x, i, 390, 48)
        }
      }
    grain(c, w, h, 30)
  })
}

const noise = paint(256, 256, (c, w, h) => {
  c.fillStyle = '#888'
  c.fillRect(0, 0, w, h)
  grain(c, w, h, 200)
})
noise.wrapS = noise.wrapT = T.RepeatWrapping
noise.repeat.set(3, 3)
export function finish(color, shine = 28, highlight = 0x30282a, options = {}) {
  return new T.MeshPhongMaterial({ color, shininess: shine, specular: highlight, ...options })
}
export const vinyl = finish(0x22212a, 52, 0x564959, { bumpMap: noise, bumpScale: 0.00022 })
export const black = finish(0x090910, 30, 0x201a23)
export const brass = finish(0xb68441, 36, 0xffd6a1)
export const steel = finish(0x9b9292, 60, 0xd5cad2)
const materials = new Map()
const geometries = new Map()
function geometry(key, make) {
  if (!geometries.has(key)) geometries.set(key, make())
  return geometries.get(key)
}

export function mesh(g, geo, mat, x, y, z) {
  if (!mat.isMaterial) {
    if (!materials.has(mat)) materials.set(mat, finish(mat))
    mat = materials.get(mat)
  }
  const m = new T.Mesh(geo, mat)
  g.add(m)
  m.position.set(x, y, z)
  m.receiveShadow = true
  m.castShadow = !mat.transparent
  return m
}

export function box(g, mat, x, y, z, w, h, d, r = 0) {
  const geo = geometry([w, h, d, r].join(), () =>
    r ? new RoundedBoxGeometry(w, h, d, r > 0.02 ? 4 : 2, r) : new T.BoxGeometry(w, h, d),
  )
  return mesh(g, geo, mat, x, y, z)
}

export function cylinder(g, mat, x, y, z, r, h, top = r) {
  const geo = geometry('c' + [r, h, top].join(), () => new T.CylinderGeometry(top, r, h, 36))
  return mesh(g, geo, mat, x, y, z)
}

export function ball(g, mat, x, y, z, r) {
  const m = mesh(
    g,
    geometry('sphere', () => new T.SphereGeometry(1, 24, 16)),
    mat,
    x,
    y,
    z,
  )
  m.scale.setScalar(r)
  return m
}

export function wire(g, mat, points, r) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  return mesh(g, new T.TubeGeometry(path, Math.max(18, points.length), r, 8), mat, 0, 0, 0)
}

export function panel(g, map, x, y, z, w, h, lit = false) {
  const mat = lit ? new T.MeshBasicMaterial({ map }) : finish(0xffffff, 12, 0x131212, { map })
  const m = mesh(
    g,
    geometry('p' + [w, h].join(), () => new T.PlaneGeometry(w, h)),
    mat,
    x,
    y,
    z,
  )
  m.castShadow = false
  return m
}

const shade = paint(256, 256, (ctx, w, h) => {
  ctx.fillStyle = 'black'
  ctx.filter = 'blur(16px)'
  ctx.fillRect(38, 38, w - 76, h - 76)
})
export function shadow(g, x, y, z, w, d, opacity = 0.77) {
  const m = panel(g, shade, x, y + 0.0003, z, w * 1.43, d * 1.43, true)
  Object.assign(m.material, { transparent: true, opacity, depthWrite: false })
  m.rotation.x = -Math.PI / 2
  return m
}

export function sign(text, w, h, paper, ink, font) {
  return paint(w, h, (c) => {
    c.fillStyle = paper
    c.fillRect(0, 0, w, h)
    c.font = font
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.fillStyle = ink
    c.fillText(text, w / 2, h * 0.54, w * 0.95)
    grain(c, w, h, 12)
  })
}

export function topPanel(g, map, x, y, z, w, d) {
  const m = panel(g, map, x, y, z, w, d)
  m.rotation.x = -Math.PI / 2
  return m
}

export function turned(g, mat, profile, x = 0, y = 0, z = 0) {
  const points = profile.map(([r, h]) => new T.Vector2(r, h))
  return mesh(g, new T.LatheGeometry(points, 64), mat, x, y, z)
}

export function ring(g, mat, x, y, z, radius, thickness) {
  const geo = geometry('ring' + [radius, thickness], () => new T.TorusGeometry(radius, thickness, 8, 48))
  const m = mesh(g, geo, mat, x, y, z)
  m.rotation.x = -Math.PI / 2
  return m
}
