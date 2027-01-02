import { lens } from './lens.js'
import { read, save, loadClip } from './library.js'
import { preloadPreviews } from './scrub.js'
import { enable, sound } from './audio.js'
import * as T from 'three'
import { apartment } from './apartment.js'
import { screen, screenWidth } from './trinitron.js'
import { slot, deck, logo, oracleTitle } from './deck.js'
import { home, stack, tapeScale, step, spineDepth, cassette } from './tape.js'

const main = document.querySelector('main')
const enter = document.querySelector('#enter')
const title = enter.querySelector('canvas').getContext('2d')
title.scale(2, 2)
title.translate(0, -68)
logo(title)
const input = document.querySelector('#question')
const guide = document.querySelector('#guide')
const backToTV = document.querySelector('#back-to-tv')
const soundButton = document.querySelector('#sound')
const message = document.querySelector('#message')
const controls = document.querySelector('#controls')
const video = document.createElement('video')
video.playsInline = true
video.preload = 'auto'
const scene = new T.Scene()
scene.background = new T.Color(0x070710)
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
renderer.shadowMap.enabled = true
renderer.shadowMap.autoUpdate = false
renderer.shadowMap.type = T.PCFShadowMap
const renderScene = lens(renderer, camera)
const { remote, eye, set, spill, key, model } = await apartment(scene, renderer).catch(
  (error) => {
    loading.innerHTML = 'Apartment unavailable. <a href="/debug">Open the classic Oracle</a>'
    throw error
  },
)
const deck3d = deck(scene, video)
const tape = cassette(scene)

const { display, uniforms, door } = deck3d
const stackAngles = [-0.065, 0.043, -0.024]
const maxColumns = 3
const maxRows = 5
const historyTapes = []
const recordings = read()
recordings.forEach((record, i) => {
  record.number ??= recordings.length - i
})
// Restore recording order for libraries that moved replayed tapes to the top.
recordings.sort((a, b) => b.number - a.number)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const touch = matchMedia('(pointer: coarse)')
// Shift the frame down to include the table and keep the TV face square.
const viewDrop = 0.4
const held = new T.Vector3()
const front = slot.clone().add(new T.Vector3(0, 0, 0.07))
const inside = slot.clone().add(new T.Vector3(0, 0, -0.063))
const scale = T.MathUtils.lerp
const clamp = (x) => Math.max(0, Math.min(1, x))
const ease = (t) => t * t * (3 - 2 * t)
let phase = 'entrance',
  approach = 0,
  page = 0,
  current = null,
  replay = false,
  operation
let w,
  h,
  pageSize,
  frustum,
  closeFrustum,
  handDepth,
  holdTilt,
  holdScale,
  zoom = 0
let dirty = true,
  selected = -1,
  activeTween = null,
  noticeTimer,
  phaseStart = 0
const ray = new T.Raycaster()
let yaw = 0,
  pitch = 0,
  drag = null,
  dragged = false

function setPhase(value) {
  if (phase === 'idle') {
    drag = null
    yaw = pitch = 0
    backToTV.hidden = true
  }
  phase = value
  phaseStart = performance.now()
  canvas.dataset.state = value
  input.disabled = !['idle', 'writing'].includes(value)
  controls.hidden = true
  controls.replaceChildren()
  document.querySelector('#choices').replaceChildren()
  selected = -1
  canvas.style.cursor = ''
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
  obj.rotation.set(tilt, angle, 0, 'YXZ')
}

function stackPose(t, i) {
  pose(t.obj, stack, tapeScale, 0, stackAngles[i])
  const count = Math.min(stackAngles.length, recordings.length)
  t.obj.position.y += step * (count - 1 - i)
}

function inHand(depth, y) {
  return new T.Vector3(0, y - viewDrop * depth, -depth).add(eye)
}

function showTapes(start, limit) {
  const count = Math.min(limit, recordings.length - start)
  while (historyTapes.length < count) {
    const t = cassette(scene)
    t.obj.userData.action = { tape: historyTapes.length }
    historyTapes.push(t)
  }
  historyTapes.forEach((t, i) => {
    t.obj.visible = i < count
    if (!t.obj.visible) return
    const rec = recordings[start + i]
    t.mark(rec.question, null, rec.number)
  })
  dirty = true
  return historyTapes.slice(0, count)
}

