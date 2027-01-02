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

function pine(c, w, h) {
  // Each board has a set of knots with a center and a radius in pixels.
  const knots = [
    [[152, 82, 18], [678, 166, 16], [852, 205, 8], [1410, 103, 15]],
    [[381, 376, 10], [1175, 305, 14], [1296, 458, 21]],
    [[516, 574, 13], [570, 628, 6], [952, 592, 15], [1374, 711, 11]],
  ]
  const width = h / knots.length
  const pixels = c.createImageData(w, h)
  for (let y = 0; y < h; y++) {
    const board = Math.floor(y / width)
    const v = (y % width) - 112 + board * 17
    for (let x = 0; x < w; x++) {
      const u = x / width + board * 4
      let offset = v + 7 * Math.sin(u + v * 0.012) + 2 * Math.sin(u * 3.1 - v * 0.017)
      let knot = 0
      for (const [cx, cy, r] of knots[board]) {
        const dx = (x - cx) / r
        const dy = (y - cy) / r
        if (Math.abs(dx) > 10 || Math.abs(dy) > 5) continue
        // Bend the grain around the knot and add rings inside it.
        offset -= r * dy * Math.exp(-0.05 * dx * dx - 0.25 * dy * dy)
        const warp = 0.12 * Math.sin(4 * dx + dy + r) + 0.05 * Math.sin(7 * dy - dx)
        const d = Math.hypot(dx * 0.72 + dy * Math.sin(r) * 0.5, dy + warp)
        knot += (31 * Math.sin(14 * d + dx) - 18) * Math.exp(-0.7 * d * d) - 116 * Math.exp(-6 * d * d)
      }
      const ring = Math.hypot(offset, 35 + 14 * Math.sin(u * 0.93)) + 0.5 * Math.sin(u * 4 + v * 0.34)
      const pore = Math.sin(0.64 * ring + 1.4 * Math.sin(ring * 0.19))
      const tint =
        knot +
        (board - 1) * 5 +
        7 * Math.sin(ring * 0.11) +
        4 * Math.sin(ring * 0.34) -
        21 * Math.max(0, pore) ** 6 +
        3 * Math.sin(3 * ring + u)
      const i = (y * w + x) * 4
      pixels.data[i] = 234 + tint
      pixels.data[i + 1] = 168 + tint * 1.1
      pixels.data[i + 2] = 103 + tint * 0.78
      pixels.data[i + 3] = 255
    }
  }
  c.putImageData(pixels, 0, 0)
  c.fillStyle = '#763c1b88'
  for (let y = width; y < h; y += width) c.fillRect(0, y, w, 1)
}

export function wood(floor = false) {
  return paint(1536, 768, (c, w, h) => {
    if (floor) {
      c.fillStyle = '#99583a'
      c.fillRect(0, 0, w, h)
    } else pine(c, w, h)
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

export function wire(g, mat, points, r, segments = Math.max(18, points.length)) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  return mesh(g, new T.TubeGeometry(path, segments, r, 8), mat, 0, 0, 0)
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

export function loft(parent, material, rings, capped) {
  const vertices = [],
    indices = []
  const count = rings[0].length
  for (const ring of rings) {
    const start = vertices.length / 3
    for (const [i, point] of ring.entries()) {
      vertices.push(point.x, point.y, point.z)
      if (!start) continue
      const j = start + i,
        k = start + ((i + 1) % count)
      indices.push(j - count, k - count, j, k - count, k, j)
    }
  }
  if (capped) {
    const last = vertices.length / 3 - count
    for (let i = 1; i < count - 1; i++) indices.push(0, i + 1, i, last, last + i, last + i + 1)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return mesh(parent, geometry, material, 0, 0, 0)
}

// Join rounded cross sections along the local Z axis.
export function moulding(parent, material, sections, capped = true) {
  const rings = sections.map(([z, halfWidth, bottom, top, radius]) => {
    const ring = []
    for (let i = 0; i < 32; i++) {
      const quadrant = Math.floor(i / 8)
      const a = ((quadrant + (i % 8) / 7) * Math.PI) / 2
      const x = (quadrant === 0 || quadrant === 3 ? 1 : -1) * (halfWidth - radius)
      const y = quadrant < 2 ? top - radius : bottom + radius
      ring.push(new T.Vector3(x + radius * Math.cos(a), y + radius * Math.sin(a), z))
    }
    return ring
  })
  return loft(parent, material, rings, capped)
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
