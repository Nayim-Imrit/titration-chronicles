import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { REAGENTS } from '../chemistry/reagents';
import type { ReagentId } from '../chemistry/types';
import { useSimulation } from '../simulation/store';

function BuretteDroplet() {
  const drop = useRef<THREE.Mesh>(null);
  const progress = useRef(1);
  const lastStep = useRef(-1);
  const clockStep = useSimulation((state) => state.clock.step);
  const lastDecision = useSimulation((state) => state.lastDecision);

  useEffect(() => {
    if (!lastDecision || lastDecision.intent.action !== 'TITRATE_DROP') return;
    if (lastStep.current === clockStep) return;
    lastStep.current = clockStep;
    progress.current = 0;
  }, [clockStep, lastDecision]);

  useFrame((_, delta) => {
    if (!drop.current) return;
    if (progress.current >= 1) {
      drop.current.visible = false;
      return;
    }
    progress.current = Math.min(1, progress.current + delta * 1.35);
    const p = progress.current;
    drop.current.visible = true;
    drop.current.position.y = THREE.MathUtils.lerp(2.57, 2.02, p);
    const material = drop.current.material as THREE.MeshStandardMaterial;
    material.opacity = 0.85 * (1 - p * 0.25);
    drop.current.scale.setScalar(0.5 + p * 0.4);
  });

  return (
    <mesh ref={drop} position={[-1.55, 2.57, -0.55]} visible={false}>
      <sphereGeometry args={[0.035, 12, 12]} />
      <meshStandardMaterial color="#dff6fb" emissive="#a9e4f0" emissiveIntensity={0.5} transparent opacity={0.85} />
    </mesh>
  );
}

export function BuretteAssembly() {
  const burette = useSimulation((state) => state.lab.burette);
  const ratio = Math.min(1, burette.volumeMl / Math.max(1, burette.capacityMl));
  const liquidHeight = 0.03 + ratio * 1.08;
  const liquidCenter = 2.67 + liquidHeight / 2;

  return (
    <group>
      <group position={[-2.35, 1.2, -0.55]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.24, 0.28, 0.06, 32]} />
          <meshStandardMaterial color="#2e231d" roughness={0.32} metalness={0.55} />
        </mesh>
        <mesh position={[0, 1.34, 0]} castShadow>
          <cylinderGeometry args={[0.022, 0.022, 2.68, 12]} />
          <meshStandardMaterial color="#9b8a78" roughness={0.2} metalness={0.88} />
        </mesh>
        {[1.65, 2.25].map((y) => (
          <mesh key={y} position={[0.4, y, 0]} castShadow>
            <boxGeometry args={[0.8, 0.045, 0.045]} />
            <meshStandardMaterial color="#a28f7b" roughness={0.25} metalness={0.75} />
          </mesh>
        ))}
        {[1.65, 2.25].map((y) => (
          <mesh key={`clamp-${y}`} position={[0.77, y, 0]}>
            <torusGeometry args={[0.07, 0.018, 8, 18]} />
            <meshStandardMaterial color="#4b3a2c" roughness={0.4} metalness={0.5} />
          </mesh>
        ))}
      </group>

      <group position={[-1.55, 0, -0.55]}>
        <mesh position={[0, 3.3, 0]} castShadow>
          <cylinderGeometry args={[0.048, 0.048, 1.3, 20, 1, true]} />
          <meshStandardMaterial
            color="#d8eef0"
            roughness={0.05}
            metalness={0.1}
            transparent
            opacity={0.22}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        {burette.volumeMl > 0.02 && (
          <mesh position={[0, liquidCenter, 0]}>
            <cylinderGeometry args={[0.032, 0.032, liquidHeight, 18]} />
            <meshStandardMaterial color="#cfe9ef" roughness={0.12} transparent opacity={0.78} />
          </mesh>
        )}
        <mesh position={[0, 2.63, 0]}>
          <coneGeometry args={[0.045, 0.11, 16]} />
          <meshStandardMaterial color="#e2f2f3" roughness={0.06} transparent opacity={0.4} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 2.58, 0]}>
          <cylinderGeometry args={[0.075, 0.06, 0.05, 16]} />
          <meshStandardMaterial color="#4b382d" roughness={0.35} metalness={0.55} />
        </mesh>
        <mesh position={[0.1, 2.58, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.018, 0.018, 0.18, 10]} />
          <meshStandardMaterial color="#caa475" roughness={0.22} metalness={0.7} />
        </mesh>
        <mesh position={[0, 3.96, 0]}>
          <cylinderGeometry args={[0.075, 0.06, 0.06, 16]} />
          <meshStandardMaterial color="#4b382d" roughness={0.35} metalness={0.55} />
        </mesh>
        {Array.from({ length: 11 }, (_, index) => (
          <mesh key={index} position={[0.052, 2.72 + index * 0.1, 0]}>
            <boxGeometry args={[0.028, 0.005, 0.005]} />
            <meshBasicMaterial color="#d8eff2" transparent opacity={0.55} />
          </mesh>
        ))}
      </group>

      <Html
        center
        sprite
        distanceFactor={9}
        position={[-1.55, 4.18, -0.55]}
        className="scene-label"
      >
        <strong>Burette</strong> · {burette.label.replace('Sodium hydroxide, ', 'NaOH ')}
        <span className="ph">{burette.volumeMl.toFixed(1)} mL</span>
      </Html>

      <BuretteDroplet />
    </group>
  );
}

