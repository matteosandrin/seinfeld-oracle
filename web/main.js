import { lens } from './lens.js'
import { read, save, loadClip } from './library.js'
import { enable, sound } from './audio.js'
import * as T from 'three'
import { apartment, lighting } from './apartment.js'
import { screen, screenWidth } from './trinitron.js'
import { slot, deck, oracleTitle } from './deck.js'
import { home, stack, step, cassette } from './tape.js'

const main = document.querySelector('main')
const input = document.querySelector('#question')
const guide = document.querySelector('#guide')
const soundButton = document.querySelector('#sound')
const lights = document.querySelector('#lights')
const message = document.querySelector('#message')
const controls = document.querySelector('#controls')
const video = document.createElement('video')
video.playsInline = true
video.preload = 'auto'
const scene = new T.Scene()
scene.background = new T.Color(0x1c141d)
const camera = new T.PerspectiveCamera(42.61, 1, 0.015, 20)
const loading = document.querySelector('#loading')
let renderer
try {
  renderer = new T.WebGLRenderer({ powerPreference: 'high-performance' })
} catch {
  loading.innerHTML = 'WebGL 2 unavailable. <a href="/debug">Open the classic Oracle</a>'
  throw new Error('WebGL 2 required')
}
const canvas = renderer.domElement
canvas.setAttribute('aria-label', `${oracleTitle}. Type a question, or choose a previous tape.`)
main.prepend(canvas)
await Promise.all(['OSD', 'Marker', 'Broadcast'].map((font) => document.fonts.load('40px ' + font)))
renderer.shadowMap.enabled = true
renderer.shadowMap.autoUpdate = false
renderer.shadowMap.type = T.PCFShadowMap
const renderScene = lens(renderer, camera)
const { remote, pen, lamp, light } = apartment(scene)
const spill = lighting(scene)
const deck3d = deck(scene, video)
const tape = cassette(scene)

const { display, uniforms, door } = deck3d
const historyTapes = Array.from({ length: 3 }, () => cassette(scene))
const recordings = read()
recordings.forEach((record, i) => {
  record.number ??= recordings.length - i
})
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const touch = matchMedia('(pointer: coarse)')
const eye = new T.Vector3()
const rest = home.clone()
const pile = stack.clone()
const held = new T.Vector3()
const front = slot.clone().add(new T.Vector3(0, 0, 0.07))
const inside = slot.clone().add(new T.Vector3(0, 0, -0.063))
const scale = T.MathUtils.lerp
const clamp = (x) => Math.max(0, Math.min(1, x))
const ease = (t) => t * t * (3 - 2 * t)
let phase = 'idle',
  page = 0,
  current = null,
  replay = false,
  operation
let w,
  h,
  frustum,
  offset,
  horizon,
  restScale,
  holdScale,
  zoom = 0
let dirty = true,
  selected = -1,
  activeTween = null,
  noticeTimer,
  phaseStart = 0
const ray = new T.Raycaster()

function setPhase(value) {
  renderer.shadowMap.needsUpdate = true
  phase = value
  phaseStart = performance.now()
  canvas.dataset.state = value
  input.disabled = !['idle', 'writing'].includes(value)
  controls.hidden = true
  controls.replaceChildren()
  document.querySelector('#choices').replaceChildren()
  selected = -1
  canvas.style.cursor = 'default'
  notify()
  dirty = true
}

function notify(text = '', time = 2200) {
  clearTimeout(noticeTimer)
  message.textContent = text
  if (text && time) noticeTimer = setTimeout(() => (message.textContent = ''), time)
}

function buttons(items) {
  controls.hidden = false
  for (const [text, action] of items) {
    const b = document.createElement('button')
    b.textContent = text
    b.onclick = action
    controls.append(b)
  }
}

function pose(obj, pos, size, tilt = 0, angle = 0) {
  obj.position.copy(pos)
  obj.scale.setScalar(size)
  obj.rotation.set(tilt, angle, 0)
}

function stackPose(t, i) {
  pose(t.obj, pile, 0.716, 0, [-0.065, 0.043, -0.024][i])
  const count = Math.min(historyTapes.length, recordings.length - page)
  t.obj.position.y += step * (count - 1 - i)
}

