import { Html, useCursor } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { VesselState } from '../chemistry/types';
import { useSimulation } from '../simulation/store';

const POSITIONS: Record<string, [number, number, number]> = {
  flask: [-1.55, 1.2, 0.25],
  beaker: [0.55, 1.2, 0.15],
  waste_beaker: [4.15, 1.2, -1.12],
};

const SCALES: Record<string, number> = {
  flask: 1,
  beaker: 1,
  waste_beaker: 0.72,
};

function Bubbles({ vessel, height }: { vessel: VesselState; height: number }) {
  const group = useRef<THREE.Group>(null);
  const active = vessel.co2Mmol > 0.2 || vessel.gasLabel !== null;
  useFrame((state) => {
    const node = group.current;
    if (!node) return;
    node.visible = active;
    if (!active) return;
    node.children.forEach((child, index) => {
      const phase = (state.clock.elapsedTime * 0.32 + index * 0.137) % 1;
      const jitter = Math.sin(state.clock.elapsedTime * 1.7 + index) * 0.015;
      child.position.y = 0.04 + phase * Math.max(0.12, height);
      child.position.x = Math.cos(index * 2.1) * (0.1 + phase * 0.09) + jitter;
      child.position.z = Math.sin(index * 1.7) * (0.1 + phase * 0.07);
      child.scale.setScalar(0.6 + phase * 0.5);
    });
  });
  return (
    <group ref={group}>
      {Array.from({ length: 12 }, (_, index) => (
        <mesh key={index}>
          <sphereGeometry args={[0.011, 8, 8]} />
          <meshStandardMaterial
            color="#f3fbff"
            emissive="#dff6ff"
            emissiveIntensity={0.35}
            transparent
            opacity={0.55}
          />
        </mesh>
      ))}
    </group>
  );
}

