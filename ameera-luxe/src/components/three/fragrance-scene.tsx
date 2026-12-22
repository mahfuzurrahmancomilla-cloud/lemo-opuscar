'use client'
import { Suspense, useEffect, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import { Catch, Governor, Ready, Studio, useGlass, useModel } from './kit'
import type { SceneProps } from './stage'

const spin = { v: 0, a: 0 }

function Bottle({ url, x, z, focus, lite, phase }: { url: string; x: number; z: number; focus: boolean; lite: boolean; phase: number }) {
  const g = useRef<THREE.Group>(null)
  const model = useModel(url)
  useGlass(model, lite)
  useFrame((s, dt) => {
    if (!g.current) return
    const k = focus ? 1 : 0.86
    g.current.position.x = THREE.MathUtils.damp(g.current.position.x, x, 3.2, dt)
    g.current.position.z = THREE.MathUtils.damp(g.current.position.z, z, 3.2, dt)
    g.current.position.y = -1.32 + (focus ? 0.07 + Math.sin(s.clock.elapsedTime * 0.8 + phase) * 0.035 : 0)
    g.current.scale.setScalar(THREE.MathUtils.damp(g.current.scale.x, k, 4, dt))
    g.current.rotation.y = (focus ? spin.a : spin.a * 0.25) + phase
  })
  return <group ref={g} position={[x, -1.32, z]}><primitive object={model} /></group>
}
function Turntable() {
  const el = useThree((s) => s.gl.domElement)
  useEffect(() => {
    let last: number | null = null
    const down = (e: PointerEvent) => { last = e.clientX; el.setPointerCapture(e.pointerId) }
    const move = (e: PointerEvent) => { if (last == null) return; spin.v = (e.clientX - last) * 0.0095 * 60; spin.a += (e.clientX - last) * 0.0095; last = e.clientX }
    const up = () => { last = null }
    el.style.touchAction = 'pan-y'; el.style.cursor = 'grab'
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up) }
  }, [el])
  useFrame((_, dt) => { spin.v = THREE.MathUtils.damp(spin.v, 0.22, 2.2, dt); spin.a += spin.v * Math.min(dt, 0.05) })
  return null
}
export default function FragranceScene({ active, lite, onReady, onFail, pick }: SceneProps) {
  const attar = pick === 'attar'
  return (
    <Catch onFail={onFail}>
      <Canvas frameloop={active ? 'always' : 'never'} dpr={[1, lite ? 1.5 : 1.8]} camera={{ position: [0.2, 0.55, 9.3], fov: 27 }} gl={{ antialias: true, powerPreference: 'high-performance' }} aria-hidden>
        {/* Opaque and the same colour as the page: clear glass needs something behind it to refract. */}
        <color attach="background" args={['#241c18']} />
        <Suspense fallback={null}>
          <Bottle url="/models/perfume.glb" x={attar ? 1.15 : -0.35} z={attar ? -1.1 : 0.4} focus={!attar} lite={lite} phase={0} />
          <Bottle url="/models/attar.glb" x={attar ? -0.3 : 1.25} z={attar ? 0.5 : -0.9} focus={attar} lite={lite} phase={0.6} />
          <mesh position={[0.3, -1.5, 0]} receiveShadow><cylinderGeometry args={[2.05, 2.1, 0.26, 96]} /><meshStandardMaterial color="#5a4537" roughness={0.5} metalness={0.05} envMapIntensity={0.8} /></mesh>
          <ContactShadows position={[0.3, -1.365, 0]} scale={3.9} blur={2.2} opacity={0.75} far={1.6} resolution={lite ? 256 : 512} color="#120b07" frames={lite ? 40 : Infinity} />
          <spotLight position={[-3, 5, 4]} intensity={45} angle={0.5} penumbra={1} color="#ffe9c9" />
          <Studio /><Ready onReady={onReady} />
        </Suspense>
        <Turntable /><Governor />
      </Canvas>
    </Catch>
  )
}