function showPile(exclude = -1) {
  const pile = showTapes(0, stackAngles.length)
  pile.forEach(stackPose)
  if (!pile[exclude]) return
  pile[exclude].obj.visible = false
  for (let i = 0; i < exclude; i++) pile[i].obj.position.y -= step
}

function arrangeArchive(duration = 0, opening = false) {
  const count = Math.min(pageSize, recordings.length - page)
  if (!count) return
  const columns = Math.min(pageSize / maxRows, Math.ceil(count / (w > h ? 3 : maxRows)))
  const rows = Math.ceil(count / columns)
  const height = frustum * handDepth
  const width = height * Math.min(0.45, (w / h) * Math.min(0.6, 0.76 / columns))
  const size = width / 0.21
  const spacing = Math.max(width * 0.24, height * 0.055)
  // Curve the rows around a horizontal axis behind the middle spine.
  const middle = inHand(handDepth, 0)
  const radius = (middle.z - screen.z) * 0.42
  const outward = eye.clone().sub(middle).normalize()
  const arcCenter = middle.clone().addScaledVector(outward, -radius)
  const up = new T.Vector3(0, outward.z, -outward.y)
  const moves = []
  for (let i = 0; i < count; i++) {
    const { obj } = historyTapes[i]
    const row = Math.floor(i / columns)
    const across = Math.min(columns, count - row * columns)
    const x = ((i % columns) - (across - 1) / 2) * width * 1.18
    const y = ((rows - 1) / 2 - row) * spacing
    const rowNormal = outward.clone().multiplyScalar(radius).addScaledVector(up, y).normalize()
    const tilt = -Math.atan2(rowNormal.y, rowNormal.z)
    const center = arcCenter.clone().addScaledVector(rowNormal, radius - size * spineDepth)
    center.x += x
    if (i === selected) center.lerp(eye, 0.09)
    if (duration) moves.push(glide(obj, center, size, tilt, opening ? 0.024 : 0))
    else pose(obj, center, size, tilt)
  }
  if (duration) animate(duration, (t) => moves.forEach((move) => move(t)))
  dirty = true
}

function restPose() {
  pose(tape.obj, home, tapeScale)
  tape.obj.visible = true
}

function holdPose() {
  pose(tape.obj, held, holdScale, holdTilt, -0.028)
  tape.obj.rotation.z = 0.052
}

function resize() {
  w = innerWidth
  h = innerHeight
  const previousSize = pageSize
  const columns = touch.matches || w <= 650 ? 1 : Math.min(maxColumns, Math.floor(w / 250))
  pageSize = maxRows * columns
  renderer.shadowMap.needsUpdate = true
  const ar = w / h
  // Widen the room view and keep the tape labels and TV close-ups at their original size.
  frustum = Math.max(1.08, 0.86 / ar)
  closeFrustum = Math.max(0.9, 0.8 / ar)
  handDepth = (0.34 * closeFrustum) / frustum
  const d = handDepth
  const inputY = ar < 0.85 ? Math.min(0.59, (0.66 * (window.visualViewport?.height || h)) / h) : 0.596
  held.copy(inHand(d, (0.5 - inputY) * frustum * d))
  holdTilt = Math.PI / 2 - Math.atan(viewDrop + (inputY - 0.5) * frustum)
  holdScale = Math.min(1.23, (ar * frustum * d * 0.876) / 0.21)
  renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(2700000 / (w * h))))
  renderer.setSize(w, h, false)
  if (phase === 'archive') {
    activeTween = null
    if (pageSize !== previousSize) archive(page - (page % pageSize))
    else arrangeArchive()
  } else if (!activeTween || phase === 'idle') {
    if (phase === 'idle' || phase === 'entrance') restPose()
    if (phase === 'writing') holdPose()
    showPile()
  }
  dirty = true
}

// Start between the studio cameras and face the sofa.
const walk = new T.CatmullRomCurve3(
  [
    new T.Vector3(eye.x, 1.59, eye.z - 5.32),
    set.localToWorld(new T.Vector3(2.11, 1.62, 5.08)),
    set.localToWorld(new T.Vector3(1.34, 1.56, 4.13)),
    set.localToWorld(new T.Vector3(0.84, 1.39, 3.55)),
    eye,
  ],
  false,
  'catmullrom',
)