function Steam({ height, active }: { height: number; active: boolean }) {
  const group = useRef<THREE.Group>(null);
  useFrame((state) => {
    const node = group.current;
    if (!node) return;
    node.visible = active;
    if (!active) return;
    node.children.forEach((child, index) => {
      const phase = (state.clock.elapsedTime * 0.16 + index * 0.19) % 1;
      child.position.y = height + 0.1 + phase * 0.55;
      child.position.x = Math.sin(state.clock.elapsedTime * 0.5 + index) * 0.08;
      const material = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
      material.opacity = (1 - phase) * 0.13;
      child.scale.setScalar(0.5 + phase * 1.4);
    });
  });
  return (
    <group ref={group}>
      {Array.from({ length: 7 }, (_, index) => (
        <mesh key={index}>
          <sphereGeometry args={[0.05, 10, 10]} />
          <meshStandardMaterial
            color="#f6eee2"
            transparent
            opacity={0.1}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

function Flask({ scale = 1 }: { scale?: number }) {
  const geometry = useMemo(() => {
    const profile = [
      [0, 0],
      [0.29, 0],
      [0.32, 0.04],
      [0.32, 0.13],
      [0.25, 0.28],
      [0.13, 0.52],
      [0.1, 0.66],
      [0.1, 0.79],
      [0.135, 0.8],
    ] as const;
    const points = profile.map(([x, y]) => new THREE.Vector2(x * scale, y * scale));
    return new THREE.LatheGeometry(points, 48);
  }, [scale]);

  return (
    <group>
      <mesh geometry={geometry} castShadow>
        <meshStandardMaterial
          color="#cfe7ea"
          roughness={0.06}
          metalness={0.08}
          transparent
          opacity={0.2}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, 0.8 * scale, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.132 * scale, 0.009 * scale, 8, 32]} />
        <meshStandardMaterial color="#e7f5f5" roughness={0.1} transparent opacity={0.55} />
      </mesh>
    </group>
  );
}

function Beaker({ scale = 1 }: { scale?: number }) {
  return (
    <group>
      <mesh position={[0, 0.31 * scale, 0]} castShadow>
        <cylinderGeometry args={[0.33 * scale, 0.3 * scale, 0.62 * scale, 40, 1, true]} />
        <meshStandardMaterial
          color="#cfe7ea"
          roughness={0.06}
          metalness={0.08}
          transparent
          opacity={0.2}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, 0.02 * scale, 0]}>
        <cylinderGeometry args={[0.3 * scale, 0.3 * scale, 0.035 * scale, 40]} />
        <meshStandardMaterial color="#dceff0" roughness={0.1} transparent opacity={0.3} />
      </mesh>
      <mesh position={[0, 0.62 * scale, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.33 * scale, 0.008 * scale, 8, 36]} />
        <meshStandardMaterial color="#e7f5f5" roughness={0.1} transparent opacity={0.55} />
      </mesh>
      {[0.2, 0.34, 0.48].map((y) => (
        <mesh key={y} position={[0.3 * scale, y * scale, 0]} rotation={[0, 0, 0]}>
          <boxGeometry args={[0.012 * scale, 0.006 * scale, 0.14 * scale]} />
          <meshBasicMaterial color="#d9edef" transparent opacity={0.45} />
        </mesh>
      ))}
    </group>
  );
}

function Vessel({ vessel, active }: { vessel: VesselState; active: boolean }) {
  const setActiveVessel = useSimulation((state) => state.setActiveVessel);
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);
  const position = POSITIONS[vessel.id] ?? [0, 1.2, 0];
  const scale = SCALES[vessel.id] ?? 1;
  const isFlask = vessel.id === 'flask';
  const ratio = Math.min(1, vessel.volumeMl / Math.max(1, vessel.capacityMl));
  const liquidHeight = Math.max(0.015, ratio * (isFlask ? 0.58 : 0.5)) * scale;
  const radius = (isFlask ? 0.255 : 0.3) * scale;
  const baseY = 0.045 * scale;
  const glassTop = (isFlask ? 0.82 : 0.63) * scale;

  return (
    <group
      position={position}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(event) => {
        event.stopPropagation();
        setActiveVessel(vessel.id);
      }}
    >
      <group scale={1}>
        {isFlask ? <Flask scale={scale} /> : <Beaker scale={scale} />}

        {vessel.volumeMl > 0.05 && (
          <group>
            <mesh position={[0, baseY + liquidHeight / 2, 0]}>
              <cylinderGeometry args={[radius * 0.94, radius, liquidHeight, 36]} />
              <meshStandardMaterial
                color={vessel.color}
                roughness={0.18}
                metalness={0.02}
                transparent
                opacity={Math.min(0.94, Math.max(0.7, vessel.opacity))}
                emissive={vessel.color}
                emissiveIntensity={0.16}
              />
            </mesh>
            <mesh position={[0, baseY + liquidHeight, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[radius * 0.97, 36]} />
              <meshStandardMaterial
                color={vessel.color}
                transparent
                opacity={0.75}
                roughness={0.12}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        )}

        {vessel.precipitateLabel && (
          <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[radius * 0.92, 32]} />
            <meshStandardMaterial color="#ece7db" roughness={0.85} transparent opacity={0.8} />
          </mesh>
        )}

        <Bubbles vessel={vessel} height={liquidHeight} />
        <Steam height={glassTop} active={vessel.temperatureC > 48} />

        <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.36 * scale, active || hovered ? 0.014 : 0.008, 8, 48]} />
          <meshBasicMaterial
            color={active ? '#e9b86b' : hovered ? '#e88fb4' : '#5d4a3b'}
            transparent
            opacity={active ? 0.95 : hovered ? 0.75 : 0.45}
            toneMapped={false}
          />
        </mesh>

        <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.37 * scale, 0.8 * scale, 48]} />
          <meshBasicMaterial
            color={active ? '#e9b86b' : '#e88fb4'}
            transparent
            opacity={active ? 0.12 : 0.035}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>

      {vessel.id !== 'waste_beaker' && (
        <Html
          center
          sprite
          distanceFactor={8}
          position={[0, glassTop + 0.34, 0]}
          className="scene-label"
        >
          <strong>{vessel.name}</strong>
          <span className="ph">pH {vessel.ph.toFixed(2)}</span>
          <div>{vessel.volumeMl.toFixed(1)} mL · {vessel.temperatureC.toFixed(0)} °C</div>
        </Html>
      )}
    </group>
  );
}

export function Vessels() {
  const vessels = useSimulation((state) => state.lab.vessels);
  const activeVesselId = useSimulation((state) => state.lab.activeVesselId);
  return (
    <group>
      {Object.values(vessels).map((vessel) => (
        <Vessel
          key={vessel.id}
          vessel={vessel}
          active={vessel.id === activeVesselId}
        />
      ))}
    </group>
  );
}
