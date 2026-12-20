import * as THREE from 'three'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, extend, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { BallCollider, CuboidCollider, Physics, RigidBody, useRopeJoint, useSphericalJoint } from '@react-three/rapier'
import { MeshLineGeometry, MeshLineMaterial } from 'meshline'
import { perfil } from '../content.js'
import { introFuera, piezaLista } from '../lib/intro.js'
import { prepararEscena, Ritmo } from '../lib/escena3d.jsx'

extend({ MeshLineGeometry, MeshLineMaterial })

const CARD_W = 1.6
const CARD_H = 2.4

// Dibuja la cara frontal del carnet en un canvas y la devuelve como textura.
function useCardTexture(fotoSrc, lineas) {
  const [texture, setTexture] = useState(null)
  useEffect(() => {
    let cancelled = false
    const img = new Image()
    img.src = fotoSrc
    const ready = Promise.all([
      new Promise((res) => { img.onload = res; img.onerror = res }),
      document.fonts?.ready ?? Promise.resolve(),
    ])
    ready.then(() => {
      if (cancelled) return
      const W = 800, H = 1200
      const c = document.createElement('canvas')
      c.width = W; c.height = H
      const g = c.getContext('2d')

      const bg = g.createLinearGradient(0, 0, W, H)
      bg.addColorStop(0, '#101a44')
      bg.addColorStop(1, '#060a1c')
      g.fillStyle = bg
      g.fillRect(0, 0, W, H)

      // ranura del broche
      g.fillStyle = '#060a1c'
      g.beginPath(); g.roundRect(W / 2 - 70, 44, 140, 26, 13); g.fill()

      // foto
      const px = 70, py = 120, pw = W - 140, ph = 660
      g.save()
      g.beginPath(); g.roundRect(px, py, pw, ph, 36); g.clip()
      if (img.naturalWidth) {
        const s = Math.max(pw / img.naturalWidth, ph / img.naturalHeight)
        const dw = img.naturalWidth * s, dh = img.naturalHeight * s
        g.drawImage(img, px + (pw - dw) / 2, py + (ph - dh) * 0.25, dw, dh)
      } else {
        g.fillStyle = '#1a2a66'; g.fillRect(px, py, pw, ph)
      }
      const shade = g.createLinearGradient(0, py + ph - 200, 0, py + ph)
      shade.addColorStop(0, 'rgba(6,10,28,0)')
      shade.addColorStop(1, 'rgba(6,10,28,.75)')
      g.fillStyle = shade; g.fillRect(px, py, pw, ph)
      g.restore()
      g.strokeStyle = 'rgba(124,203,255,.55)'; g.lineWidth = 3
      g.beginPath(); g.roundRect(px, py, pw, ph, 36); g.stroke()

      // texto
      g.fillStyle = '#eaf1ff'
      g.font = '800 64px Unbounded, system-ui, sans-serif'
      g.fillText(perfil.nombre, px, 890, pw)
      g.fillStyle = '#7ccbff'
      g.font = '500 36px "Instrument Sans", system-ui, sans-serif'
      g.fillText(perfil.rol, px, 946, pw)

      g.fillStyle = '#8a96b8'
      g.font = '400 26px "JetBrains Mono", monospace'
      g.fillText(lineas[0], px, 1040)
      g.fillText(lineas[1], px, 1080)

      // código de barras decorativo
      let x = W - px - 220
      g.fillStyle = '#eaf1ff'
      const seed = [3, 1, 2, 1, 4, 2, 1, 3, 1, 1, 2, 4, 1, 2, 3, 1, 2, 1, 4, 1, 2, 2, 1, 3]
      seed.forEach((w, i) => { if (i % 2 === 0) g.fillRect(x, 1010, w * 4, 80); x += w * 4 + 3 })

      const t = new THREE.CanvasTexture(c)
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      setTexture(t)
    })
    return () => { cancelled = true }
  }, [fotoSrc, lineas])
  useEffect(() => () => texture?.dispose(), [texture])
  return texture
}

