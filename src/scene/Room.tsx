import { Sparkles } from '@react-three/drei';

function Pendant({ x, z, color }: { x: number; z: number; color: string }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 5.48, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 1.2, 8]} />
        <meshStandardMaterial color="#2a211c" roughness={0.6} metalness={0.7} />
      </mesh>
      <mesh position={[0, 4.83, 0]} castShadow>
        <coneGeometry args={[0.46, 0.26, 28, 1, true]} />
        <meshStandardMaterial color="#3a2b22" roughness={0.34} metalness={0.62} side={2} />
      </mesh>
      <mesh position={[0, 4.73, 0]}>
        <sphereGeometry args={[0.1, 18, 18]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={3.2} toneMapped={false} />
      </mesh>
      <pointLight position={[0, 4.52, 0]} intensity={14} distance={7} decay={2} color={color} />
    </group>
  );
}

function Window() {
  return (
    <group position={[1.55, 3.15, -6.34]}>
      <mesh>
        <boxGeometry args={[4.6, 2.5, 0.08]} />
        <meshBasicMaterial color="#e6a56b" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 0.05]}>
        <planeGeometry args={[4.5, 2.4]} />
        <meshBasicMaterial color="#f6c58e" transparent opacity={0.2} toneMapped={false} />
      </mesh>
      {[-1.15, 1.15].map((x) => (
        <mesh key={x} position={[x, 0, 0.08]}>
          <boxGeometry args={[0.06, 2.52, 0.06]} />
          <meshStandardMaterial color="#211611" roughness={0.5} metalness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 0, 0.08]}>
        <boxGeometry args={[4.62, 0.06, 0.06]} />
        <meshStandardMaterial color="#211611" roughness={0.5} metalness={0.4} />
      </mesh>
      <mesh position={[0, -1.28, 0.1]}>
        <boxGeometry args={[4.8, 0.08, 0.24]} />
        <meshStandardMaterial color="#2a1d17" roughness={0.55} />
      </mesh>
      <pointLight
        intensity={11}
        distance={8}
        decay={2}
        color="#ffd2a1"
        position={[0, 0.1, 1.2]}
      />
    </group>
  );
}

export function Room() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[30, 26]} />
        <meshStandardMaterial color="#231812" roughness={0.72} metalness={0.16} />
      </mesh>
      <mesh position={[0, 3.2, -6.45]} receiveShadow>
        <planeGeometry args={[22, 6.4]} />
        <meshStandardMaterial color="#1c1310" roughness={0.92} />
      </mesh>
      <mesh position={[-7.4, 3.2, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[14, 6.4]} />
        <meshStandardMaterial color="#19110e" roughness={0.95} />
      </mesh>
      <mesh position={[0, 6.45, -1]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[22, 12]} />
        <meshStandardMaterial color="#140d0a" roughness={1} />
      </mesh>

      <Window />

      <Pendant x={-2.7} z={-0.8} color="#ffd7a3" />
      <Pendant x={0.4} z={-0.6} color="#ffe3ba" />
      <Pendant x={3.4} z={-0.9} color="#f7c8a4" />

      <mesh position={[-7.3, 2.3, -1.8]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.2, 1.4]} />
        <meshStandardMaterial color="#11100d" roughness={1} />
      </mesh>
      <mesh position={[-7.25, 2.55, -1.8]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.5, 0.28]} />
        <meshBasicMaterial color="#9fd6a2" transparent opacity={0.24} toneMapped={false} />
      </mesh>

      <Sparkles
        count={90}
        scale={[17, 5.5, 10]}
        position={[0, 3.1, -0.4]}
        size={1.7}
        speed={0.18}
        opacity={0.42}
        color="#f7d4a2"
        noise={0.6}
      />

      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[9, 64]} />
        <meshBasicMaterial color="#2f2118" transparent opacity={0.24} />
      </mesh>
    </group>
  );
}
