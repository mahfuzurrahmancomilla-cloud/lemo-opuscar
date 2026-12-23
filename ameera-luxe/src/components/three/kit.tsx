'use client'
import { Component, useEffect, useMemo, type ReactNode } from 'react'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

/** Rose metal: the models are gold in their files and take the brand colour here. */
export const METAL = '#dd8fa8'

export function useModel(url: string) {
  const gltf = useLoader(GLTFLoader, url, (l) => { l.setMeshoptDecoder(MeshoptDecoder) })
  return useMemo(() => gltf.scene.clone(true), [gltf])
}

/** A studio: soft key, strip rim lights and a dim room. No image download needed. */
export function Studio({ warm = true }: { warm?: boolean }) {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={[warm ? '#6d4a78' : '#8f8880']} />
      <Lightformer form="rect" intensity={5} color="#fff3f8" position={[-4, 3, 3]} scale={[3, 6, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={7} color="#ffffff" position={[4.500, 1, 1]} scale={[0.700, 7, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={2.500} color="#f3c4d8" position={[0, 5, -2]} scale={[8, 2, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={3} color="#e6d8fb" position={[-3.500, 0, -4]} scale={[1, 6, 1]} target={[0, 0, 0]} />
      {/* Behind the camera: what a flat metal face sees. Uneven on purpose, so light travels across it as it turns. */}
      <Lightformer form="rect" intensity={0.9} color="#eeb6cd" position={[0, 0.500, 8]} scale={[14, 9, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={3.200} color="#fff3f8" position={[-2.600, 1.500, 7.500]} rotation-z={0.350} scale={[1.300, 8, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={2.200} color="#efe3ff" position={[2.800, 0, 7.500]} rotation-z={0.350} scale={[0.600, 8, 1]} target={[0, 0, 0]} />
      <Lightformer form="circle" intensity={1.500} color="#d9b8ee" position={[2, -3, 4]} scale={3} target={[0, 0, 0]} />
    </Environment>
  )
}

/** Swaps costly refractive glass for a cheap clear coat on phones. */
export function useGlass(root: THREE.Object3D, lite: boolean) {
  useEffect(() => {
    root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined
      if (!m) return
      if (m.name === 'glass' || o.name === 'glass') {
        (o as THREE.Mesh).material = lite
          ? new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.2, clearcoat: 1, envMapIntensity: 2.2, depthWrite: false })
          : new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.02, transmission: 1, thickness: 0.22, ior: 1.42, envMapIntensity: 0.9, specularIntensity: 1 })
        o.renderOrder = 2
      } else if (o.name === 'liquid') {
        const dark = m.name === 'oil'
        ;(o as THREE.Mesh).material = new THREE.MeshPhysicalMaterial({ color: dark ? '#a56bb8' : '#ee8fb0', roughness: 0.16, clearcoat: 0.7, envMapIntensity: 0.8, emissive: dark ? '#7d4696' : '#d2658f', emissiveIntensity: 0.32 })
      } else { m.color.set(METAL); m.envMapIntensity = 1.35; m.roughness = 0.2 }
    })
  }, [root, lite])
}

export function Ready({ onReady }: { onReady: () => void }) {
  const gl = useThree((s) => s.gl)
  useEffect(() => { const id = requestAnimationFrame(() => requestAnimationFrame(onReady)); return () => cancelAnimationFrame(id) }, [gl, onReady])
  return null
}

/** If the phone cannot hold 30 fps, sharpness drops first; the page never stutters for the sake of an effect. */
export function Governor() {
  const setDpr = useThree((s) => s.setDpr)
  const box = useMemo(() => ({ t: 0, n: 0, level: 0 }), [])
  useFrame((_, dt) => {
    box.t += dt; box.n++
    if (box.t < 1.5) return
    const fps = box.n / box.t
    if (fps < 32 && box.level < 2) { box.level++; setDpr(box.level === 1 ? 1 : 0.7) }
    box.t = box.n = 0
  })
  return null
}

export class Catch extends Component<{ onFail: () => void; children: ReactNode }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  componentDidCatch() { this.props.onFail() }
  render() { return this.state.bad ? null : this.props.children }
}