function frameCamera() {
  const distance = (screenWidth * Math.max(0.91, (1.11 * h) / w)) / closeFrustum
  const opening = T.MathUtils.clamp((1.53 * h) / w, 0.67, 1.6)
  const turn = ease(clamp((approach - 0.11) / 0.89))
  const sweep = Math.sin(approach * Math.PI) ** 2
  walk.getPoint(ease(approach), camera.position)
  key.intensity = scale(1.9, 1.52, turn)
  camera.position.lerp(new T.Vector3(screen.x, screen.y - 0.006, screen.z + distance), zoom)
  const tilt = scale(-0.147, 0, turn) - 0.054 * sweep
  camera.rotation.set(
    T.MathUtils.clamp(pitch + tilt * (1 - zoom), -Math.PI / 2, Math.PI / 2),
    yaw + scale(Math.PI, 0, turn) * (1 - zoom),
    0,
    'YXZ',
  )
  const viewHeight = scale(scale(opening, frustum, turn) + 0.37 * sweep, closeFrustum, zoom)
  camera.fov = T.MathUtils.radToDeg(2 * Math.atan(viewHeight / 2))
  const shift = (viewDrop / viewHeight) * turn * (1 - zoom) * Math.cos(pitch)
  camera.setViewOffset(w, h, 0, shift * h, w, h)
}

async function takeSeat() {
  if (phase !== 'entrance') return
  if (!reduced.matches) preloadPreviews()
  enable()
  setPhase('entering')
  enter.disabled = true
  showTitle()
  await animate(3600, (t) => {
    approach = t
  })
  enter.hidden = true
  idle()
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
    activeTween(now)
    dirty = true
  }
  if (phase === 'playing' && (!video.requestVideoFrameCallback || video.currentTime === 0)) dirty = true
  if (phase === 'looking' && now >= nextSearchFrame) {
    const t = Math.max(0, (now - phaseStart) / 1000)
    const move = reduced.matches ? 1 : clamp(t / 0.94)
    zoom = 0.91 * ease(move)
    updateSearch(t, reduced.matches)
    nextSearchFrame = reduced.matches ? Infinity : now + (move < 1 ? 0 : 40)
    dirty = true
  }
  if (!dirty) return
  if (uniforms.playing.value) deck3d.caption(current.captions)
  tape.ground()
  historyTapes.forEach((t) => t.ground())
  frameCamera()
  const turning = phase === 'idle' && (activeTween !== null || (drag !== null && dragged))
  // The room is outside the frame during full-screen playback.
  model.visible = zoom < 1 || w / h < 1.2 || w / h > 1.5
  renderScene(scene, zoom, approach, phase === 'writing' || phase === 'archive', turning)
  dirty = false
}
let updateSearch, nextSearchFrame
reduced.addEventListener('change', () => {
  nextSearchFrame = 0
})
if (video.requestVideoFrameCallback) {
  video.requestVideoFrameCallback(function refresh() {
    dirty = true
    video.requestVideoFrameCallback(refresh)
  })
}

function showTitle() {
  display(oracleTitle, touch.matches ? 'Tap the label' : 'Type a question')
}

function nextTapeNumber() {
  return (recordings[0]?.number ?? 0) + 1
}

function idle() {
  activeTween = null
  setPhase('idle')
  page = 0
  restPose()
  tape.mark(input.value, null, nextTapeNumber())
  showPile()
  showTitle()
}

function write() {
  if (phase !== 'idle') return
  // More previews can become available after the first server start.
  if (!reduced.matches) preloadPreviews()
  setPhase('writing')
  notify()
  display('READY', touch.matches ? 'Tap TV to play' : 'ENTER TO PLAY')
  input.focus({ preventScroll: true })
  updateText()
  const move = glide(tape.obj, held, holdScale, holdTilt, 0.018, -0.028)
  animate(222, (t) => {
    move(t)
    tape.obj.rotation.z = 0.052 * ease(t)
  }).then(holdPose)
}

