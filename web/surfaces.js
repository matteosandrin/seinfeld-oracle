import * as T from 'three'
import { paint, grain, wood } from './model.js'
import { cityWindow } from './prints.js'

function cloth(carpet) {
  const map = paint(512, 512, (c, w, h) => {
    c.fillStyle = '#dedcda'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < w; i += 4) {
      c.fillStyle = '#231e2848'
      c.fillRect(i, 0, 1, h)
      c.fillRect(0, i, w, 1)
      c.fillStyle = '#ffffff9a'
      for (let j = 0; j < h; j += 8) c.fillRect(i + 1, j + (i % 8), 3, 2)
    }
    grain(c, w, h, carpet ? 96 : 48)
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  if (carpet) map.repeat.set(7, 10)
  return map
}

function carton(i) {
  const colors = [
    '#c7895c',
    '#c4d7f6',
    '#ffd443',
    '#344c96',
    '#bd2825',
    '#ce935a',
    '#d3996a',
    '#f1eee3',
    '#abb1ca',
    '#c74b24',
    '#5591c6',
    '#1c2444',
  ]
  return paint(192, 960, (c, w, h) => {
    c.fillStyle = colors[i]
    c.fillRect(0, 0, w, h)
    c.textAlign = 'center'
    c.font = '40px Broadcast'
    c.fillStyle = i === 2 ? '#492515' : i === 7 ? '#9a2420' : '#fff5da'
    c.fillText(i === 2 ? 'HONEY' : i === 7 ? 'Grape-Nuts' : 'CEREAL', 96, 59, 168)
    if (i === 2) c.fillText('COMB', 96, 98, 151)
    c.fillStyle = '#fff9ea'
    c.fillRect(11, 128, 170, 798)
    c.fillStyle = '#302722'
    c.font = '24px Broadcast'
    c.fillText('Nutrition Facts', 96, 163, 152)
    for (let j = 0; j < 49; j++) {
      c.fillRect(20, 178 + j * 13, j % 6 ? 74 + ((i + j * 7) % 36) : 152, j % 6 ? 3 : 7)
      c.fillRect(148, 178 + j * 13, 23, 3)
    }
    for (let j = 0; j < 36; j++) c.fillRect(24 + j * 4, 836, (j % 3) + 1, 69)
    grain(c, w, h, 14)
  })
}

function magnet(name) {
  return paint(360, name === 'Route 66' ? 366 : 210, (c, w, h) => {
    c.fillStyle = '#fff9ed'
    c.fillRect(0, 0, w, h)
    c.textAlign = 'center'
    c.fillStyle = '#141828'
    if (name === 'Route 66') {
      c.lineWidth = 13
      c.stroke(
        new Path2D(
          'M16 55 L77 17 Q180 52 283 17 L344 55 Q308 153 341 220 Q345 310 180 355 Q15 310 19 220 Q52 153 16 55 Z',
        ),
      )
      c.font = '51px Broadcast'
      c.fillText('ROUTE', 180, 103)
      c.fillRect(32, 120, 296, 10)
      c.font = '188px Broadcast'
      c.fillText('66', 180, 287, 241)
    } else {
      c.fillRect(9, 9, 342, 48)
      c.font = 'italic 52px Broadcast'
      c.fillText('Skip Barber', 180, 144, 344)
      c.fillStyle = '#c92324'
      c.fillRect(9, 57, 342, 31)
      c.fillText('Racing School', 180, 196, 344)
    }
  })
}

export function loadTextures() {
  const loader = new T.TextureLoader()
  return Promise.all(
    ['magazines', 'prints', 'photos', 'living', 'pine'].map((name) =>
      loader.loadAsync(new URL('./' + name + '.webp', import.meta.url).href),
    ),
  )
}

export function surfaces(model, renderer, [covers, prints, photos, art, pine]) {
  const replacements = new Map()
  function atlas(source, prefix, labels) {
    for (const [i, label] of labels.entries()) {
      const tile = source.clone()
      tile.colorSpace = T.SRGBColorSpace
      tile.repeat.set(0.49, 0.49)
      tile.offset.set((i % 2) * 0.5 + 0.005, (i < 2 ? 0 : 0.5) + 0.005)
      replacements.set(prefix + label, tile)
    }
  }
  atlas(covers, 'Printed | ', ['auto', 'sport', 'journal', 'road'])
  atlas(prints, 'Print | ', ['rally', 'game', 'jersey', 'map'])
  atlas(photos, 'Print | ', ['pier', 'landscape', 'photo', 'field'])
  const window = cityWindow()
  window.flipY = false
  const veneer = wood(pine.image),
    fabric = cloth(false),
    pile = cloth(true)
  veneer.wrapS = veneer.wrapT = T.RepeatWrapping
  const samples = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  const materials = new Set()
  model.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = !o.material.transparent
    o.receiveShadow = true
    materials.add(o.material)
  })
  for (const m of materials) {
    const name = m.name
    m.shadowSide = T.DoubleSide
    if (m.transparent) m.depthWrite = false
    if (replacements.has(name)) m.map = replacements.get(name)
    if (name.startsWith('Print / Cereal')) m.map = carton(Number(name.slice(-2)))
    if (name === 'Print / Route 66' || name === 'Print / Skip Barber Racing School')
      m.map = magnet(name.slice(8))
    if (name === 'Print / Microwave pad')
      m.map = paint(192, 388, (c, w, h) => {
        c.fillStyle = '#e1dfd9'
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#281f24'
        c.fillRect(8, 9, 176, 68)
        c.fillStyle = '#87ebd5'
        c.font = '54px OSD'
        c.fillText('12:00', 48, 60)
        c.font = '24px sans-serif'
        for (let i = 0; i < 15; i++) {
          const x = 9 + (i % 3) * 59,
            y = 100 + Math.floor(i / 3) * 54
          c.fillStyle = i === 14 ? '#b84231' : '#646167'
          c.fillRect(x, y, 53, 46)
          c.fillStyle = '#fff2df'
          c.fillText(
            ['1', '2', '3', '4', '5', '6', '7', '8', '9', '-', '0', '+', 'PWR', 'SET', 'ON'][i],
            x + 6,
            y + 30,
            41,
          )
        }
      })
    if (name === 'Print / EWR')
      m.map = paint(256, 588, (c, w, h) => {
        c.fillStyle = '#e1f0b9'
        c.fillRect(0, 0, w, h)
        c.fillStyle = '#292434'
        c.textAlign = 'center'
        c.font = '124px Broadcast'
        c.fillText('EWR', 128, 290, 239)
        c.font = '28px Broadcast'
        c.fillText('NEWARK', 128, 331)
        for (let i = 0; i < 38; i++) c.fillRect(24, 406 + 4 * i, 208, 1 + (i % 3))
        c.fillRect(92, 42, 72, 72)
        c.fillStyle = '#fff4d2'
        c.font = '52px serif'
        c.fillText('\u2708', 128, 96)
      })
    if (name === 'Translucent backing') {
      m.emissiveMap = window
      m.emissiveIntensity = 1.35
      m.color.setHex(0x535160)
    }
    if (name === 'Cherry leaf' || name.startsWith('Oak strip')) {
      m.map = veneer
      m.color.setHex(name === 'Cherry leaf' ? 0xc47c65 : 0xc0ae9c)
      m.bumpMap = veneer
      m.bumpScale = 0.00028
    }
    if (name === 'Sea green basket weave' || name === 'Mottled gray pile') {
      m.map = name === 'Sea green basket weave' ? fabric : pile
      m.color.multiplyScalar(1.5)
      if (m.map === fabric) m.color.multiply(new T.Color(0xc8f4ff))
      m.bumpMap = m.map
      m.bumpScale = 0.0008
      m.sheen = 0.16
    }
    if (m.map) {
      m.map.flipY = false
      m.map.anisotropy = samples
    }
  }
  return { veneer, art }
}
