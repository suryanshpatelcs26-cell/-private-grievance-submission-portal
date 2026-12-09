import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { JusticeShieldSVG } from './JusticeShieldSVG';

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function StudioEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envScene = new RoomEnvironment();
    const envTarget = pmrem.fromScene(envScene, 0.04);
    scene.environment = envTarget.texture;
    envScene.dispose();
    pmrem.dispose();
    return () => {
      envTarget.dispose();
    };
  }, [gl, scene]);
  return null;
}

function createShieldShape(scale = 1): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 1.55 * scale);
  s.bezierCurveTo(0.55 * scale, 1.38 * scale, 1.02 * scale, 1.24 * scale, 1.22 * scale, 1.12 * scale);
  s.bezierCurveTo(1.25 * scale, 0.32 * scale, 1.08 * scale, -0.52 * scale, 0.52 * scale, -1.16 * scale);
  s.bezierCurveTo(0.26 * scale, -1.42 * scale, 0.08 * scale, -1.56 * scale, 0, -1.62 * scale);
  s.bezierCurveTo(-0.08 * scale, -1.56 * scale, -0.26 * scale, -1.42 * scale, -0.52 * scale, -1.16 * scale);
  s.bezierCurveTo(-1.08 * scale, -0.52 * scale, -1.25 * scale, 0.32 * scale, -1.22 * scale, 1.12 * scale);
  s.bezierCurveTo(-1.02 * scale, 1.24 * scale, -0.55 * scale, 1.38 * scale, 0, 1.55 * scale);
  return s;
}

function createShieldRimShape(): THREE.Shape {
  const outer = createShieldShape(1.06);
  const innerHole = new THREE.Path();
  const scale = 0.965;
  innerHole.moveTo(0, 1.55 * scale);
  innerHole.bezierCurveTo(-0.55 * scale, 1.38 * scale, -1.02 * scale, 1.24 * scale, -1.22 * scale, 1.12 * scale);
  innerHole.bezierCurveTo(-1.25 * scale, 0.32 * scale, -1.08 * scale, -0.52 * scale, -0.52 * scale, -1.16 * scale);
  innerHole.bezierCurveTo(-0.26 * scale, -1.42 * scale, -0.08 * scale, -1.56 * scale, 0, -1.62 * scale);
  innerHole.bezierCurveTo(0.08 * scale, -1.56 * scale, 0.26 * scale, -1.42 * scale, 0.52 * scale, -1.16 * scale);
  innerHole.bezierCurveTo(1.08 * scale, -0.52 * scale, 1.25 * scale, 0.32 * scale, 1.22 * scale, 1.12 * scale);
  innerHole.bezierCurveTo(1.02 * scale, 1.24 * scale, 0.55 * scale, 1.38 * scale, 0, 1.55 * scale);
  outer.holes.push(innerHole);
  return outer;
}

