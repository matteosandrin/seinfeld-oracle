import * as T from 'three'
import { group, black, vinyl, finish, box, cylinder, wire, paint, panel, shadow } from './model.js'
import { trinitron } from './trinitron.js'

export const slot = new T.Vector3(0.38, 0.731, -1.831)
export const oracleTitle = 'Seinfeld Oracle'

function logo(ctx) {
  ctx.save()
  ctx.translate(400, 268)
  ctx.beginPath()
  ctx.ellipse(0, 0, 292, 147, -0.15, 0, Math.PI * 2)
  ctx.fillStyle = '#ffdf13'
  ctx.shadowColor = '#091251'
  ctx.shadowOffsetY = 8
  ctx.fill()
  ctx.fillStyle = '#ed0716'
  ctx.shadowColor = '#65091b'
  ctx.shadowOffsetX = 3
  ctx.shadowOffsetY = 4
  const [name, subtitle] = oracleTitle.split(' ')
  for (const [word, size, width, x, y] of [
    [name, 194, 656, -4, 8],
    [subtitle, 116, 340, -15, 109],
  ]) {
    ctx.save()
    ctx.font = `bold ${size}px "Times New Roman", "Liberation Serif", serif`
    ctx.letterSpacing = `-${size * 0.036}px`
    ctx.translate(x, y)
    ctx.scale(width / ctx.measureText(word).width, 1)
    ctx.fillText(word, 0, 0)
    ctx.restore()
  }
  ctx.restore()
}

// Draw the on-screen display directly on the tube's texture.
function titles(ctx, head, sub) {
  ctx.save()
  ctx.clearRect(0, 0, 800, 600)
  ctx.fillStyle = '#fff6de'
  ctx.font = '36px OSD'
  ctx.fillText('CH 05', 610, 90)
  ctx.font = '33px OSD'
  ctx.fillText('SP', 84, 90)
  ctx.fillRect(82, 104, 40, 3)
  ctx.textAlign = 'center'
  if (head === oracleTitle) {
    logo(ctx)
    ctx.fillStyle = '#fff5e6'
    ctx.font = '54px OSD'
    ctx.fillText(sub.toUpperCase(), 400, 516, 642)
  } else {
    ctx.font = '91px Broadcast'
    ctx.fillText(head, 400, head === 'READY' ? 258 : 303, 676)
    ctx.font = '53px OSD'
    ctx.fillText(sub.toUpperCase(), 400, head === 'READY' ? 356 : 403, 678)
  }
  ctx.restore()
}

function decal(g, text, x, y, z, w, h, font) {
  const map = paint(480, 84, (c) => {
    c.fillStyle = '#f5e9cd'
    c.font = font
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(text, 240, 44, 472)
  })
  const m = panel(g, map, x, y, z, w, h)
  m.material.emissiveMap = map
  m.material.emissive.setHex(0x9b9388)
  m.material.transparent = true
  m.material.depthWrite = false
}

