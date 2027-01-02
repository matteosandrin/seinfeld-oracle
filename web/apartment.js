import * as T from 'three'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { loadTextures, surfaces } from './surfaces.js'
import { livingWall, tableLamp } from './living.js'
import { deskLamp, macintosh, swivelChair } from './workstation.js'
import { studio } from './studio.js'
import { bicycle } from './bicycle.js'
import { potholder } from './potholder.js'
import { wineRack } from './wine-rack.js'
import { speakers } from './speakers.js'
import { telephone, marker, commander } from './tabletop.js'
import { coffee, plant } from './props.js'
import { group, shadow, box, cylinder, turned, ring, mesh, finish, paint, ball } from './model.js'

export const tableY = 0.39

async function loadModel() {
  const response = await fetch(new URL('./5A.glb.gz', import.meta.url))
  if (!response.ok) throw Error('Apartment model unavailable')
  // Some servers set Content-Encoding and let the browser decompress the model.
  const data = response.headers.get('Content-Encoding') === 'gzip'
    ? response
    : new Response(response.body.pipeThrough(new DecompressionStream('gzip')))
  return new GLTFLoader().parseAsync(await data.arrayBuffer(), '')
}

export async function apartment(scene, renderer) {
  const [{ scene: model }, textures] = await Promise.all([
    loadModel(),
    loadTextures(),
    ...['OSD', 'VCR', 'Marker', 'Broadcast'].map((font) => document.fonts.load('40px ' + font)),
  ])
  const { veneer, art } = surfaces(model, renderer, textures)

  // Use the stand axes for playback. Keep all of 5A in metres.
  const matrix = (name) => new T.Matrix4().fromArray(model.userData.anchors[name])
  const set = group(scene)
  set.applyMatrix4(matrix('Television stand').invert())
  set.position.y = 0
  set.add(model)
  const anchor = (name) => {
    const object = group(set)
    object.applyMatrix4(matrix(name))
    return object
  }
  const sofa = anchor('Two seat sofa')
  const eye = sofa.localToWorld(new T.Vector3(0, 1.12, 0.08))
  const stage = group(sofa, 0, -0.026 - sofa.position.y, 0)
  stage.rotation.y = Math.PI
  studio(stage)
  livingWall(anchor('Living wall'), veneer, art)
  speakers(anchor('Right speaker'), anchor('Left speaker'), veneer)
  for (const name of ['Square stool', 'Square stool.001'])
    shadow(anchor(name), 0, 0, 0, 0.48, 0.42, 0.54)
  shadow(anchor('Black stereo rack'), 0, 0, 0, 0.98, 0.42)
  shadow(anchor('Writing desk'), 0, 0, 0, 1.38, 0.61, 0.58)
  shadow(sofa, 0, 0.001, 0, 2.08, 0.92, 0.69)
  shadow(anchor('Armchair'), 0, 0.001, 0, 0.9, 0.92)
  const cabinet = anchor('End cabinet and lamp')
  tableLamp(anchor('Table lamp'))
  shadow(cabinet, 0, 0.001, 0, 0.54, 0.65)
  shadow(anchor('Dining ensemble'), 0, 0.001, 0, 1.15, 1.05, 0.5)
  shadow(scene, 0, 0.011, 0, 0.73, 0.54)
  shadow(scene, 0, 0.2075, 0.04, 0.51, 0.32)
  const table = anchor('Coffee table')
  shadow(table, 0, 0.001, 0, 1.28, 0.66, 0.46)
  for (const x of [-0.56, 0.56]) for (const z of [-0.25, 0.25]) shadow(table, x, 0.001, z, 0.134, 0.134)
  telephone(table, 0.38)
  coffee(anchor('Magazine stack'))
  marker(table, 0.38)
  const remote = commander(table, 0.38)
  plant(scene)
  deskLamp(anchor('Task lamp'))
  macintosh(anchor('Desktop station'))
  swivelChair(anchor('Swivel chair'))
  bicycle(anchor('Wall bicycle'))
  potholder(anchor('Quilted potholder'))
  wineRack(anchor('Bottle rack'), veneer)
  const brass = finish(0x976637, 45, 0xe7bd80)
  doorHardware(anchor('Deadbolt'), anchor('Chain'), brass)
  coatHook(group(set, 0.6515, 1.693, 0), brass)
  sconces(anchor)
  pendant(anchor('Red hall shade'))
  const { spill, key } = lighting(scene, set)
  return { remote, model, eye, set, spill, key }
}

