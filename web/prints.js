import { paint, grain } from './model.js'

export function cityWindow() {
  return paint(640, 640, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#a9b5cf')
    sky.addColorStop(1, '#475169')
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 3; i++) {
      const x = i * 252 - 91
      const y = [22, 148, 61][i]
      c.fillStyle = ['#8f7062', '#615459', '#756063'][i]
      c.fillRect(x, y, 249, h - y)
      for (let j = 0; j < 69; j++) {
        c.fillStyle = '#c695801f'
        c.fillRect(x, y + 9 * j, 249, 1)
      }
      for (let j = 0; j < 6; j++) {
        c.fillStyle = '#272231'
        c.fillRect(x - 2, y + 115 * j, 252, 7)
        for (let k = 0; k < 3; k++) {
          const u = x + k * 79 + 23,
            v = y + 115 * j + 26
          c.fillStyle = '#383442'
          c.fillRect(u - 4, v - 5, 55, 79)
          c.fillStyle = (i * 3 + j + k) % 5 ? '#79839a' : '#ffe4a8'
          c.fillRect(u, v, 44, 67)
          c.fillStyle = '#473b41'
          c.fillRect(u + 19, v, 5, 67)
          c.fillRect(u, v + 28, 44, 5)
          c.fillStyle = '#a99487'
          c.fillRect(u - 8, v + 66, 61, 7)
        }
      }
    }
    const haze = c.createLinearGradient(0, 0, 0, h)
    haze.addColorStop(0, '#d5e4ff84')
    haze.addColorStop(1, '#fae9df2c')
    c.fillStyle = haze
    c.fillRect(0, 0, w, h)
    grain(c, w, h, 21)
  })
}

export function streetPhoto() {
  return paint(240, 300, (c, w, h) => {
    c.fillStyle = '#dbd6cb'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 10; i++) {
      const x = i * 26
      const top = 35 + 44 * Math.sin(i * 3.5)
      c.fillStyle = i % 2 ? '#5a5651' : '#817970'
      c.fillRect(x, top, 28, 205 - top)
      c.fillStyle = '#302f31'
      for (let j = 0; j < 8; j++) c.fillRect(x + 3, top + 4 + j * 23, 12, 14)
    }
    c.fillStyle = '#3c3836'
    c.fillRect(0, 202, 240, 98)
    c.fillStyle = '#e7dace'
    for (let j = 0; j < 5; j++) c.fillRect(20 + 43 * j, 261, 29, 9)
    grain(c, w, h, 62)
  })
}

export function ballpark() {
  return paint(500, 280, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#bdb6b4')
    sky.addColorStop(0.62, '#fff3de')
    sky.addColorStop(1, '#534a46')
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#272224'
    c.beginPath()
    c.moveTo(0, 71)
    c.quadraticCurveTo(242, 249, 500, 71)
    c.lineTo(500, 280)
    c.lineTo(0, 280)
    c.fill()
    for (let i = 0; i < 5200; i++) {
      const x = Math.random() * 500,
        y = 91 + 72 * Math.sin((x * Math.PI) / 500) + Math.random() * 92
      c.fillStyle = i % 2 ? '#ffffff73' : '#12101288'
      c.fillRect(x, y, 2, 2)
    }
    for (let i = 0; i < 12; i++) {
      const x = i * 44,
        y = 65 + 86 * Math.sin((x * Math.PI) / 500)
      c.fillStyle = '#463c35'
      c.fillRect(x, y - 54, 2, 75)
      c.fillRect(x - 11, y - 54, 25, 13)
    }
    c.fillStyle = '#958e79'
    c.beginPath()
    c.ellipse(248, 279, 204, 52, 0, 0, 2 * Math.PI)
    c.fill()
    c.strokeStyle = '#eee4d2'
    c.beginPath()
    c.moveTo(137, 240)
    c.lineTo(247, 278)
    c.lineTo(380, 240)
    c.stroke()
    grain(c, w, h, 54)
  })
}

export function baseballPrint() {
  return paint(400, 600, (c, w, h) => {
    c.fillStyle = '#ede8db'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#a4aa9f'
    c.fillRect(24, 42, 352, 500)
    c.fillStyle = '#ead7ba'
    c.beginPath()
    c.arc(200, 260, 162, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#905448'
    c.font = 'bold 57px serif'
    c.textAlign = 'center'
    c.fillText('BASEBALL', 200, 97, 324)
    c.save()
    c.beginPath()
    c.rect(24, 100, 352, 442)
    c.clip()
    const ink = '#484e56'
    const paper = '#e4d9c4'
    const skin = '#bd8866'
    const draw = (color, shape) => {
      c.fillStyle = color
      c.fill(new Path2D(shape))
    }
    // Bat, jersey, profile and cap.
    draw('#9e7351', 'M65 325 L336 110 Q362 104 353 129 L69 331 Z')
    draw(ink, 'M52 530 L99 365 Q83 280 154 265 L232 262 Q312 285 321 343 L302 433 L333 556 H62 Z')
    draw(paper, 'M54 540 L114 381 Q94 291 167 268 L223 279 L293 305 L256 406 L322 542 Z')
    draw(skin, 'M154 194 L241 192 L246 220 L265 244 L250 246 L246 270 L218 268 L204 291 L161 264 Z')
    draw(ink, 'M136 221 Q135 132 213 157 Q242 166 248 194 L302 201 Q263 216 198 205 L175 247 Z')
    draw(paper, 'M110 386 Q178 342 239 325 Q308 292 318 343 L302 402 Q222 455 104 444 Z')
    draw(skin, 'M116 360 L142 428 L60 347 L69 308 L99 289 L114 300 L96 330 Z')
    draw(ink, 'M115 362 L127 353 L154 420 L140 425 Z M231 224 L246 219 L242 228 Z')
    c.restore()
    c.strokeStyle = '#726754'
    c.strokeRect(21, 39, 358, 506)
    c.fillStyle = '#696253'
    for (let i = 0; i < 46; i++) c.fillRect(63 + 6 * i, 560, 4, 5)
    grain(c, w, h, 63)
  })
}
