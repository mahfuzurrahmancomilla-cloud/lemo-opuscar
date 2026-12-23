'use client'
import { Suspense, useEffect, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Catch, Governor, METAL, Ready, Studio, useModel } from './kit'
import type { SceneProps } from './stage'

function Mark() {
  const g = useRef<THREE.Group>(null)
  const model = useModel('/models/emblem.glb')
  useEffect(() => model.traverse((o) => { ((o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined)?.color.set(METAL) }), [model])
  const start = useRef(0)
  useFrame((s, dt) => {
    if (!g.current) return
    start.current ||= s.clock.elapsedTime
    const t = s.clock.elapsedTime - start.current
    const intro = 1 - Math.exp(-t * 1.6)
    const scroll = Math.min(1, window.scrollY / window.innerHeight)
    // Arrives edge-on, turns to face you, then sways; scrolling carries it round.
    const y = (1 - intro) * -2.6 + Math.sin(t * 0.45) * 0.42 * intro + s.pointer.x * 0.28 + scroll * 1.9
    g.current.rotation.y = THREE.MathUtils.damp(g.current.rotation.y, y, 5, dt)
    g.current.rotation.x = THREE.MathUtils.damp(g.current.rotation.x, -s.pointer.y * 0.12 + 0.03, 4, dt)
    g.current.position.y = Math.sin(t * 0.7) * 0.035
  })
  return <group ref={g} rotation={[0, -2.6, 0]}><primitive object={model} /></group>
}
export default function EmblemScene({ active, lite, onReady, onFail }: SceneProps) {
  return (
    <Catch onFail={onFail}>
      <Canvas frameloop={active ? 'always' : 'never'} dpr={[1, lite ? 1.5 : 2]} camera={{ position: [0, 0, 6.2], fov: 30 }} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }} eventSource={typeof document === 'undefined' ? undefined : document.body} eventPrefix="client" aria-hidden>
        <Suspense fallback={null}><Mark /><Studio /><Ready onReady={onReady} /></Suspense>
        <Governor />
      </Canvas>
    </Catch>
  )
}