function showPile() {
  historyTapes.forEach((t, i) => {
    const rec = recordings[page + i]
    t.obj.visible = !!rec
    if (!rec) return
    t.mark(rec.question, null, rec.number)
    if (phase === 'archive') {
      const d = 0.34
      const size = Math.min(1.18, (((frustum * d * w) / h) * 0.692) / 0.21)
      const row = Math.max(size * 0.038, 0.085 * frustum * d)
      const mid = w / h < 0.85 ? 0.616 : 0.478
      pose(
        t.obj,
        new T.Vector3(eye.x + offset * d, eye.y + (horizon - mid) * frustum * d + (1 - i) * row, -d),
        size,
        -0.156,
      )
    } else stackPose(t, i)
  })
  dirty = true
}

function restPose() {
  pose(tape.obj, rest, restScale)
  tape.obj.visible = true
}

function holdPose() {
  pose(tape.obj, held, holdScale, 1.34, -0.028)
  tape.obj.rotation.z = 0.052
}

function resize() {
  w = innerWidth
  h = innerHeight
  renderer.shadowMap.needsUpdate = true
  const ar = w / h
  // Shift the viewing frustum to keep vertical edges straight on narrow screens.
  const narrow = clamp((1.7 - ar) / 1.22)
  frustum = Math.max(0.845 + 0.155 * narrow, 0.51 / ar)
  horizon = 0.382 + 0.048 * narrow
  offset = narrow * 0.35
  eye.set(-offset * 0.428, 0.94, 0)
  rest.z = home.z + 0.055 * narrow
  rest.x = eye.x - offset * rest.z
  restScale = Math.min(1, (frustum * ar * (-rest.z - 0.057) * 0.878) / 0.21)
  pile.x = Math.min(stack.x, eye.x + (offset + frustum * ar * 0.46) * 0.59 - 0.081)
  pile.z = stack.z + 0.03 * narrow
  remote.visible = ar > 1.22
  pen.visible = ar > 1.22
  if (ar < 0.85) {
    pile.x = eye.x + offset * 0.58 - 0.012
    rest.x -= 0.007
  }
  const d = 0.34
  const inputY = ar < 0.85 ? Math.min(0.59, (0.66 * (window.visualViewport?.height || h)) / h) : 0.596
  // Center the near face of the tilted cassette in the shifted view.
  held.set(eye.x + offset * (d - 0.013), eye.y + (horizon - inputY) * frustum * d, -d)
  holdScale = Math.min(1.23, (ar * frustum * d * 0.876) / 0.21)
  renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(2700000 / (w * h))))
  renderer.setSize(w, h, false)
  if (!activeTween) {
    if (phase === 'idle') restPose()
    if (phase === 'writing') holdPose()
    showPile()
  }
  dirty = true
}

function frameCamera() {
  const distance = (screenWidth * Math.max(0.91, (1.11 * h) / w)) / frustum
  camera.position.copy(eye)
  camera.position.lerp(new T.Vector3(screen.x, screen.y - 0.006, screen.z + distance), zoom)
  camera.fov = (2 * Math.atan(frustum / 2) * 180) / Math.PI
  camera.setViewOffset(w, h, ((offset * h) / frustum) * (1 - zoom), (0.5 - horizon) * h * (1 - zoom), w, h)
}

function animate(duration, fn) {
  const start = performance.now()
  return new Promise((resolve) => {
    activeTween = (now) => {
      const t = reduced.matches ? 1 : clamp((now - start) / duration)
      fn(t)
      if (t === 1) {
        activeTween = null
        resolve()
      }
    }
  })
}

function glide(obj, end, size, tilt = 0, arc = 0, angle = 0) {
  const from = obj.position.clone(),
    s = obj.scale.x,
    r = obj.rotation.clone()
  return (t) => {
    const u = ease(t)
    obj.position.lerpVectors(from, end, u)
    obj.position.y += Math.sin(u * Math.PI) * arc
    obj.scale.setScalar(scale(s, size, u))
    obj.rotation.set(scale(r.x, tilt, u), scale(r.y, angle, u), r.z * (1 - u))
  }
}

function render(now) {
  requestAnimationFrame(render)
  if (activeTween) {
    renderer.shadowMap.needsUpdate = true
    activeTween(now)
    dirty = true
  }
  if (phase === 'playing' && (!video.requestVideoFrameCallback || video.currentTime === 0)) dirty = true
  if (phase === 'looking' && (now - lastNoise > 65 || lastTick < 0)) {
    lastNoise = now
    uniforms.time.value = now / 1000
    const t = (now - phaseStart) / 1000
    uniforms.noise.value = reduced.matches ? 0 : 0.033 + 0.8 * clamp(1 - t * 3)
    if (Math.floor(t * 2) !== lastTick) {
      lastTick = Math.floor(t * 2)
      display('SEARCH' + '.'.repeat(lastTick % 4), 'Eject to cancel')
    }
    dirty = true
  }
  if (!dirty) return
  tape.ground()
  historyTapes.forEach((t) => t.ground())
  frameCamera()
  renderScene(scene, zoom, phase === 'writing' || phase === 'archive')
  dirty = false
}
let lastTick = -1,
  lastNoise = 0