function coatHook(hook, brass) {
  hook.scale.setScalar(0.001)
  hook.rotation.y = -Math.PI / 2
  ball(hook, brass, 1, 0, 0, 1).scale.set(7, 25, 14)
  for (const y of [-16, 16]) ball(hook, brass, 6, y, 0, 2.5)

  // Cast both prongs from one side profile. The stem meets the oval backplate.
  const profile = new T.Shape()
  profile.moveTo(3, 7)
  profile.bezierCurveTo(26, 8, 67, 23, 76, 78)
  profile.lineTo(81, 78)
  profile.bezierCurveTo(78, 34, 51, 14, 32, 5)
  profile.bezierCurveTo(21, -1, 37, -18, 49, -18)
  profile.bezierCurveTo(59, -18, 65, -13, 67, -4)
  profile.lineTo(71, -4)
  profile.bezierCurveTo(71, -29, 43, -35, 22, -16)
  profile.quadraticCurveTo(13, -7, 3, -7)
  profile.closePath()
  const casting = new T.ExtrudeGeometry(profile, {
    depth: 5,
    curveSegments: 24,
    bevelSize: 2.4,
    bevelThickness: 2.4,
    bevelSegments: 5,
  })
  mesh(hook, casting, brass, 0, 0, -2.5)
  ball(hook, brass, 78.5, 78, 0, 8)
  ball(hook, brass, 69, -4, 0, 6.5)
}

function doorHardware(lock, chain, brass) {
  // Both anchors point out from the door along local Y. Use millimetres.
  lock.scale.setScalar(0.001)
  chain.scale.setScalar(0.001)
  turned(lock, brass, [
    [32, -20],
    [32, -16],
    [31, -14],
    [26, -10],
    [24, -6],
    [22, -5],
    [16, -5],
    [15, -6],
    [15, -9],
  ])
  cylinder(lock, 0x170e09, 0, -8, 0, 15.1, 2)
  const plug = new T.Shape()
  plug.absarc(0, 0, 13.5, 0, Math.PI * 2)
  const keyway = new T.Path()
  keyway.moveTo(-3, 8)
  keyway.lineTo(3, 8)
  keyway.lineTo(3, 1)
  keyway.lineTo(1, -1)
  keyway.lineTo(3, -8)
  keyway.lineTo(-3, -8)
  keyway.lineTo(-3, -1)
  keyway.lineTo(-1, 1)
  keyway.closePath()
  plug.holes.push(keyway)
  mesh(lock, new T.ShapeGeometry(plug), finish(0xc58e4c, 32, 0xf4cf91), 0, -6, 0).rotation.x = -Math.PI / 2

  box(chain, brass, 0, -25, 0, 23, 10, 35, 2)
  cylinder(chain, brass, 0, -16, 0, 5, 9)
  ring(chain, brass, 0, -7, 0, 7, 1.8).rotation.x = 0
}

// The lathe maps each row of the profile to an equal part of the texture.
function glow(stops) {
  return paint(4, 128, (c, w, h) => {
    const gradient = c.createLinearGradient(0, h, 0, 0)
    for (const [offset, color] of stops) gradient.addColorStop(offset, color)
    c.fillStyle = gradient
    c.fillRect(0, 0, w, h)
  })
}