function updateText() {
  if (phase !== 'writing') return
  tape.mark(input.value, input.selectionStart, nextTapeNumber())
  dirty = true
}

function archive(start = 0) {
  if (phase !== 'idle' && phase !== 'archive') return
  activeTween = null
  const opening = phase === 'idle'
  page = start
  setPhase('archive')
  tape.obj.visible = false
  const tapes = showTapes(page, pageSize)
  if (opening) tapes.forEach((t, i) => stackPose(t, i % stackAngles.length))
  arrangeArchive(opening ? 204 : 0, opening)
  display('TAPE LIBRARY', 'Pick a tape')
  for (const [i, entry] of recordings.slice(page, page + pageSize).entries()) {
    const b = document.createElement('button')
    b.textContent = 'Play ' + entry.question
    b.onclick = () => submit(i)
    b.onfocus = () => notify(entry.question, 0)
    document.querySelector('#choices').append(b)
  }
  const items = []
  if (page > 0) items.push(['Newer', () => archive(page - pageSize)])
  items.push(['Back', idle])
  if (page + pageSize < recordings.length) items.push(['Older', () => archive(page + pageSize)])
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
    spill.intensity = 0.19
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
  current = replay
    ? recordings[page + index]
    : { question: input.value.trim(), number: nextTapeNumber() }
  if (replay) {
    const previous = historyTapes[index].obj
    tape.obj.visible = true
    pose(tape.obj, previous.position, previous.scale.x, previous.rotation.x, previous.rotation.y)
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
  if (replay) showPile(page + index)
  const lift = glide(tape.obj, front, tapeScale, 0, 0.162)
  await animate(404, (t) => {
    lift(t)
    door.rotation.x = clamp((t - 0.8) * 5) * 1.43
  })
  sound('load', video.muted)
  await animate(216, glide(tape.obj, inside, tapeScale))
  tape.obj.visible = false
  door.rotation.x = 0
  setPhase('looking')
  updateSearch = deck3d.search(current.question, touch.matches ? 'TAP TV TO EJECT' : 'ESC TO EJECT')
  nextSearchFrame = 0
  // Keep the question visible during the zoom and briefly after it, even for cached clips.
  const intro = replay && new Promise((resolve) => setTimeout(resolve, 2000))
  const error = await result
  if (intro && !error) await intro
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
  const z = zoom
  await animate(296, (t) => {
    zoom = scale(z, 1, ease(t))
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
  spill.intensity = 0.26
  uniforms.playing.value = false
  display('EJECT')
  const z = zoom
  if (keep && !replay) {
    recordings.unshift(current)
    input.value = ''
  }
  const failedToSave = keep && !save(recordings)
  const target = recordings.indexOf(current)
  page = 0
  showPile(target)
  tape.obj.visible = true
  pose(tape.obj, inside, tapeScale)
  door.rotation.x = 1.43
  sound('eject', video.muted)
  const out = glide(tape.obj, front, tapeScale)
  await animate(236, (t) => {
    zoom = z * (1 - ease(t))
    out(t)
  })
  door.rotation.x = 0
  // Lift the tape over the stack when it returns to the front of the table.
  const dst = target >= stackAngles.length ? stack : historyTapes[target]?.obj.position ?? home
  const arc = dst === home ? 0.3 : 0.166
  await animate(346, glide(tape.obj, dst, tapeScale, 0, arc, stackAngles[target] ?? stackAngles[0]))
  sound('drop', video.muted)
  if (target >= 0) {
    showPile()
    tape.mark(input.value, null, nextTapeNumber())
    restPose()
    tape.obj.position.z -= 0.08
    await animate(172, glide(tape.obj, home, tapeScale))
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
  const targets = [deck3d.tv, deck3d.vcr]
  if (remote.visible) targets.push(remote)
  if (tape.obj.visible) targets.push(tape.obj)
  for (const t of historyTapes) if (t.obj.visible) targets.push(t.obj)
  const hit = ray.intersectObjects(targets, true)[0]
  let node = hit?.object
  while (node && !node.userData.action) node = node.parent
  return node?.userData.action
}
tape.obj.userData.action = 'write'

function faceTV() {
  const fromYaw = yaw
  const fromPitch = pitch
  animate(420, (t) => {
    yaw = fromYaw * (1 - ease(t))
    pitch = fromPitch * (1 - ease(t))
    backToTV.hidden = t === 1
  })
}

backToTV.onclick = faceTV
canvas.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return
  dragged = false
  if (phase !== 'idle') return
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  canvas.setPointerCapture(e.pointerId)
}
canvas.onlostpointercapture = (e) => {
  if (drag?.id !== e.pointerId) return
  drag = null
  if (dragged) {
    canvas.style.cursor = ''
    dirty = true
  }
}
canvas.onpointermove = (e) => {
  if (drag?.id === e.pointerId) {
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    if (!dragged) {
      if (Math.hypot(dx, dy) < 5) return
      dragged = true
      selected = -1
      notify()
      canvas.style.cursor = 'grabbing'
    }
    activeTween = null
    drag.x = e.clientX
    drag.y = e.clientY
    const speed = 1.6 / Math.min(w, h)
    yaw = T.MathUtils.euclideanModulo(yaw + dx * speed + Math.PI, 2 * Math.PI) - Math.PI
    pitch = T.MathUtils.clamp(pitch + dy * speed, -Math.PI / 2, Math.PI / 2)
    backToTV.hidden = !yaw && !pitch
    dirty = true
    return
  }
  if (e.pointerType !== 'mouse' || phase === 'entering') return
  const action = pick(e)
  canvas.style.cursor = action === 'write' ? 'text' : action ? 'pointer' : ''
  const i = action?.tape ?? -1
  if (i !== selected && ['archive', 'idle'].includes(phase)) {
    selected = i
    if (phase === 'archive') arrangeArchive(140)
    if (i >= 0) {
      const rec = recordings[page + i]
      notify(phase === 'archive' ? rec.question + '  ·  ' + rec.hit.episode : 'Browse tapes', 0)
    } else notify()
  }
  if (phase === 'idle' && action === 'sound') notify(video.muted ? 'Unmute' : 'Mute', 750)
}
canvas.onpointerleave = () => {
  if (selected === -1) return
  notify()
  selected = -1
  if (phase === 'archive') arrangeArchive(140)
}
enter.onclick = takeSeat
canvas.onclick = (e) => {
  if (dragged || phase === 'entering') return
  enable()
  const action = pick(e)
  if (action === 'sound' && phase !== 'archive') return toggleSound()
  if (phase === 'playing') return pause()
  if (phase === 'paused') return play()
  if (phase === 'looking' && (action === 'stop' || action === 'screen')) return stop()
  if (action?.tape !== undefined && phase !== 'writing') {
    if (phase === 'idle') archive()
    else if (phase === 'archive') submit(action.tape)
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
document.querySelector('#ask').onclick = write
document.querySelector('#help').onclick = () => guide.showModal()
guide.onclick = (e) => {
  if (e.target === guide) guide.close()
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
  if (phase === 'entrance' && ['Enter', ' '].includes(e.key)) {
    e.preventDefault()
    return takeSeat()
  }
  if (e.key === 'Escape') return backToTV.hidden ? stop() : faceTV()
  if (e.target.tagName === 'BUTTON' && ['Enter', ' '].includes(e.key)) return
  if (phase === 'idle' && e.key === 'ArrowUp') return archive()
  if (phase === 'idle' && e.key.length === 1) {
    write()
    return
  }
  if (phase === 'archive' && e.key === 'ArrowLeft' && page > 0) return archive(page - pageSize)
  if (phase === 'archive' && e.key === 'ArrowRight' && page + pageSize < recordings.length)
    return archive(page + pageSize)
  if (phase === 'archive' && /^[1-9]$/.test(e.key)) {
    const i = Number(e.key) - 1
    if (i < pageSize && recordings[page + i]) submit(i)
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
touch.addEventListener('change', resize)
window.visualViewport?.addEventListener('resize', resize)
setInterval(() => {
  if (phase === 'entrance' || zoom) return
  deck3d.tick()
  dirty = true
}, 10000)
setPhase('entrance')
resize()
tape.mark('', null, nextTapeNumber())
display('')
render(performance.now())
if (touch.matches) enter.querySelector('span').textContent = 'Tap to enter'
enter.hidden = false
loading.remove()