if (video.requestVideoFrameCallback) {
  video.requestVideoFrameCallback(function refresh() {
    dirty = true
    video.requestVideoFrameCallback(refresh)
  })
}

function idle() {
  activeTween = null
  setPhase('idle')
  page = 0
  restPose()
  tape.mark(input.value, null, recordings.length + 1)
  showPile()
  display(oracleTitle, touch.matches ? 'Tap the label' : 'Type a question')
}

function write() {
  if (phase !== 'idle') return
  setPhase('writing')
  notify()
  display('READY', touch.matches ? 'Tap TV to play' : 'ENTER TO PLAY')
  input.focus({ preventScroll: true })
  updateText()
  const move = glide(tape.obj, held, holdScale, 1.34, 0.018, -0.028)
  animate(222, (t) => {
    move(t)
    tape.obj.rotation.z = 0.052 * ease(t)
  }).then(holdPose)
}

function updateText() {
  if (phase !== 'writing') return
  tape.mark(input.value, input.selectionStart, recordings.length + 1)
  dirty = true
}

function archive(start = 0) {
  if (phase !== 'idle' && phase !== 'archive') return
  activeTween = null
  const opening = phase === 'idle'
  page = start
  setPhase('archive')
  tape.obj.visible = false
  showPile()
  if (opening) {
    const moves = historyTapes.map((t, i) => {
      const dest = t.obj.position.clone()
      const size = t.obj.scale.x
      stackPose(t, i)
      return glide(t.obj, dest, size, -0.156, 0.024)
    })
    animate(204, (t) => moves.forEach((move) => move(t)))
  }
  display('TAPE LIBRARY', 'Pick a tape')
  for (const [i, entry] of recordings.slice(page, page + 3).entries()) {
    const b = document.createElement('button')
    b.textContent = 'Play ' + entry.question
    b.onclick = () => submit(i)
    b.onfocus = () => notify(entry.question, 0)
    document.querySelector('#choices').append(b)
  }
  const items = []
  if (page > 0) items.push(['Newer', () => archive(page - 3)])
  items.push(['Back', idle])
  if (page + 3 < recordings.length) items.push(['Older', () => archive(page + 3)])
  buttons(items)
  notify()
}

function toggleSound() {
  video.muted = !video.muted
  soundButton.setAttribute('aria-pressed', String(video.muted))
  soundButton.querySelector('span').textContent = video.muted ? 'Sound off' : 'Sound on'
  notify(video.muted ? 'Sound off' : 'Sound on', 1050)
  if (phase === 'paused') pauseMenu()
}

function pauseMenu() {
  setPhase('paused')
  if (!uniforms.playing.value) display('PRESS PLAY', 'Tap the TV')
  buttons([
    ['Play', play],
    [video.muted ? 'Unmute' : 'Mute', toggleSound],
    ['Eject', stop],
  ])
}

async function play() {
  if (!['paused', 'tuning'].includes(phase)) return
  const id = operation
  try {
    await video.play()
    if (id !== operation) return
    uniforms.aspect.value = video.videoWidth / video.videoHeight / (4 / 3)
    uniforms.playing.value = true
    spill.intensity = 0.24
    setPhase('playing')
  } catch {
    if (id === operation) pauseMenu()
  }
}

function pause() {
  video.pause()
  pauseMenu()
}

async function ready(url, signal) {
  // A local blob lets mobile players seek without byte ranges on the Python server.
  const response = await fetch(url, { signal })
  if (!response.ok) throw Error('Clip unavailable')
  const file = await response.blob()
  signal.throwIfAborted()
  return new Promise((resolve, reject) => {
    video.onloadedmetadata = resolve
    video.onerror = () => reject(Error('Clip unavailable'))
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    URL.revokeObjectURL(video.src)
    video.src = URL.createObjectURL(file)
    video.load()
  })
}

async function fetchVideo(record, signal) {
  const cached = !!record.url
  try {
    await ready(await loadClip(record, signal), signal)
  } catch (e) {
    if (!cached || signal.aborted) throw e
    delete record.url
    await ready(await loadClip(record, signal), signal)
  }
}