function Band({ texture }) {
  const band = useRef(), fixed = useRef(), j1 = useRef(), j2 = useRef(), j3 = useRef(), card = useRef()
  const vec = useMemo(() => new THREE.Vector3(), [])
  const ang = useMemo(() => new THREE.Vector3(), [])
  const rot = useMemo(() => new THREE.Vector3(), [])
  const dir = useMemo(() => new THREE.Vector3(), [])
  const segment = { type: 'dynamic', canSleep: true, colliders: false, angularDamping: 2, linearDamping: 2 }
  const { width, height } = useThree((s) => s.size)
  const curve = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()])
    c.curveType = 'chordal'
    return c
  }, [])
  const [dragged, drag] = useState(false)
  const [hovered, hover] = useState(false)

  useRopeJoint(fixed, j1, [[0, 0, 0], [0, 0, 0], 1])
  useRopeJoint(j1, j2, [[0, 0, 0], [0, 0, 0], 1])
  useRopeJoint(j2, j3, [[0, 0, 0], [0, 0, 0], 1])
  useSphericalJoint(j3, card, [[0, 0, 0], [0, CARD_H / 2 + 0.12, 0]])

  useEffect(() => {
    if (!hovered) return
    document.body.style.cursor = dragged ? 'grabbing' : 'grab'
    return () => { document.body.style.cursor = 'auto' }
  }, [hovered, dragged])

  useFrame((state, delta) => {
    if (dragged) {
      vec.set(state.pointer.x, state.pointer.y, 0.5).unproject(state.camera)
      dir.copy(vec).sub(state.camera.position).normalize()
      vec.add(dir.multiplyScalar(state.camera.position.length()))
      ;[card, j1, j2, j3, fixed].forEach((r) => r.current?.wakeUp())
      card.current?.setNextKinematicTranslation({ x: vec.x - dragged.x, y: vec.y - dragged.y, z: vec.z - dragged.z })
    }
    if (!fixed.current || !card.current) return
    ;[j1, j2].forEach((r) => {
      if (!r.current.lerped) r.current.lerped = new THREE.Vector3().copy(r.current.translation())
      const d = Math.max(0.1, Math.min(1, r.current.lerped.distanceTo(r.current.translation())))
      // factor <= 1: con pocos cuadros por segundo un factor mayor sobrepasa el objetivo y la cinta diverge
      r.current.lerped.lerp(r.current.translation(), Math.min(1, delta * (10 + d * 40)))
    })
    curve.points[0].copy(j3.current.translation())
    curve.points[1].copy(j2.current.lerped)
    curve.points[2].copy(j1.current.lerped)
    curve.points[3].copy(fixed.current.translation())
    band.current.geometry.setPoints(curve.getPoints(32))
    // que el carnet tienda a volver a mirar al frente
    ang.copy(card.current.angvel())
    rot.copy(card.current.rotation())
    card.current.setAngvel({ x: ang.x, y: ang.y - rot.y * 0.25, z: ang.z })
  })

  return (
    <>
      <group position={[0, 4.6, 0]}>
        <RigidBody ref={fixed} {...segment} type="fixed" />
        <RigidBody position={[0.5, 0, 0]} ref={j1} {...segment}><BallCollider args={[0.1]} /></RigidBody>
        <RigidBody position={[1, 0, 0]} ref={j2} {...segment}><BallCollider args={[0.1]} /></RigidBody>
        <RigidBody position={[1.5, 0, 0]} ref={j3} {...segment}><BallCollider args={[0.1]} /></RigidBody>
        <RigidBody position={[2, 0, 0]} ref={card} {...segment} type={dragged ? 'kinematicPosition' : 'dynamic'}>
          <CuboidCollider args={[CARD_W / 2, CARD_H / 2, 0.02]} />
          <group
            onPointerOver={() => hover(true)}
            onPointerOut={() => hover(false)}
            onPointerUp={(e) => { e.target.releasePointerCapture(e.pointerId); drag(false) }}
            onPointerDown={(e) => {
              e.target.setPointerCapture(e.pointerId)
              drag(new THREE.Vector3().copy(e.point).sub(vec.copy(card.current.translation())))
            }}
          >
            <mesh>
              <boxGeometry args={[CARD_W, CARD_H, 0.04]} />
              <meshPhysicalMaterial color="#0b1230" roughness={0.35} metalness={0.4} clearcoat={1} clearcoatRoughness={0.2} />
            </mesh>
            <mesh position={[0, 0, 0.0215]}>
              <planeGeometry args={[CARD_W, CARD_H]} />
              <meshPhysicalMaterial map={texture} roughness={0.4} metalness={0.1} clearcoat={1} clearcoatRoughness={0.15} />
            </mesh>
            {/* broche */}
            <mesh position={[0, CARD_H / 2 + 0.06, 0]}>
              <boxGeometry args={[0.28, 0.16, 0.06]} />
              <meshStandardMaterial color="#c9d6f5" metalness={0.9} roughness={0.25} />
            </mesh>
          </group>
        </RigidBody>
      </group>
      <mesh ref={band}>
        <meshLineGeometry />
        <meshLineMaterial color="#7ccbff" depthTest={false} resolution={[width, height]} lineWidth={0.22} />
      </mesh>
    </>
  )
}

// Compila los materiales sin bloquear la página y avisa a la presentación cuando el carnet ya se puede dibujar.
function Preparar({ alTerminar }) {
  const get = useThree((s) => s.get)
  useEffect(() => prepararEscena(get(), alTerminar), [get, alTerminar])
  return null
}

export default function Lanyard({ foto, lineas, activo = true }) {
  const texture = useCardTexture(foto, lineas)
  const [listo, setListo] = useState(false)
  const [perdido, setPerdido] = useState(false)
  const alTerminar = useCallback(() => {
    piezaLista('carnet')
    introFuera.then(() => setListo(true)) // el carnet cae cuando la portada se empieza a ver
  }, [])
  // La tarjeta gráfica se quedó sin recursos: se quita el carnet en vez de dejar un hueco roto.
  if (perdido) return null
  return (
    <Canvas camera={{ position: [0, 0, 13], fov: 25 }} gl={{ alpha: true, antialias: true }} dpr={[1, 1.5]} frameloop="never"
      onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', () => setPerdido(true), { once: true })}>
      <Ritmo activo={activo && listo} />
      <ambientLight intensity={Math.PI * 0.6} />
      <Physics gravity={[0, -40, 0]} timeStep={1 / 60} paused={!activo}>
        {texture && <Band texture={texture} />}
        {texture && !listo && <Preparar alTerminar={alTerminar} />}
      </Physics>
      <Environment resolution={256}>
        <Lightformer intensity={2} color="white" position={[0, -1, 5]} rotation={[0, 0, Math.PI / 3]} scale={[100, 0.1, 1]} />
        <Lightformer intensity={3} color="#7ccbff" position={[-1, -1, 1]} rotation={[0, 0, Math.PI / 3]} scale={[100, 0.1, 1]} />
        <Lightformer intensity={1.1} color="#ffb56b" position={[1, 1, 1]} rotation={[0, 0, Math.PI / 3]} scale={[100, 0.1, 1]} />
        <Lightformer intensity={8} color="white" position={[-10, 0, 14]} rotation={[0, Math.PI / 2, Math.PI / 3]} scale={[100, 10, 1]} />
      </Environment>
    </Canvas>
  )
}