function glass(video) {
  const osd = paint(800, 600, () => {})
  const ctx = osd.image.getContext('2d')
  const clip = new T.VideoTexture(video)
  clip.colorSpace = T.SRGBColorSpace
  const uniforms = {
    title: { value: osd },
    movie: { value: clip },
    playing: { value: false },
    aspect: { value: 1 },
    noise: { value: 0 },
    time: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 vUv;
      void main(){
        vUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D title, movie;
      uniform float time, noise, aspect;
      uniform bool playing;
      varying vec2 vUv;
      float rand(vec2 p){return fract(sin(dot(p,vec2(31.57,74.25)))*3741.271);}
      void main(){
        vec2 p=vUv*2.-1.;
        float r=dot(p,p);
        vec2 q=abs(p);
        vec2 uv=vUv;
        float sweep=fract(uv.y+time*1.8);
        float shift=rand(vec2(floor(uv.y*186.),floor(time*24.)));
        uv.x+=(shift-.5)*noise*(.04+.23*step(.84,sweep));
        vec3 color;
        if(playing){
          vec2 coord=(uv-.5)*vec2(max(1.,1./aspect),max(1.,aspect))+.5;
          color=sRGBTransferEOTF(texture2D(movie,coord)).rgb;
          if(any(lessThan(coord,vec2(0.)))||any(greaterThan(coord,vec2(1.))))color=vec3(.002);
        }else{
          color=vec3(.006,.052,.35)*(1.42-.68*r);
          vec4 ink=texture2D(title,uv);
          ink.r=mix(ink.r,texture2D(title,uv+vec2(.003,0.)).r,.42);
          color=mix(color,ink.rgb*.91,ink.a);
        }
        float snow=rand(floor(uv*vec2(560.,330.))+floor(time*30.));
        color=mix(color,vec3(.012+.46*snow*snow),noise*(.52+.45*step(.84,sweep)));
        float line=sin(uv.y*803.);
        color*=1.+(playing?.045:.245)*line;
        color*=1.+(playing?0.:.048)*sin(uv.x*1570.);
        color*=1.-.38*smoothstep(.94,1.,q.x);
        color*=1.-.46*smoothstep(.92,1.,q.y);
        vec2 win=uv+vec2(-.015*p.y*p.y,.015*p.x*p.x);
        float reflection=smoothstep(.49,.73,win.x)*(1.-smoothstep(.8,1.,win.x))*smoothstep(.63,.99,win.y);
        color+=vec3(.13,.22,.39)*reflection*(playing?.025:.25);
        color+=vec3(.003,.004,.011)+vec3(playing?.0015:.009)*snow;
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  })
  function display(head, sub = '') {
    titles(ctx, head, sub)
    osd.needsUpdate = true
  }
  return { material, display, uniforms }
}

function rack(scene) {
  const stand = group(scene, 0.49, 0, -2.05)
  const lacquer = finish(0x24212b, 58, 0x655666)
  const edge = finish(0x464451, 44, 0x8c8992)
  for (const y of [0.783, 0.655]) {
    box(stand, lacquer, 0, y, 0, 0.892, 0.029, 0.518, 0.007)
    box(stand, black, 0, y - 0.01, 0.258, 0.88, 0.003, 0.003)
    box(stand, edge, 0, y + 0.007, 0.259, 0.88, 0.0016, 0.001)
  }
  box(stand, black, 0, 0.49, -0.223, 0.098, 0.55, 0.016)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const x = s * 0.401,
        z = t * 0.195
      cylinder(stand, lacquer, x, 0.46, z, 0.026, 0.616)
      for (const y of [0.631, 0.68, 0.758]) cylinder(stand, edge, x, y, z, 0.028, 0.015)
    }
    wire(
      stand,
      black,
      [
        [s * 0.18, 0.68, -0.15],
        [s * 0.152, 0.52, -0.13],
        [s * 0.078, 0.17, -0.26],
      ],
      0.005,
    )
  }
  shadow(stand, 0, 0.157, 0, 0.91, 0.56)
  shadow(stand, 0, 0.6695, 0.04, 0.66, 0.297)
}