function HoodFan() {
  const fanOn = useSimulation((state) => state.lab.hoodFanOn);
  const blades = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (blades.current) blades.current.rotation.z += (fanOn ? 7 : 0.18) * delta;
  });
  return (
    <group position={[0, 1.92, -0.55]}>
      <mesh>
        <torusGeometry args={[0.3, 0.028, 10, 36]} />
        <meshStandardMaterial color="#3f342c" roughness={0.4} metalness={0.5} />
      </mesh>
      <group ref={blades}>
        {[0, 1, 2].map((index) => (
          <mesh key={index} rotation={[0, 0, (index * Math.PI) / 3]}>
            <boxGeometry args={[0.42, 0.075, 0.015]} />
            <meshStandardMaterial color="#b5a28e" roughness={0.32} metalness={0.62} />
          </mesh>
        ))}
        <mesh>
          <cylinderGeometry args={[0.06, 0.06, 0.05, 16]} />
          <meshStandardMaterial color="#2c241e" roughness={0.4} metalness={0.6} />
        </mesh>
      </group>
      <mesh position={[0, -0.4, 0]}>
        <sphereGeometry args={[0.025, 10, 10]} />
        <meshStandardMaterial
          color={fanOn ? '#9fd6a2' : '#ffb35c'}
          emissive={fanOn ? '#9fd6a2' : '#ffb35c'}
          emissiveIntensity={2.2}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

export function FumeHood() {
  const fanOn = useSimulation((state) => state.lab.hoodFanOn);
  return (
    <group position={[4.25, 1.19, -1.55]} rotation={[0, 0.22, 0]}>
      <mesh position={[0, 1.15, -0.66]} receiveShadow>
        <boxGeometry args={[2.42, 2.3, 0.06]} />
        <meshStandardMaterial color="#16110e" roughness={0.88} />
      </mesh>
      {[-1.2, 1.2].map((x) => (
        <mesh key={x} position={[x, 1.15, 0]} castShadow>
          <boxGeometry args={[0.08, 2.3, 1.34]} />
          <meshStandardMaterial color="#2d231d" roughness={0.42} metalness={0.45} />
        </mesh>
      ))}
      <mesh position={[0, 2.3, 0]} castShadow>
        <boxGeometry args={[2.48, 0.12, 1.4]} />
        <meshStandardMaterial color="#291f19" roughness={0.4} metalness={0.4} />
      </mesh>
      <mesh position={[0, 2.05, 0.66]}>
        <boxGeometry args={[2.24, 0.48, 0.03]} />
        <meshStandardMaterial color="#d5e6e6" roughness={0.05} metalness={0.1} transparent opacity={0.16} />
      </mesh>
      <mesh position={[0, 2.29, 0.66]}>
        <boxGeometry args={[2.3, 0.04, 0.06]} />
        <meshStandardMaterial color="#b9a58e" roughness={0.3} metalness={0.55} />
      </mesh>
      <mesh position={[0, 0.02, 0.06]} receiveShadow>
        <boxGeometry args={[2.2, 0.04, 1.2]} />
        <meshStandardMaterial color="#4b4038" roughness={0.7} />
      </mesh>

      <group position={[0, 0, 0.02]}>
        <HoodFan />
      </group>

      <mesh position={[0, 2.22, 0.67]}>
        <boxGeometry args={[2.1, 0.025, 0.025]} />
        <meshStandardMaterial
          color={fanOn ? '#9fd6a2' : '#ffb35c'}
          emissive={fanOn ? '#9fd6a2' : '#ffb35c'}
          emissiveIntensity={2.4}
          toneMapped={false}
        />
      </mesh>
      <pointLight
        position={[0, 2.1, 0.3]}
        color={fanOn ? '#b6e6c4' : '#ffc98b'}
        intensity={5}
        distance={2.2}
        decay={2}
      />

      <Html center sprite distanceFactor={10} position={[-1.02, 2.62, 0.9]} className="scene-label">
        <strong>Fume hood</strong> · {fanOn ? 'fan on' : 'fan off'}
      </Html>
    </group>
  );
}

const SHELF_REAGENTS: ReagentId[] = [
  'hcl_0_1m',
  'hcl_1m',
  'hcl_12m',
  'naoh_0_1m',
  'naoh_1m',
  'h2so4_18m',
  'ammonia_15m',
  'bromine',
  'cuso4_0_5m',
];

function ReagentBottle({ id, x, y, z }: { id: ReagentId; x: number; y: number; z: number }) {
  const reagent = REAGENTS[id];
  const height = reagent.concentrated ? 0.36 : 0.3;
  return (
    <group position={[x, y, z]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.075, 0.075, height, 16]} />
        <meshStandardMaterial
          color={reagent.color}
          roughness={0.12}
          metalness={0.05}
          transparent
          opacity={0.76}
          emissive={reagent.color}
          emissiveIntensity={0.08}
        />
      </mesh>
      <mesh position={[0, height / 2 + 0.035, 0]}>
        <cylinderGeometry args={[0.045, 0.045, 0.07, 12]} />
        <meshStandardMaterial color="#2d231d" roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0, 0.077]}>
        <planeGeometry args={[0.095, 0.115]} />
        <meshBasicMaterial color={reagent.labelColor} toneMapped={false} />
      </mesh>
      {reagent.hazard !== 'None' && (
        <mesh position={[0.055, height / 2 + 0.01, 0.08]}>
          <circleGeometry args={[0.018, 12]} />
          <meshBasicMaterial color="#ffb35c" toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

export function ReagentWall() {
  return (
    <group position={[0, 0, -6.12]}>
      {[2.62, 3.28].map((y) => (
        <mesh key={y} position={[0, y, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.7, 0.06, 0.34]} />
          <meshStandardMaterial color="#3b2a20" roughness={0.4} metalness={0.2} />
        </mesh>
      ))}
      {[2.24, 3.0].map((y) => (
        <mesh key={`bracket-${y}`} position={[0, y, -0.05]}>
          <boxGeometry args={[5.8, 0.035, 0.2]} />
          <meshStandardMaterial color="#4e392b" roughness={0.5} metalness={0.3} />
        </mesh>
      ))}
      {SHELF_REAGENTS.slice(0, 5).map((id, index) => (
        <ReagentBottle key={id} id={id} x={-2.35 + index * 1.18} y={2.8} z={0.02} />
      ))}
      {SHELF_REAGENTS.slice(5).map((id, index) => (
        <ReagentBottle key={id} id={id} x={-2.05 + index * 1.45} y={3.46} z={0.02} />
      ))}
      <Html center sprite distanceFactor={11} position={[0, 3.85, 0.1]} className="scene-label">
        <strong>Reagent wall</strong> · 9 of 13 stocks
      </Html>
    </group>
  );
}

export function Sink() {
  return (
    <group position={[-4.25, 1.19, 0.35]}>
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[1.15, 0.06, 0.9]} />
        <meshStandardMaterial color="#b7aa98" roughness={0.28} metalness={0.25} />
      </mesh>
      <mesh position={[0, 0.005, 0]}>
        <boxGeometry args={[0.98, 0.03, 0.72]} />
        <meshStandardMaterial color="#3a322c" roughness={0.5} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.52, -0.34]} castShadow>
        <cylinderGeometry args={[0.025, 0.025, 0.95, 12]} />
        <meshStandardMaterial color="#aeb4b2" roughness={0.16} metalness={0.9} />
      </mesh>
      <mesh position={[0, 0.96, -0.17]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.34, 12]} />
        <meshStandardMaterial color="#aeb4b2" roughness={0.16} metalness={0.9} />
      </mesh>
      {[-0.28, 0.28].map((x) => (
        <mesh key={x} position={[x, 0.24, -0.34]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.18, 12]} />
          <meshStandardMaterial color="#b88d60" roughness={0.3} metalness={0.65} />
        </mesh>
      ))}
    </group>
  );
}

