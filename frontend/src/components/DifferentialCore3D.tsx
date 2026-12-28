import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface DifferentialCore3DProps {
  className?: string;
}

export const DifferentialCore3D: React.FC<DifferentialCore3DProps> = ({ className = '' }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      setFallbackMode(true);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setFallbackMode(true);
      return;
    }

    const width = container.clientWidth || 380;
    const height = container.clientHeight || 340;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(0, 0.4, 5.4);

    const ambientLight = new THREE.AmbientLight(0xfaf8f3, 1.3);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.0);
    keyLight.position.set(3, 4, 5);
    scene.add(keyLight);

    const emeraldRim = new THREE.PointLight(0x16805c, 2.2, 12);
    emeraldRim.position.set(-3, -1.5, 2.5);
    scene.add(emeraldRim);

    const amberRim = new THREE.PointLight(0xc27803, 1.6, 12);
    amberRim.position.set(3, 2, -2);
    scene.add(amberRim);

    const coreGroup = new THREE.Group();
    scene.add(coreGroup);

    const coreGeo = new THREE.IcosahedronGeometry(1.05, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x16805c,
      roughness: 0.25,
      metalness: 0.35,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreGroup.add(coreMesh);

    const cageGeo = new THREE.IcosahedronGeometry(1.38, 1);
    const cageMat = new THREE.MeshStandardMaterial({
      color: 0xb5945b,
      wireframe: true,
      roughness: 0.4,
      metalness: 0.7,
    });
    const cageMesh = new THREE.Mesh(cageGeo, cageMat);
    coreGroup.add(cageMesh);

    const ring1Geo = new THREE.TorusGeometry(1.85, 0.035, 16, 96);
    const ring1Mat = new THREE.MeshStandardMaterial({
      color: 0x141517,
      roughness: 0.35,
      metalness: 0.65,
    });
    const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
    ring1.rotation.x = Math.PI / 3;
    coreGroup.add(ring1);

    const ring2Geo = new THREE.TorusGeometry(2.15, 0.025, 16, 96);
    const ring2Mat = new THREE.MeshStandardMaterial({
      color: 0xc27803,
      roughness: 0.3,
      metalness: 0.6,
    });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.y = Math.PI / 4;
    ring2.rotation.x = -Math.PI / 5;
    coreGroup.add(ring2);

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let isVisible = true;
    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 380;
      const h = container.clientHeight || 340;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!isVisible || document.visibilityState === 'hidden') return;

      const elapsed = clock.getElapsedTime();
      coreMesh.rotation.y = elapsed * 0.35;
      coreMesh.rotation.x = Math.sin(elapsed * 0.4) * 0.15;

      cageMesh.rotation.y = -elapsed * 0.2;
      cageMesh.rotation.z = elapsed * 0.15;

      ring1.rotation.z = elapsed * 0.28;
      ring2.rotation.z = -elapsed * 0.22;

      coreGroup.rotation.y += (pointerX * 0.35 - coreGroup.rotation.y) * 0.05;
      coreGroup.rotation.x += (pointerY * 0.2 - coreGroup.rotation.x) * 0.05;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);

      coreGeo.dispose();
      coreMat.dispose();
      cageGeo.dispose();
      cageMat.dispose();
      ring1Geo.dispose();
      ring1Mat.dispose();
      ring2Geo.dispose();
      ring2Mat.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (fallbackMode) {
    return (
      <div
        className={`relative flex h-[340px] items-center justify-center rounded-2xl border border-[#DCD6C8] bg-[#FAF8F3]/90 p-6 shadow-sm ${className}`}
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-[#B5945B]/50 bg-[#E6F4EE] shadow-inner">
            <span className="font-mono text-lg font-bold text-[#16805C]">C ≡ Py</span>
          </div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#5A5B5F]">
            Differential Verification Core
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-label="Interactive 3D Differential Verification Core"
      className={`relative h-[340px] w-full overflow-hidden rounded-2xl border border-[#DCD6C8] bg-[#FAF8F3]/60 backdrop-blur-sm shadow-sm ${className}`}
    />
  );
};