// Sony SLV Hi-Fi transport. Use millimeters relative to the tape path.
function recorder(scene) {
  const vcr = group(scene, slot.x, slot.y, slot.z)
  vcr.scale.setScalar(0.001)
  const trim = finish(0x36353e, 42, 0x655760)
  const button = finish(0x55535b, 46, 0x908489)
  const satin = finish(0x24232b, 28, 0x443d45)
  const metal = finish(0x958c83, 61, 0xbeb8b7)
  for (const x of [-135, 365]) for (const z of [-265, -40]) cylinder(vcr, black, x, -56, z, 22, 11)

  // Leave a full-depth slot behind the hinged dust cover.
  box(vcr, vinyl, 110, -6, -221, 642, 93, 186, 6)
  box(vcr, black, 110, -6, -126, 638, 86, 6)
  box(vcr, satin, -168, -6, -62, 87, 93, 124, 4)
  box(vcr, satin, 277, -6, -62, 308, 93, 124, 4)
  box(vcr, satin, 0, 32, -62, 252, 17, 124, 2)
  box(vcr, satin, 0, -38, -62, 252, 29, 124, 2)
  box(vcr, trim, 110, 40, -151, 643, 6, 302, 3)
  box(vcr, black, 110, -28, 0, 634, 1.6, 2)
  box(vcr, trim, 110, -48, 0, 634, 2, 2)
  const door = group(vcr, 0, 22, 1)
  box(door, trim, 0, -22, 0, 242, 43, 5, 2)
  box(door, satin, 0, -22, 2.5, 234, 37, 1)
  decal(door, 'VIDEO CASSETTE RECORDER', 0, -21, 3.5, 138, 14, 'bold 38px sans-serif')
  decal(door, 'VHS', -98, -22, 3.5, 36, 14, 'italic 78px Broadcast')
  decal(vcr, 'SONY', -168, 20, 1, 69, 18, 'bold 82px serif')
  decal(vcr, 'SLV-799HF', -168, -38, 1, 55, 10, '55px sans-serif')
  decal(vcr, '4 HEAD    Hi-Fi  STEREO', -42, -38, 1, 144, 11, '48px sans-serif')
  const eject = group(vcr, -150, -10, 1)
  eject.userData.action = 'stop'
  box(eject, black, 0, 0, 0, 36, 26, 4, 2)
  box(eject, button, 0, 0, 2, 31, 22, 4, 2)
  for (let i = 0; i < 4; i++) box(eject, 0xefe4d8, 0, 6 - i * 2, 4.5, 3 + i * 4, 2, 1)
  box(eject, 0xefe4d8, 0, -5, 4.5, 15, 3, 1)
  const disc = (x, y, z, r, mat) => {
    cylinder(vcr, mat, x, y, z, r, 4).rotation.x = Math.PI / 2
  }
  disc(-189, -10, 1, 13, black)
  disc(-189, -10, 4, 10, button)
  disc(-189, -10, 7, 3, new T.MeshBasicMaterial({ color: 0x93ff91 }))
  for (const [i, color] of [0xe3ac2a, 0xeae0cb, 0xcd3d2a].entries()) {
    const x = 65 + i * 21
    disc(x, -38, 1, 8, metal)
    disc(x, -38, 4, 6.5, color)
    disc(x, -38, 6, 3.4, black)
  }

  box(vcr, black, 225, 4, 1, 192, 58, 6, 3)
  const clock = paint(300, 90, () => {})
  panel(vcr, clock, 225, 4, 4.3, 160, 48, true)
  const controls = ['REW', 'PLAY', 'FF', 'STOP', 'PAUSE', 'REC']
  for (const [i, label] of controls.entries()) {
    const x = 148 + 32 * i
    box(vcr, black, x, -38, 1, 32, 17, 4, 1)
    box(vcr, i === 5 ? 0x972f27 : button, x, -38, 4, 29, 14, 6, 2)
    decal(vcr, label, x, -38, 7.5, 24, 8, '63px sans-serif')
  }
  disc(375, 0, 1, 37, black)
  disc(375, 0, 4, 34, metal)
  disc(375, 0, 6, 32, trim)
  disc(375, 0, 8, 24, black)
  disc(375, 0, 10, 21, button)
  disc(387, 0, 11, 5, trim)
  box(vcr, 0xf4e9d5, 375, 28, 9, 2, 7, 1)
  decal(vcr, 'JOG / SHUTTLE', 375, -41, 1, 74, 9, '40px sans-serif')
  let last
  function tick() {
    const now = new Date()
    const text = (now.getHours() % 12 || 12) + ':' + String(now.getMinutes()).padStart(2, '0')
    const minute = now.getHours() * 60 + now.getMinutes()
    if (minute === last) return
    last = minute
    const c = clock.image.getContext('2d')
    c.shadowBlur = 0
    c.fillStyle = '#090c0b'
    c.fillRect(0, 0, 300, 90)
    c.fillStyle = '#72cdb6'
    c.font = '18px OSD'
    c.fillText(now.getHours() < 12 ? 'AM' : 'PM', 265, 32)
    c.fillText('SP', 265, 71)
    c.fillStyle = '#acffeb'
    c.shadowColor = '#3fe9f5'
    c.shadowBlur = 9
    const bars = [
      [0, 0, 32, 5],
      [31, 3, 5, 28],
      [31, 35, 5, 28],
      [0, 62, 32, 5],
      [-3, 35, 5, 28],
      [-3, 3, 5, 28],
      [0, 31, 32, 5],
    ]
    c.save()
    c.transform(1, 0, -0.1, 1, 19 + 52 * (5 - text.length), 11)
    for (const digit of text) {
      if (digit === ':') {
        c.fillRect(3, 18, 6, 6)
        c.fillRect(3, 41, 6, 6)
        c.translate(31, 0)
        continue
      }
      const mask = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111][digit]
      bars.forEach((rect, i) => {
        if (mask & (1 << i)) c.fillRect(...rect)
      })
      c.translate(53, 0)
    }
    c.restore()
    clock.needsUpdate = true
  }
  return { vcr, door, tick }
}

export function deck(scene, video) {
  const { material, display, uniforms } = glass(video)
  const tv = trinitron(scene, material)

  rack(scene)
  const { vcr, door, tick } = recorder(scene)
  tick()
  tv.userData.action = 'screen'
  vcr.userData.action = 'screen'
  return { display, uniforms, door, tick, tv, vcr }
}