export function Eyewash() {
  return (
    <group position={[-7.18, 2.25, -1.55]} rotation={[0, Math.PI / 2, 0]}>
      <mesh>
        <boxGeometry args={[0.82, 0.46, 0.08]} />
        <meshStandardMaterial color="#25372c" roughness={0.5} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.16, 0.05]}>
        <planeGeometry args={[0.66, 0.09]} />
        <meshBasicMaterial color="#9fd6a2" transparent opacity={0.45} toneMapped={false} />
      </mesh>
      {[-0.2, 0.2].map((x) => (
        <group key={x} position={[x, -0.08, 0.12]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.045, 0.06, 0.1, 14]} />
            <meshStandardMaterial color="#9fd6a2" roughness={0.3} metalness={0.5} />
          </mesh>
          <mesh position={[0, -0.08, 0]}>
            <sphereGeometry args={[0.035, 12, 12]} />
            <meshStandardMaterial color="#83c9c0" emissive="#83c9c0" emissiveIntensity={0.5} />
          </mesh>
        </group>
      ))}
      <Html center sprite distanceFactor={9} position={[0, 0.42, 0]} className="scene-label">
        <strong>Eyewash</strong>
      </Html>
    </group>
  );
}

export function ObservationTank() {
  return (
    <group position={[2.85, 1.19, 1.08]}>
      <mesh position={[0, 0.26, 0]}>
        <boxGeometry args={[0.72, 0.52, 0.72]} />
        <meshStandardMaterial color="#cfe7ea" roughness={0.05} transparent opacity={0.17} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.18, 0]}>
        <boxGeometry args={[0.66, 0.36, 0.66]} />
        <meshStandardMaterial color="#4f9aa1" roughness={0.15} transparent opacity={0.38} emissive="#2a7a84" emissiveIntensity={0.25} />
      </mesh>
      <mesh position={[0, 0.53, 0]}>
        <boxGeometry args={[0.78, 0.04, 0.78]} />
        <meshStandardMaterial color="#3b312a" roughness={0.4} metalness={0.4} />
      </mesh>
    </group>
  );
}