async function submit(index = -1) {
  if (!['writing', 'idle', 'archive'].includes(phase)) return
  if (index < 0 && !input.value.trim()) {
    write()
    input.focus()
    return
  }
  enable()
  notify()
  replay = index >= 0
  current = replay ? recordings[page + index] : { question: input.value.trim(), number: recordings.length + 1 }
  if (replay) {
    const previous = historyTapes[index].obj
    tape.obj.visible = true
    pose(tape.obj, previous.position, previous.scale.x, previous.rotation.x, previous.rotation.y)
    previous.visible = false
  }
  tape.mark(current.question, null, current.number)
  setPhase('inserting')
  input.blur()
  const id = new AbortController()
  operation = id
  const result = fetchVideo(current, id.signal).then(
    () => null,
    (err) => err,
  )
  display('LOAD', 'SP')
  if (replay) {
    historyTapes.forEach(stackPose)
    for (let i = 0; i < index; i++) historyTapes[i].obj.position.y -= step
  }
  const lift = glide(tape.obj, front, 1, 0, 0.162)
  await animate(404, (t) => {
    lift(t)
    door.rotation.x = clamp((t - 0.8) * 5) * 1.43
  })
  sound('load', video.muted)
  await animate(216, glide(tape.obj, inside, 1))
  tape.obj.visible = false
  door.rotation.x = 0
  sound('static', video.muted)
  setPhase('looking')
  display('SEARCH', 'Eject to cancel')
  lastTick = -1
  const error = await result
  if (id !== operation) return
  if (error) {
    console.error(oracleTitle, error)
    await eject(false)
    display('NO SIGNAL', 'Try again')
    notify('Could not load the answer. Check the server or try another tape.', 4200)
    return
  }
  setPhase('tuning')
  display('PLAY', 'SP')
  await animate(296, (t) => {
    zoom = ease(t)
    uniforms.time.value = performance.now() / 1000
    uniforms.noise.value = reduced.matches ? 0 : 0.72 * (1 - t)
  })
  await play()
}

async function eject(keep) {
  if (phase === 'ejecting') return
  setPhase('ejecting')
  operation?.abort()
  operation = null
  video.pause()
  video.onloadedmetadata = video.onerror = null
  URL.revokeObjectURL(video.src)
  video.removeAttribute('src')
  video.load()
  spill.intensity = 0.44
  uniforms.playing.value = false
  uniforms.noise.value = 0
  display('EJECT')
  const z = zoom
  const recorded = keep && !replay
  if (recorded) {
    recordings.unshift(current)
    input.value = ''
  } else if (keep && replay) {
    recordings.splice(recordings.indexOf(current), 1)
    recordings.unshift(current)
  }
  const failedToSave = keep && !save(recordings)
  const target = recordings.indexOf(current)
  page = 0
  showPile()
  if (target >= 0 && target < 3) {
    historyTapes[target].obj.visible = false
    for (let i = 0; i < target; i++) historyTapes[i].obj.position.y -= step
  }
  tape.obj.visible = true
  pose(tape.obj, inside, 1)
  door.rotation.x = 1.43
  sound('eject', video.muted)
  const out = glide(tape.obj, front, 1)
  await animate(236, (t) => {
    zoom = z * (1 - ease(t))
    out(t)
  })
  door.rotation.x = 0
  // Return each played tape to the top of the stack.
  const dst = historyTapes[target]?.obj.position ?? rest
  await animate(346, glide(tape.obj, dst, target < 0 ? restScale : 0.716, 0, 0.166, -0.065))
  sound('drop', video.muted)
  if (target >= 0) {
    showPile()
    tape.mark(input.value, null, recordings.length + 1)
    restPose()
    tape.obj.position.z += 0.24
    await animate(172, glide(tape.obj, rest, restScale))
  }
  idle()
  if (failedToSave) notify('Browser storage unavailable. Tapes will last until reload.')
}

function stop() {
  if (phase === 'playing' || phase === 'paused') eject(true)
  if (phase === 'looking') eject(false)
  if (phase === 'archive' || phase === 'writing') {
    activeTween = null
    input.blur()
    idle()
  }
}

