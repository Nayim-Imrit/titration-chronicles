import { ContactShadows, OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Suspense } from 'react';
import * as THREE from 'three';
import { Apparatus } from './Apparatus';
import { Bench } from './Bench';
import { Effects } from './Effects';
import { Pip } from './Pip';
import { Room } from './Room';
import { Vessels } from './Vessels';

function Lighting() {
  return (
    <>
      <ambientLight intensity={0.42} color="#ffd9b0" />
      <hemisphereLight args={['#ffe0bd', '#1a100c', 0.55]} />
      <spotLight
        position={[5.6, 8.2, 6.4]}
        angle={0.48}
        penumbra={0.7}
        intensity={95}
        color="#ffd6a3"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0004}
      />
      <spotLight
        position={[-6.4, 5.6, 4.6]}
        angle={0.55}
        penumbra={0.8}
        intensity={32}
        color="#83c9c0"
      />
      <spotLight
        position={[1.2, 6.4, -5.8]}
        angle={0.7}
        penumbra={0.9}
        intensity={45}
        color="#e88fb4"
      />
      <pointLight position={[0, 2.4, 2.6]} intensity={9} distance={7} decay={2} color="#ffc98b" />
    </>
  );
}

export function LabScene() {
  return (
    <Canvas
      shadows
      dpr={[1, 1.7]}
      camera={{ position: [6.5, 4.4, 8.0], fov: 38, near: 0.1, far: 60 }}
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.06;
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
    >
      <color attach="background" args={['#0d0907']} />
      <fog attach="fog" args={['#150e0a', 11, 29]} />
      <Lighting />
      <Suspense fallback={null}>
        <Room />
        <Bench />
        <Vessels />
        <Apparatus />
        <Pip />
        <ContactShadows
          position={[0, 0.012, 0.2]}
          opacity={0.52}
          scale={22}
          blur={2.6}
          far={5}
          resolution={512}
          color="#000000"
        />
        <Effects />
      </Suspense>
      <OrbitControls
        makeDefault
        target={[0, 1.65, 0]}
        enablePan={false}
        enableDamping
        dampingFactor={0.06}
        minDistance={6.2}
        maxDistance={14}
        minPolarAngle={0.7}
        maxPolarAngle={Math.PI / 2.06}
      />
    </Canvas>
  );
}
