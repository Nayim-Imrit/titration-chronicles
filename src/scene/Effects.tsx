import {
  Bloom,
  DepthOfField,
  EffectComposer,
  Noise,
  Vignette,
} from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';

export function Effects() {
  return (
    <EffectComposer multisampling={0}>
      <DepthOfField
        focusDistance={0.22}
        focalLength={0.03}
        bokehScale={1.1}
        height={480}
      />
      <Bloom
        intensity={0.62}
        luminanceThreshold={0.55}
        luminanceSmoothing={0.24}
        mipmapBlur
      />
      <Vignette offset={0.18} darkness={0.88} eskil={false} />
      <Noise
        premultiply
        blendFunction={BlendFunction.OVERLAY}
        opacity={0.035}
      />
    </EffectComposer>
  );
}
