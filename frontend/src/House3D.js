import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { plans, rooms, slots } from './plan.js'

// Same room dimensions and device positions as the 2D plan, scaled into metres.
const origins = [
  [0, 0],
  [0, 410],
  [400, 410],
  [400, 0],
  [900, 0],
  [900, 300],
  [0, 300],
  [0, 685],
  [700, 685],
  [700, 410],
]
export function build(host, choose) {
  const scene = new T.Scene()
  scene.background = new T.Color('#edf3ee')
  const camera = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 120)
  camera.position.set(3, 19, 12)
  const renderer = new T.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.outputColorSpace = T.SRGBColorSpace
  const canvas = renderer.domElement
  host.append(canvas)
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.minZoom = 0.65
  controls.maxZoom = 4
  controls.maxPolarAngle = 1.32
  const draw = () => renderer.render(scene, camera)
  controls.addEventListener('change', draw)
  const resize = new ResizeObserver(() => {
    const w = host.clientWidth,
      h = host.clientHeight
    const span = Math.max(10.8, (16.75 * h) / w)
    camera.left = (-span * w) / h / 2
    camera.right = -camera.left
    camera.top = span / 2
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
    draw()
  })
  resize.observe(host)
  scene.add(new T.HemisphereLight(0xfff9e7, 0x98acb7, 2))
  const sun = new T.DirectionalLight(0xffefd0, 2.1)
  sun.position.set(-4, 11, 4)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -10, right: 10, bottom: -9, top: 9 })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.015
  scene.add(sun)
  function mesh(geo, color, x, y, z, parent = scene) {
    const obj = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: 0.8 }))
    obj.position.set(x, y, z)
    obj.receiveShadow = true
    obj.castShadow = true
    parent.add(obj)
    return obj
  }
  const box = (x, z, w, d, h, color, b = 0) => mesh(new T.BoxGeometry(w, h, d), color, x, b + h / 2, z)
  const disk = (x, z, r, h, color, b = 0) =>
    mesh(new T.CylinderGeometry(r, r, h, 32), color, x, b + h / 2, z)
  const group = new T.Group()
  scene.add(group)
  function tag(label, x, z) {
    const paper = document.createElement('canvas')
    paper.width = 512
    paper.height = 100
    const ctx = paper.getContext('2d')
    ctx.fillStyle = '#ffffffeb'
    ctx.beginPath()
    ctx.roundRect(0, 0, 512, 100, 25)
    ctx.fill()
    ctx.fillStyle = '#174333'
    ctx.font = 'bold 49px Arial'
    ctx.textAlign = 'center'
    ctx.fillText(label, 256, 68, 496)
    const tex = new T.CanvasTexture(paper)
    tex.colorSpace = T.SRGBColorSpace
    const sprite = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false }))
    sprite.scale.set(1.54, 0.31, 1)
    sprite.position.set(x, 1.23, z)
    sprite.renderOrder = 2
    group.add(sprite)
  }
  const ivory = '#f6efe2',
    oak = '#ae7746',
    dark = '#415852',
    mint = '#79a992',
    blue = '#628d9d'
  box(0, 0, 12.2, 8.96, 0.18, dark, -0.2)
  for (const [i, [w, d]] of plans.entries()) {
    const [x, z] = origins[i].map((a, k) => a / 100 - [6, 4.375][k])
    const W = w / 100,
      D = d / 100
    box(
      x + W / 2,
      z + D / 2,
      W,
      D,
      0.04,
      i === 7 ? '#92b77c' : i < 3 || i === 6 ? '#e2c19c' : '#c5d6d5',
      -0.04,
    )
    const height = i === 7 ? 0.12 : 0.52
    box(x + W / 2, z, W, 0.055, height, ivory)
    box(x, z + D / 2, 0.055, D, height, ivory)
    box(x + W, z + D / 2, 0.055, D, 0.34, ivory)
    for (const a of [0.2, 0.8]) box(x + W * a, z + D, W * 0.4, 0.055, 0.33, ivory)
    tag(rooms[i], x + 0.88, z + 0.17)
  }
  // Lounge, bed and study furniture
  box(-5.24, -2.74, 1, 1.92, 0.4, mint)
  box(-5.68, -2.74, 0.16, 2, 0.78, dark)
  box(-4.92, -2.02, 1.6, 0.5, 0.43, mint)
  disk(-3.92, -2.94, 0.46, 0.34, oak)
  box(-2.49, -2.9, 0.44, 1.56, 0.34, oak)
  box(-2.5, -2.9, 0.08, 1.29, 0.72, '#264354', 0.34)
  box(-3.5, 1.13, 2.1, 1.56, 0.35, oak)
  box(-3.5, 1.13, 2.05, 1.5, 0.16, ivory, 0.35)
  box(-3.88, 1.13, 1.32, 1.49, 0.09, blue, 0.51)
  for (const z of [0.78, 1.5]) box(-2.86, z, 0.38, 0.55, 0.13, 'white', 0.51)
  box(-0.51, 0.69, 2.49, 0.79, 0.6, oak)
  box(-0.64, 0.6, 0.69, 0.1, 0.41, dark, 0.6)
  disk(-0.63, 1.55, 0.32, 0.38, mint)
  // Kitchen counters and dining chairs
  box(0.39, -2.79, 0.66, 2.33, 0.68, ivory)
  box(2.51, -3.97, 4.55, 0.63, 0.66, ivory)
  box(4.47, -3.17, 0.72, 0.74, 1.16, blue)
  box(2.16, -2.33, 2, 0.76, 0.49, oak)
  for (const x of [1.53, 2.12, 2.71]) for (const z of [-2.96, -1.74]) box(x, z, 0.4, 0.34, 0.33, mint)
  box(5.26, -2.75, 1.07, 1.98, 0.46, 'white')
  box(5.26, -2.75, 0.9, 1.8, 0.03, '#84c7d3', 0.46)
  for (const x of [3.74, 5.16]) {
    box(x, 0.02, 1, 1, 0.87, ivory)
    disk(x, 0.02, 0.35, 0.05, blue, 0.88)
  }
  for (let i = 0; i < 10; i++) box(1.07 + i * 0.18, -0.81, 0.18, 0.81, 0.06 + i * 0.05, oak)
  box(1.99, 1, 1.49, 1.75, 0.74, dark)
  for (let j = 0; j < 6; j++) box(-2.51, 2.64 + j * 0.3, 0.8, 0.22, 0.04, ivory)
  for (const x of [-5.6, -4.8, -4, -1.62, -0.81, 0.33])
    for (const z of [2.94, 3.84]) {
      disk(x, z, 0.22, 0.25, oak)
      const tree = mesh(new T.IcosahedronGeometry(0.36, 1), x < -4 ? '#4b9064' : '#71a55d', x, 0.54, z)
      tree.scale.y = 1.31
    }
  box(4, 3.4, 1.18, 1.47, 0.41, blue, 0.12)
  box(4, 3.36, 1.04, 0.86, 0.32, dark, 0.53)
  for (const x of [3.43, 4.57])
    for (const z of [2.99, 3.81]) disk(x, z, 0.14, 0.14, '#273830', 0.16).rotation.z = Math.PI / 2
  const pins = new Map()
  for (const [i, [w, h, place, points]] of plans.entries()) {
    slots
      .flatMap((room, n) => (room === rooms[i] ? [n] : []))
      .forEach((slot, n) => {
        const [a, b] = points[n]
        const pin = mesh(
          new T.SphereGeometry(0.128, 16, 12),
          'white',
          (origins[i][0] + a) / 100 - 6,
          1.02,
          (origins[i][1] + b) / 100 - 4.375,
        )
        pin.material.depthTest = false
        pin.renderOrder = 3
        pin.userData.slot = slot
        pins.set(slot, pin)
      })
  }
  const ray = new T.Raycaster()
  let start
  canvas.onpointerdown = (e) => (start = [e.clientX, e.clientY])
  canvas.onpointerup = (e) => {
    if (!start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 6) return
    const rect = canvas.getBoundingClientRect()
    ray.setFromCamera(
      {
        x: (2 * (e.clientX - rect.left)) / rect.width - 1,
        y: 1 - (2 * (e.clientY - rect.top)) / rect.height,
      },
      camera,
    )
    const hit = ray.intersectObjects([...pins.values()].filter((p) => p.visible))[0]
    if (hit) choose(hit.object.userData.slot)
  }
  return {
    update(list) {
      for (const [slot, pin] of pins) {
        const device = list.find((d) => d.slot === slot && d.room === slots[slot])
        pin.visible = !!device
        if (!device) continue
        pin.material.color.set(
          !device.online
            ? '#858585'
            : device.kind === 'read'
              ? '#62c3ef'
              : device.power
                ? '#098659'
                : 'white',
        )
      }
      draw()
    },
    dispose() {
      resize.disconnect()
      controls.dispose()
      scene.traverse((o) => {
        o.geometry?.dispose()
        o.material?.map?.dispose()
        o.material?.dispose()
      })
      renderer.dispose()
      canvas.remove()
    },
  }
}