function ShieldSculpture({ pointer }: { pointer: React.MutableRefObject<{ x: number; y: number; hovered: boolean }> }) {
  const rootRef = useRef<THREE.Group>(null);
  const vortexRef = useRef<THREE.Mesh>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const beamRef = useRef<THREE.Group>(null);
  const leftPanRef = useRef<THREE.Group>(null);
  const rightPanRef = useRef<THREE.Group>(null);

  const [vortexTexture, setVortexTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    const loader = new THREE.TextureLoader();
    let mounted = true;
    loader.load(
      '/assets/aistudio/Screenshot_2026-12-09_114243_d621413b.png',
      (tex) => {
        if (!mounted) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        setVortexTexture(tex);
      },
      undefined,
      () => {
        // graceful fallback if texture unavailable
      }
    );
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      vortexTexture?.dispose();
    };
  }, [vortexTexture]);

  const geometries = useMemo(() => {
    const shieldGeo = new THREE.ExtrudeGeometry(createShieldShape(1), {
      depth: 0.22,
      bevelEnabled: true,
      bevelSegments: 5,
      steps: 1,
      bevelSize: 0.055,
      bevelThickness: 0.055,
      curveSegments: 32,
    });
    shieldGeo.center();

    const rimGeo = new THREE.ExtrudeGeometry(createShieldRimShape(), {
      depth: 0.26,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.035,
      bevelThickness: 0.035,
      curveSegments: 32,
    });
    rimGeo.center();

    const panProfile = [
      new THREE.Vector2(0.0, -0.08),
      new THREE.Vector2(0.18, -0.07),
      new THREE.Vector2(0.28, -0.02),
      new THREE.Vector2(0.32, 0.03),
      new THREE.Vector2(0.29, 0.04),
      new THREE.Vector2(0.16, -0.03),
      new THREE.Vector2(0.0, -0.04),
    ];
    const panGeo = new THREE.LatheGeometry(panProfile, 32);

    return { shieldGeo, rimGeo, panGeo };
  }, []);

  useEffect(() => {
    return () => {
      geometries.shieldGeo.dispose();
      geometries.rimGeo.dispose();
      geometries.panGeo.dispose();
    };
  }, [geometries]);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    if (rootRef.current) {
      const targetRotY = pointer.current.hovered
        ? pointer.current.x * 0.42
        : Math.sin(t * 0.55) * 0.28;
      const targetRotX = pointer.current.hovered ? -pointer.current.y * 0.22 : Math.cos(t * 0.45) * 0.05;
      const targetScale = pointer.current.hovered ? 1.04 : 1.0;

      rootRef.current.rotation.y = THREE.MathUtils.damp(rootRef.current.rotation.y, targetRotY, 4.5, dt);
      rootRef.current.rotation.x = THREE.MathUtils.damp(rootRef.current.rotation.x, targetRotX, 4.5, dt);
      rootRef.current.position.y = Math.sin(t * 1.4) * 0.075;
      const nextScale = THREE.MathUtils.damp(rootRef.current.scale.x, targetScale, 5, dt);
      rootRef.current.scale.setScalar(nextScale);
    }

    if (vortexRef.current) {
      vortexRef.current.rotation.z -= dt * 0.45;
    }

    if (haloRef.current) {
      haloRef.current.rotation.z += dt * 0.22;
    }

    const tilt = Math.sin(t * 1.1) * 0.065;
    if (beamRef.current) {
      beamRef.current.rotation.z = tilt;
    }
    if (leftPanRef.current) {
      leftPanRef.current.rotation.z = -tilt;
    }
    if (rightPanRef.current) {
      rightPanRef.current.rotation.z = -tilt;
    }
  });

  return (
    <group ref={rootRef}>
      {/* Metallic Navy-Blue Protective Shield Body */}
      <mesh geometry={geometries.shieldGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#102A56"
          metalness={0.76}
          roughness={0.22}
          clearcoat={0.9}
          clearcoatRoughness={0.14}
        />
      </mesh>

      {/* Brushed Gold Beveled Outer Frame */}
      <mesh geometry={geometries.rimGeo} position={[0, 0, 0.015]} castShadow>
        <meshPhysicalMaterial
          color="#D6AD55"
          metalness={0.94}
          roughness={0.18}
          anisotropy={0.8}
          clearcoat={0.4}
        />
      </mesh>

      {/* Animated Swirling Vortex Core using the Uploaded Emblem Texture */}
      <mesh ref={vortexRef} position={[0, 0.08, 0.17]}>
        <circleGeometry args={[0.64, 48]} />
        <meshStandardMaterial
          map={vortexTexture || undefined}
          color={vortexTexture ? '#ffffff' : '#1E40AF'}
          emissive="#2563EB"
          emissiveIntensity={0.45}
          roughness={0.25}
          metalness={0.2}
          transparent
          opacity={0.94}
        />
      </mesh>

      {/* Luminous Royal Blue Orbit Ring */}
      <mesh ref={haloRef} position={[0, 0.08, 0.19]}>
        <torusGeometry args={[0.66, 0.024, 16, 64]} />
        <meshStandardMaterial
          color="#60A5FA"
          emissive="#2563EB"
          emissiveIntensity={1.25}
          metalness={0.6}
          roughness={0.2}
        />
      </mesh>

      {/* Rear Atmospheric Vortex Disc */}
      <mesh position={[0, 0, -0.22]}>
        <circleGeometry args={[1.15, 48]} />
        <meshBasicMaterial
          map={vortexTexture || undefined}
          color="#2563EB"
          transparent
          opacity={0.22}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Balanced Justice Scale Assembly */}
      <group position={[0, 0.04, 0.31]}>
        {/* Pedestal Base */}
        <mesh position={[0, -0.78, 0]} castShadow>
          <cylinderGeometry args={[0.26, 0.34, 0.09, 32]} />
          <meshPhysicalMaterial color="#D6AD55" metalness={0.94} roughness={0.18} />
        </mesh>

        {/* Central Pillar */}
        <mesh position={[0, -0.14, 0]} castShadow>
          <cylinderGeometry args={[0.042, 0.056, 1.24, 24]} />
          <meshPhysicalMaterial color="#D6AD55" metalness={0.94} roughness={0.16} />
        </mesh>

        {/* Crown Finial */}
        <mesh position={[0, 0.53, 0]} castShadow>
          <sphereGeometry args={[0.085, 24, 24]} />
          <meshPhysicalMaterial color="#F2D27A" metalness={0.95} roughness={0.14} />
        </mesh>

        {/* Oscillating Crossbar & Hanging Scale Pans */}
        <group ref={beamRef} position={[0, 0.42, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.028, 0.028, 1.22, 20]} />
            <meshPhysicalMaterial color="#E5E7EB" metalness={0.92} roughness={0.16} />
          </mesh>

          {/* Left Scale Assembly */}
          <group ref={leftPanRef} position={[-0.56, 0, 0]}>
            <mesh position={[0, -0.26, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 0.52, 10]} />
              <meshStandardMaterial color="#E5E7EB" metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh position={[-0.1, -0.26, 0]} rotation={[0, 0, -0.32]}>
              <cylinderGeometry args={[0.008, 0.008, 0.54, 10]} />
              <meshStandardMaterial color="#E5E7EB" metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh position={[0.1, -0.26, 0]} rotation={[0, 0, 0.32]}>
              <cylinderGeometry args={[0.008, 0.008, 0.54, 10]} />
              <meshStandardMaterial color="#E5E7EB" metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh geometry={geometries.panGeo} position={[0, -0.52, 0]} castShadow>
              <meshPhysicalMaterial color="#D6AD55" metalness={0.94} roughness={0.18} />
            </mesh>
          </group>

          {/* Right Scale Assembly */}
          <group ref={rightPanRef} position={[0.56, 0, 0]}>
            <mesh position={[0, -0.26, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 0.52, 10]} />
              <meshStandardMaterial color="#E5E7EB" metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh position={[-0.1, -0.26, 0]} rotation={[0, 0, -0.32]}>
              <cylinderGeometry args={[0.008, 0.008, 0.54, 10]} />
              <meshStandardMaterial color="#E5E7EB" metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh position={[0.1, -0.26, 0]} rotation={[0, 0, 0.32]}>
              <cylinderGeometry args={[0.008, 0.008, 0.54, 10]} />
              <meshStandardMaterial color="#E5E7EB" metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh geometry={geometries.panGeo} position={[0, -0.52, 0]} castShadow>
              <meshPhysicalMaterial color="#D6AD55" metalness={0.94} roughness={0.18} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

class CanvasErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export function JusticeShield3D({ className = '' }: { className?: string }) {
  const pointerRef = useRef({ x: 0, y: 0, hovered: false });
  const [contextLost, setContextLost] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  if (contextLost || reducedMotion) {
    return (
      <div className={`flex items-center justify-center ${className}`}>
        <JusticeShieldSVG size={280} />
      </div>
    );
  }

  return (
    <CanvasErrorBoundary
      fallback={
        <div className={`flex items-center justify-center ${className}`}>
          <JusticeShieldSVG size={280} />
        </div>
      }
    >
      <div
        className={`relative h-full w-full ${className}`}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          pointerRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          pointerRef.current.y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
          pointerRef.current.hovered = true;
        }}
        onPointerLeave={() => {
          pointerRef.current.hovered = false;
          pointerRef.current.x = 0;
          pointerRef.current.y = 0;
        }}
      >
        <Canvas
          shadows={!isSoftwareGl}
          dpr={isSoftwareGl ? 1 : [1, 2]}
          camera={{ position: [0, 0.1, 4.35], fov: 40 }}
          gl={{
            antialias: !isSoftwareGl,
            alpha: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
          }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            const handleLost = (ev: Event) => {
              ev.preventDefault();
              setContextLost(true);
            };
            canvas.addEventListener('webglcontextlost', handleLost, false);
          }}
        >
          <StudioEnvironment />
          <hemisphereLight args={['#dbeafe', '#102A56', 0.65]} />
          <directionalLight
            position={[3.5, 4.5, 4.5]}
            intensity={1.7}
            color="#fff7ed"
            castShadow={!isSoftwareGl}
          />
          <directionalLight position={[-4, -2, 3]} intensity={0.85} color="#60A5FA" />
          <pointLight position={[0, 0.2, 2.2]} intensity={1.8} distance={5.5} color="#2563EB" />
          <Suspense fallback={null}>
            <ShieldSculpture pointer={pointerRef} />
          </Suspense>
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
