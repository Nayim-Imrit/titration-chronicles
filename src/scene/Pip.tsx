import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useSimulation } from '../simulation/store';
import type { StationId } from '../chemistry/types';
import type { PipMood } from '../simulation/types';

const STATION_POSITIONS: Record<StationId, [number, number, number]> = {
  bench: [-2.75, 1.24, 1.2],
  fume_hood: [4.05, 1.24, 0.35],
  sink: [-4.2, 1.24, 0.55],
  eyewash: [-5.9, 1.24, -1.5],
  stirrer: [1.55, 1.24, 0.75],
  observation_tank: [2.95, 1.24, 1.15],
};

const MOOD_COLOR: Record<PipMood, string> = {
  curious: '#83c9c0',
  focused: '#e9b86b',
  cheerful: '#e88fb4',
  sheepish: '#ffb35c',
  triumphant: '#9fd6a2',
};

export function Pip() {
  const pipStation = useSimulation((state) => state.lab.pipStation);
  const pipMood = useSimulation((state) => state.pipMood);
  const lastDecision = useSimulation((state) => state.lastDecision);
  const refusal = useSimulation((state) => state.refusal);
  const runState = useSimulation((state) => state.runState);

  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null);
  const antenna = useRef<THREE.Mesh>(null);
  const shakeTimer = useRef(0);

  useEffect(() => {
    if (refusal) shakeTimer.current = 1.15;
  }, [refusal?.nonce]);

  useFrame((state, delta) => {
    if (!group.current || !body.current || !head.current) return;
    const target = STATION_POSITIONS[pipStation] ?? STATION_POSITIONS.bench;
    group.current.position.lerp(new THREE.Vector3(...target), 1 - Math.exp(-2.4 * delta));
    const bob = Math.sin(state.clock.elapsedTime * 1.6) * 0.012;
    body.current.position.y = bob;
    body.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.9) * 0.015;

    if (shakeTimer.current > 0) {
      shakeTimer.current = Math.max(0, shakeTimer.current - delta);
      head.current.rotation.y = Math.sin(state.clock.elapsedTime * 34) * 0.34 * Math.min(1, shakeTimer.current);
      head.current.rotation.z = Math.sin(state.clock.elapsedTime * 22) * 0.08;
    } else {
      head.current.rotation.y = THREE.MathUtils.lerp(head.current.rotation.y, Math.sin(state.clock.elapsedTime * 0.55) * 0.12, 0.08);
      head.current.rotation.z = THREE.MathUtils.lerp(head.current.rotation.z, 0, 0.1);
    }

    if (eyes.current) {
      const blink = Math.sin(state.clock.elapsedTime * 1.9) > 0.94 ? 0.16 : 1;
      eyes.current.scale.y = THREE.MathUtils.lerp(eyes.current.scale.y, blink, 0.35);
    }
    if (antenna.current) {
      antenna.current.rotation.z = Math.sin(state.clock.elapsedTime * 2.2) * 0.14;
    }
  });

  const eyeColor = MOOD_COLOR[pipMood];
  const thought = runState === 'complete'
    ? 'Shift complete. Every number in the notebook is real.'
    : lastDecision?.intent.thought;

  return (
    <group ref={group} position={STATION_POSITIONS.bench}>
      <group ref={body}>
        <mesh position={[0, 0.27, 0]} castShadow>
          <capsuleGeometry args={[0.105, 0.16, 8, 18]} />
          <meshStandardMaterial color="#eee2d2" roughness={0.32} metalness={0.12} />
        </mesh>
        <mesh position={[0, 0.27, -0.075]} castShadow>
          <boxGeometry args={[0.16, 0.18, 0.07]} />
          <meshStandardMaterial color="#45342a" roughness={0.35} metalness={0.42} />
        </mesh>
        <mesh position={[0, 0.29, 0.102]}>
          <boxGeometry args={[0.11, 0.05, 0.012]} />
          <meshStandardMaterial color={eyeColor} emissive={eyeColor} emissiveIntensity={1.8} toneMapped={false} />
        </mesh>

        <group ref={head} position={[0, 0.61, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.155, 32, 24]} />
            <meshStandardMaterial color="#f4eadb" roughness={0.26} metalness={0.08} />
          </mesh>
          <mesh position={[0, 0.008, 0.105]} scale={[1, 0.66, 0.5]}>
            <sphereGeometry args={[0.125, 28, 20]} />
            <meshStandardMaterial color="#15100e" roughness={0.12} metalness={0.65} />
          </mesh>
          <group ref={eyes} position={[0, 0.012, 0.2]}>
            {[-0.048, 0.048].map((x) => (
              <mesh key={x} position={[x, 0, 0]}>
                <sphereGeometry args={[0.019, 12, 12]} />
                <meshStandardMaterial color={eyeColor} emissive={eyeColor} emissiveIntensity={3} toneMapped={false} />
              </mesh>
            ))}
          </group>
          <mesh position={[0, 0.145, 0]} ref={antenna} rotation={[0, 0, 0]}>
            <cylinderGeometry args={[0.008, 0.008, 0.13, 8]} />
            <meshStandardMaterial color="#6b5140" roughness={0.3} metalness={0.6} />
          </mesh>
          <mesh position={[0, 0.218, 0]}>
            <sphereGeometry args={[0.027, 14, 14]} />
            <meshStandardMaterial color={eyeColor} emissive={eyeColor} emissiveIntensity={3} toneMapped={false} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.16, 0, 0]} rotation={[0, 0, side * 0.2]}>
              <sphereGeometry args={[0.035, 12, 12]} />
              <meshStandardMaterial color="#d8c4ad" roughness={0.4} metalness={0.3} />
            </mesh>
          ))}
        </group>

        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.14, 0.28, 0]}>
            <mesh rotation={[0, 0, side * 0.32]} castShadow>
              <capsuleGeometry args={[0.027, 0.13, 6, 12]} />
              <meshStandardMaterial color="#e5d5c0" roughness={0.35} />
            </mesh>
            <mesh position={[side * 0.045, -0.1, 0]}>
              <sphereGeometry args={[0.04, 14, 14]} />
              <meshStandardMaterial color="#3d2d24" roughness={0.4} metalness={0.25} />
            </mesh>
          </group>
        ))}

        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.07, 0.08, 0.02]} castShadow>
            <sphereGeometry args={[0.055, 14, 12]} />
            <meshStandardMaterial color="#392a22" roughness={0.4} metalness={0.25} />
          </mesh>
        ))}
      </group>

      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.16, 0.28, 32]} />
        <meshBasicMaterial color={eyeColor} transparent opacity={0.16} depthWrite={false} toneMapped={false} />
      </mesh>

      {thought && (
        <Html
          center
          sprite
          distanceFactor={9}
          position={[-0.3, 1.05, 0]}
          className="pip-bubble"
        >
          <span className="who">Pip · {pipMood}</span>
          {thought.length > 150 ? `${thought.slice(0, 147)}…` : thought}
        </Html>
      )}
    </group>
  );
}