export function Burner() {
  const heatLevel = useSimulation((state) => state.lab.vessels.flask?.heatLevel ?? 0);
  const flame = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!flame.current) return;
    flame.current.visible = heatLevel > 0;
    if (heatLevel > 0) {
      const pulse = 0.9 + Math.sin(state.clock.elapsedTime * 9) * 0.08;
      flame.current.scale.set(1, pulse, 1);
    }
  });
  return (
    <group position={[-0.55, 1.19, -0.16]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.14, 0.17, 0.07, 24]} />
        <meshStandardMaterial color="#332722" roughness={0.35} metalness={0.55} />
      </mesh>
      <mesh position={[0, 0.17, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.045, 0.28, 16]} />
        <meshStandardMaterial color="#8e8275" roughness={0.3} metalness={0.75} />
      </mesh>
      <group ref={flame} position={[0, 0.36, 0]} visible={false}>
        <mesh position={[0, 0.11, 0]}>
          <coneGeometry args={[0.055, 0.24, 14]} />
          <meshBasicMaterial color="#7ec8ff" transparent opacity={0.72} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.08, 0]}>
          <coneGeometry args={[0.028, 0.14, 12]} />
          <meshBasicMaterial color="#ffd9a0" transparent opacity={0.95} toneMapped={false} />
        </mesh>
        <pointLight color="#ffb35c" intensity={3} distance={1.4} decay={2} />
      </group>
    </group>
  );
}

export function Stirrer() {
  const stirring = useSimulation((state) => state.lab.vessels.flask?.stirring ?? false);
  const disc = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (disc.current) disc.current.rotation.y += (stirring ? 8 : 0.2) * delta;
  });
  return (
    <group position={[1.6, 1.19, 0.72]}>
      <mesh position={[0, 0.04, 0]} castShadow>
        <boxGeometry args={[0.62, 0.08, 0.5]} />
        <meshStandardMaterial color="#2b2521" roughness={0.42} metalness={0.4} />
      </mesh>
      <mesh ref={disc} position={[0, 0.09, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.02, 28]} />
        <meshStandardMaterial color="#bcb3a6" roughness={0.25} metalness={0.7} />
      </mesh>
      <mesh position={[0.23, 0.04, 0.18]}>
        <sphereGeometry args={[0.018, 10, 10]} />
        <meshStandardMaterial
          color={stirring ? '#9fd6a2' : '#ffb35c'}
          emissive={stirring ? '#9fd6a2' : '#ffb35c'}
          emissiveIntensity={2}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

export function Apparatus() {
  return (
    <group>
      <BuretteAssembly />
      <FumeHood />
      <ReagentWall />
      <Sink />
      <Eyewash />
      <ObservationTank />
      <Burner />
      <Stirrer />
    </group>
  );
}
