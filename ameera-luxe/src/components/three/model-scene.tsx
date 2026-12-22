'use client'
import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { Bounds, Center, OrbitControls } from '@react-three/drei'
import { Catch, Ready, Studio, useModel } from './kit'
import type { SceneProps } from './stage'

function Model({ url }: { url: string }) { return <primitive object={useModel(url)} /> }

/** Shows a product's own GLB, when the shop has uploaded one. */
export default function ModelScene({ active, lite, onReady, onFail, url }: SceneProps) {
  return (
    <Catch onFail={onFail}>
      <Canvas frameloop={active ? 'always' : 'never'} dpr={[1, lite ? 1.5 : 2]} camera={{ position: [0, 0.4, 5], fov: 32 }} gl={{ alpha: true }} aria-hidden>
        <Suspense fallback={null}><Bounds fit clip observe margin={1.25}><Center><Model url={url!} /></Center></Bounds><Studio warm={false} /><Ready onReady={onReady} /></Suspense>
        <OrbitControls makeDefault enablePan={false} enableZoom={false} autoRotate autoRotateSpeed={1.2} />
      </Canvas>
    </Catch>
  )
}
