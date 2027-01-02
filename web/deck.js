import * as T from 'three'
import { group, black, vinyl, finish, box, cylinder, paint, panel } from './model.js'
import { screen, trinitron } from './trinitron.js'
import { drawSearch, scrubber } from './scrub.js'

export const slot = new T.Vector3(screen.x - 0.0913, 0.2075 + 0.0615 * 0.83, 0.234)
export const oracleTitle = 'Seinfeld Oracle'

export function logo(ctx) {
  ctx.save()
  ctx.textAlign = 'center'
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
  let lastCaption
  const clip = new T.VideoTexture(video)
  clip.colorSpace = T.SRGBColorSpace
  const uniforms = {
    title: { value: osd },
    movie: { value: clip },
    preview: { value: paint(320, 480, () => {}) },
    searching: { value: false },
    hasPreview: { value: false },
    playing: { value: false },
    aspect: { value: 1 },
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
      uniform sampler2D title, movie, preview;
      uniform float time, aspect;
      uniform bool playing, searching, hasPreview;
      varying vec2 vUv;
      float rand(vec2 p){return fract(sin(dot(p,vec2(31.57,74.25)))*3741.271);}
      vec3 fastForward(vec2 uv){
        // The video heads read different fields on each side of a tracking band.
        float field=floor(time*24.);
        float row=floor(uv.y*420.);
        float drift=time*1.06+.04*sin(time*3.);
        float head=sin((uv.y*2.35+drift)*3.14159);
        float skew=rand(vec2(row,field))-.5;
        float band=1.-smoothstep(.01,.21+.10*skew,abs(head));
        float x=uv.x+.0018*sin(uv.y*23.+time*9.)+band*(.034+skew*.12);
        float y=clamp(uv.y+.004*sign(head)+skew*.013*band,.003,.997);
        vec2 pos=vec2(x,(y+step(0.,head))*.5);
        vec3 shot=texture2D(preview,pos).rgb;
        float luma=dot(shot,vec3(.299,.587,.114));
        vec3 bleed=texture2D(preview,pos-vec2(.008+.018*band,0.)).rgb;
        vec3 chroma=bleed-vec3(dot(bleed,vec3(.299,.587,.114)));
        vec3 picture=vec3(luma)+chroma*(.76-.65*band);
        float streak=sin(uv.x*(33.+44.*skew)+skew*135.)*.5+.5;
        return max(vec3(0.),picture)*.74+band*(.018+.46*streak*streak);
      }
      void main(){
        vec2 p=vUv*2.-1.;
        float r=dot(p,p);
        vec2 q=abs(p);
        vec2 uv=vUv;
        vec3 color;
        if(playing){
          vec2 coord=(uv-.5)*vec2(max(1.,1./aspect),max(1.,aspect))+.5;
          color=sRGBTransferEOTF(texture2D(movie,coord)).rgb;
          if(any(lessThan(coord,vec2(0.)))||any(greaterThan(coord,vec2(1.))))color=vec3(.002);
        }else{
          color=vec3(.006,.052,.35)*(1.42-.68*r);
          if(searching && hasPreview)color=fastForward(uv);
        }
        vec4 ink=texture2D(title,uv);
        ink.r=mix(ink.r,texture2D(title,uv+vec2(.003,0.)).r,.42);
        color=mix(color,ink.rgb*.91,ink.a);
        float line=sin(uv.y*803.)*(1.-smoothstep(1.5,3.14,fwidth(uv.y)*803.));
        color*=1.+(playing?.045:.245)*line;
        color*=1.+(playing?0.:.048)*sin(uv.x*1570.)*(1.-smoothstep(1.5,3.14,fwidth(uv.x)*1570.));
        color*=1.-.38*smoothstep(.94,1.,q.x);
        color*=1.-.46*smoothstep(.92,1.,q.y);
        vec2 win=uv+vec2(-.015*p.y*p.y,.015*p.x*p.x);
        float reflection=smoothstep(.49,.73,win.x)*(1.-smoothstep(.8,1.,win.x))*smoothstep(.63,.99,win.y);
        color+=vec3(.13,.22,.39)*reflection*(playing?.025:.25);
        color+=vec3(.003,.004,.011);
        if(!searching)color+=vec3(playing?.0015:.009)*rand(floor(uv*vec2(560.,330.)));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  })
  function display(head, sub = '') {
    lastCaption = undefined
    uniforms.searching.value = false
    titles(ctx, head, sub)
    osd.needsUpdate = true
  }
  function caption(cues = []) {
    const time = video.currentTime
    const cue = cues.find(({ start, end }) => start <= time && time < end) ?? null
    if (lastCaption === cue) return
    lastCaption = cue
    ctx.clearRect(0, 0, 800, 600)
    if (cue) {
      ctx.save()
      ctx.font = '36px VCR, monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      cue.lines.forEach((line, i) => {
        const text = line.toUpperCase()
        const width = Math.min(680, ctx.measureText(text).width) + 22
        const y = 516 - (cue.lines.length - 1 - i) * 42
        ctx.fillStyle = '#030308'
        ctx.fillRect(400 - width / 2, y - 21, width, 43)
        ctx.fillStyle = '#fffef6'
        ctx.fillText(text, 400, y, 680)
      })
      ctx.restore()
    }
    osd.needsUpdate = true
  }
  function search(question, hint) {
    uniforms.searching.value = true
    drawSearch(ctx, question, hint)
    osd.needsUpdate = true
    const scrub = scrubber(uniforms.preview.value)
    return (time, reduced) => {
      uniforms.time.value = reduced ? 0 : time
      uniforms.hasPreview.value = !reduced && scrub(time)
    }
  }
  return { material, display, search, caption, uniforms }
}

// Sony SLV Hi-Fi transport. Use millimeters relative to the tape path.
function recorder(scene) {
  const vcr = group(scene, slot.x, slot.y, slot.z)
  vcr.scale.setScalar(0.00083)
  const trim = finish(0x36353e, 42, 0x655760)
  const button = finish(0x55535b, 46, 0x908489)
  const satin = finish(0x24232b, 28, 0x443d45)
  const metal = finish(0x958c83, 61, 0xbeb8b7)
  for (const x of [-135, 365]) for (const z of [-265, -40]) cylinder(vcr, black, x, -56, z, 22, 11)

  // Leave a full-depth slot behind the hinged dust cover.
  box(vcr, vinyl, 110, -6, -236, 642, 93, 156, 6)
  box(vcr, black, 110, -6, -155, 638, 86, 6)
  box(vcr, satin, -168, -6, -76, 87, 93, 152, 4)
  box(vcr, satin, 277, -6, -76, 308, 93, 152, 4)
  box(vcr, satin, 0, 32, -76, 252, 17, 152, 2)
  box(vcr, satin, 0, -38, -76, 252, 29, 152, 2)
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
  const { material, display, search, caption, uniforms } = glass(video)
  const tv = trinitron(scene, material)

  const { vcr, door, tick } = recorder(scene)
  tick()
  tv.userData.action = 'screen'
  vcr.userData.action = 'screen'
  return { display, search, caption, uniforms, door, tick, tv, vcr }
}
