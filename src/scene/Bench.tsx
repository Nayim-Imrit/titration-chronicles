import { RoundedBox } from '@react-three/drei';

function Drawer({ x, y, width }: { x: number; y: number; width: number }) {
  return (
    <group position={[x, y, 1.62]}>
      <mesh castShadow>
        <boxGeometry args={[width, 0.5, 0.04]} />
        <meshStandardMaterial color="#38261d" roughness={0.55} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0, 0.04]}>
        <boxGeometry args={[width * 0.4, 0.035, 0.035]} />
        <meshStandardMaterial color="#b58a57" roughness={0.3} metalness={0.72} />
      </mesh>
    </group>
  );
}

export function Bench() {
  return (
    <group>
      <RoundedBox
        args={[9.6, 0.26, 3.5]}
        radius={0.06}
        smoothness={4}
        position={[0, 1.02, 0.15]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#3b281d" roughness={0.44} metalness={0.12} />
      </RoundedBox>

      <mesh position={[0, 1.165, 0.15]} receiveShadow>
        <boxGeometry args={[9.44, 0.035, 3.34]} />
        <meshStandardMaterial color="#d4c4ad" roughness={0.32} metalness={0.04} />
      </mesh>

      {[-3.8, 3.8].map((x) => (
        <group key={x} position={[x, 0.5, 0.15]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[1.55, 0.98, 3.1]} />
            <meshStandardMaterial color="#2d1f18" roughness={0.62} metalness={0.06} />
          </mesh>
          <mesh position={[0, 0.02, 1.57]}>
            <boxGeometry args={[1.45, 0.9, 0.02]} />
            <meshStandardMaterial color="#35251c" roughness={0.66} />
          </mesh>
        </group>
      ))}

      <Drawer x={-3.8} y={0.72} width={1.35} />
      <Drawer x={-3.8} y={0.18} width={1.35} />
      <Drawer x={3.8} y={0.72} width={1.35} />
      <Drawer x={3.8} y={0.18} width={1.35} />

      {[-4.4, -1.4, 1.6, 4.4].map((x) => (
        <mesh key={x} position={[x, 0.4, -1.35]} castShadow>
          <boxGeometry args={[0.16, 0.8, 0.16]} />
          <meshStandardMaterial color="#1b1210" roughness={0.5} metalness={0.3} />
        </mesh>
      ))}

      <mesh position={[0, 1.19, -1.58]}>
        <boxGeometry args={[9.6, 0.1, 0.55]} />
        <meshStandardMaterial color="#2a1d17" roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.24, -1.83]}>
        <boxGeometry args={[9.5, 0.015, 0.26]} />
        <meshStandardMaterial color="#6a4d36" roughness={0.28} metalness={0.18} />
      </mesh>
    </group>
  );
}