function sconces(anchor) {
  const plaster = finish(0xc9bdab, 14, 0x18130f, {
    emissive: 0xffffff,
    emissiveMap: glow([
      [0, '#20150d'],
      [0.45, '#543620'],
      [0.64, '#995f32'],
      [0.78, '#deb16d'],
      [0.82, '#815533'],
      [1, '#fff6c9'],
    ]),
  })
  const bowl = new T.Group()
  bowl.scale.z = 0.63
  turned(bowl, plaster, [
    [0, 0],
    [0.04, 0.003],
    [0.078, 0.013],
    [0.11, 0.029],
    [0.137, 0.05],
    [0.157, 0.076],
    [0.169, 0.103],
    [0.172, 0.118],
    [0.171, 0.12],
    [0.174, 0.123],
    [0.172, 0.127],
    [0.168, 0.129],
    [0.161, 0.126],
  ])
  cylinder(bowl, new T.MeshBasicMaterial({ color: 0xfff1bc }), 0, 0.125, 0, 0.162, 0.004)
  for (const name of ['Half bowl', 'Half bowl.001', 'Half bowl.002']) {
    const wash = new T.SpotLight(0xffbc79, 1.05, 1.45, 1.48, 0.82, 1.16)
    wash.position.set(0, 0.118, 0.085)
    wash.target.position.set(0, 0.48, -0.09)
    anchor(name).add(bowl.clone(), wash, wash.target)
  }
}

function pendant(fixture) {
  const red = finish(0xaa311e, 38, 0x745042)
  cylinder(fixture, 0x342520, 0, 0.128, 0, 0.016, 0.036, 0.011)
  cylinder(fixture, red, 0, 0.101, 0, 0.042, 0.024, 0.03)
  turned(fixture, red, [
    [0.206, 0.006],
    [0.208, 0],
    [0.214, -0.001],
    [0.217, 0.003],
    [0.216, 0.008],
    [0.17, 0.071],
    [0.159, 0.081],
    [0.141, 0.087],
    [0.087, 0.093],
    [0, 0.094],
  ])
  const glass = new T.MeshBasicMaterial({
    map: glow([
      [0, '#fffef2'],
      [0.45, '#fff1bd'],
      [0.76, '#ffbe6b'],
      [1, '#af4d21'],
    ]),
  })
  turned(fixture, glass, [
    [0, -0.014],
    [0.075, -0.012],
    [0.147, -0.005],
    [0.188, 0.003],
    [0.208, 0.006],
  ])
  const beam = new T.SpotLight(0xffe2b3, 2.65, 3.7, 1.5, 0.55)
  beam.position.y = 0.025
  beam.target.position.y = -1
  fixture.add(beam, beam.target)
}

function lighting(scene, set) {
  scene.add(new T.HemisphereLight(0xe3edff, 0xd9af97, 1.19))
  const key = new T.DirectionalLight(0xfff5ee, 1.9)
  key.position.set(2.6, 7, 6.4)
  key.target.position.set(0.1, 0.45, 2.18)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -5.5, right: 5.5, bottom: -4.5, top: 4.5, near: 0.3, far: 16 })
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.normalBias = 0.004
  key.shadow.bias = -0.00015
  key.shadow.radius = 3
  key.shadow.autoUpdate = false
  key.shadow.needsUpdate = true
  set.add(key, key.target)

  const fill = new T.DirectionalLight(0xffdfba, 0.41)
  fill.position.set(-0.77, 2.5, 1.4)
  fill.target.position.set(0.47, tableY, 0.67)
  fill.castShadow = true
  Object.assign(fill.shadow.camera, { left: -1.15, right: 1.15, bottom: -1, top: 1, near: 0.4, far: 4 })
  fill.shadow.mapSize.set(1024, 1024)
  fill.shadow.normalBias = 0.001
  fill.shadow.bias = -0.00013
  fill.shadow.radius = 3
  scene.add(fill, fill.target)
  const light = (x, y, z, color, intensity, distance) => {
    const source = new T.PointLight(color, intensity, distance)
    source.position.set(x, y, z)
    set.add(source)
    return source
  }
  light(2.82, 2.42, 1.18, 0xffead2, 3.6, 4.4)
  light(3.09, 1.36, 0.397, 0xfff0d8, 0.094, 1.48)
  light(-3.5, 1.8, 4.1, 0xc5ddff, 4.65, 5.58)
  light(-0.49, 2.34, 2.15, 0xffeac7, 2.1, 3.55)
  const spill = new T.PointLight(0x81bcff, 0.26, 1.45)
  spill.position.set(0, 0.68, 0.59)
  scene.add(spill)
  return { spill, key }
}
