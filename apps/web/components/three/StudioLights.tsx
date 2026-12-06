import { Environment, Lightformer } from '@react-three/drei';

/** Studio lighting shared by the configurator and the home page. Built locally: nothing is downloaded. */
export function StudioLights({ intensity = 1 }: { intensity?: number }) {
  return (
    <>
      <hemisphereLight args={['#eef2ff', '#4a3f3a', 1.1 * intensity]} />
      <directionalLight
        position={[4, 8, 7]} intensity={2.6 * intensity} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0006}
        shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-5}
      />
      <directionalLight position={[-7, 2, -3]} intensity={1.4 * intensity} color="#9db8ff" />
      <Environment resolution={256} environmentIntensity={1.5 * intensity}>
        <Lightformer intensity={3.2} position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[10, 4, 1]} />
        <Lightformer intensity={2.2} position={[-7, 1, 3]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer intensity={1.6} position={[7, 0, -2]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} color="#ffd2a8" />
        <Lightformer intensity={1.2} position={[0, 0, 9]} scale={[6, 6, 1]} />
      </Environment>
    </>
  );
}