function pick(e) {
  const x = e.clientX / w,
    y = e.clientY / h
  ray.setFromCamera(new T.Vector2(x * 2 - 1, 1 - y * 2), camera)
  const targets = [deck3d.tv, deck3d.vcr, lamp]
  if (remote.visible) targets.push(remote)
  if (tape.obj.visible) targets.push(tape.obj)
  for (const t of historyTapes) if (t.obj.visible) targets.push(t.obj)
  const hit = ray.intersectObjects(targets, true)[0]
  let node = hit?.object
  while (node && !node.userData.action) node = node.parent
  return node?.userData.action
}
tape.obj.userData.action = 'write'
historyTapes.forEach((t, i) => (t.obj.userData.action = 'tape' + i))

canvas.onpointermove = (e) => {
  if (e.pointerType !== 'mouse') return
  const action = pick(e)
  canvas.style.cursor = action === 'write' ? 'text' : action ? 'pointer' : 'default'
  const i = action?.startsWith('tape') ? Number(action.slice(-1)) : -1
  if (i !== selected && ['archive', 'idle'].includes(phase)) {
    selected = i
    if (i >= 0) {
      const rec = recordings[page + i]
      notify(phase === 'archive' ? rec.question + '  ·  ' + rec.hit.episode : 'Browse tapes', 0)
    } else notify()
  }
  if (phase === 'idle' && action === 'sound') notify(video.muted ? 'Unmute' : 'Mute', 750)
}
canvas.onpointerleave = () => {
  if (selected !== -1) notify()
  selected = -1
}
canvas.onclick = (e) => {
  enable()
  const action = pick(e)
  if (action === 'lamp' && phase === 'idle') return toggleLamp()
  if (action === 'sound' && phase !== 'archive') return toggleSound()
  if (phase === 'playing') return pause()
  if (phase === 'paused') return play()
  if (phase === 'looking' && (action === 'stop' || action === 'screen')) return stop()
  if (action?.startsWith('tape') && phase !== 'writing') {
    if (phase === 'idle') archive()
    else if (phase === 'archive') submit(Number(action.slice(-1)))
    return
  }
  if (phase === 'archive') return idle()
  if (phase === 'writing') {
    if (action === 'screen' || action === 'stop') return submit()
    if (action === 'write') return input.focus()
    return stop()
  }
  if (action === 'write' || action === 'screen') write()
}
input.onfocus = write
input.oninput = updateText
input.onbeforeinput = (e) => {
  if (e.inputType === 'insertLineBreak') {
    e.preventDefault()
    submit()
  }
}
input.onselectionchange = updateText
document.querySelector('#browse').onclick = () => archive()
soundButton.onclick = toggleSound
lights.onclick = toggleLamp
document.querySelector('#ask').onclick = write
document.querySelector('#help').onclick = () => guide.showModal()
guide.onclick = (e) => {
  if (e.target === guide) guide.close()
}
function toggleLamp() {
  const on = lights.getAttribute('aria-pressed') !== 'true'
  lights.setAttribute('aria-pressed', String(on))
  lights.querySelector('span').textContent = on ? 'Lamp on' : 'Lamp off'
  light(on)
  dirty = true
}
document.onpaste = (e) => {
  if (phase !== 'idle' || guide.open) return
  const text = e.clipboardData.getData('text/plain')
  if (!text) return
  e.preventDefault()
  write()
  input.value = text.slice(0, input.maxLength)
  updateText()
}
document.onkeydown = (e) => {
  if (guide.open) return
  if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
  if (e.key === 'Escape') return stop()
  if (e.target.tagName === 'BUTTON' && ['Enter', ' '].includes(e.key)) return
  if (phase === 'idle' && e.key === 'ArrowUp') return archive()
  if (phase === 'idle' && e.key.length === 1) {
    write()
    return
  }
  if (phase === 'archive' && e.key === 'ArrowLeft' && page > 0) return archive(page - 3)
  if (phase === 'archive' && e.key === 'ArrowRight' && page + 3 < recordings.length) return archive(page + 3)
  if (phase === 'archive' && /^[123]$/.test(e.key)) {
    const i = Number(e.key) - 1
    if (recordings[page + i]) submit(i)
    return
  }
  if (e.key === 'Enter' || (e.key === ' ' && phase !== 'writing')) {
    e.preventDefault()
    if (phase === 'playing') pause()
    else if (phase === 'paused') play()
    else if (phase === 'writing' || phase === 'idle') submit()
  }
}
video.onended = () => {
  if (phase === 'playing') eject(true)
}
window.onresize = resize
window.visualViewport?.addEventListener('resize', resize)
setInterval(() => {
  deck3d.tick()
  dirty = true
}, 10000)
resize()
idle()
loading.remove()
requestAnimationFrame(render)
