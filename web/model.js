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
  const data = pixels.data
  for (let i = 0; i < data.length; i += 4) {
    const v = (Math.random() - 0.5) * power
    data[i] += v
    data[i + 1] += v
    data[i + 2] += v
  }
  ctx.putImageData(pixels, 0, 0)
}

export function wood(pine) {
  return paint(pine.width, pine.height, (c, w, h) => {
    c.drawImage(pine, 0, 0)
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
