import React, { useEffect, useRef } from 'react';

/**
 * Full-viewport animated 3D ambient backdrop:
 * - Moving 3D perspective horizon grid
 * - Rotating 3D wireframe octahedrons / cubes with mouse parallax
 * - Depth-projected particle constellation field
 * - Soft drifting volumetric glow orbs
 */
export default function SceneBackdrop3D() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = canvas.getContext('2d');
    let raf;
    let pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    const handleMove = (e) => {
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', handleMove, { passive: true });

    // Depth-layered particles
    const particles = Array.from({ length: 42 }, (_, i) => ({
      x: (Math.random() - 0.5) * 1400,
      y: (Math.random() - 0.5) * 800,
      z: Math.random() * 900 + 120,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.2,
      vz: -0.45 - Math.random() * 0.45,
      hue: i % 3 === 0 ? '#38bdf8' : i % 3 === 1 ? '#818cf8' : '#34d399',
    }));

    // Floating 3D wireframe octahedrons
    const octVertices = [
      [0, -1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, 1, 0],
    ];
    const octEdges = [
      [0, 1], [0, 2], [0, 3], [0, 4],
      [5, 1], [5, 2], [5, 3], [5, 4],
      [1, 2], [2, 3], [3, 4], [4, 1],
    ];
    const shapes = [
      { bx: -420, by: -170, bz: 460, r: 46, speed: 0.006, color: 'rgba(56, 189, 248, 0.22)', phase: 0 },
      { bx: 450, by: -120, bz: 520, r: 58, speed: -0.005, color: 'rgba(129, 140, 248, 0.20)', phase: 2.1 },
      { bx: 360, by: 200, bz: 420, r: 36, speed: 0.008, color: 'rgba(52, 211, 153, 0.18)', phase: 4.2 },
    ];

    let gridOffset = 0;
    let time = 0;

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      // Smooth pointer parallax
      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;

      if (!prefersReduced) {
        time += 0.012;
        gridOffset = (gridOffset + 0.65) % 80;
      }

      const cx = w / 2 - pointer.x * 36;
      const cy = h / 2 - pointer.y * 22;

      // 1. Animated 3D receding floor horizon grid
      const horizonY = h * 0.56 - pointer.y * 18;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 1;

      // Longitudinal converging rays
      for (let i = -10; i <= 10; i++) {
        const bottomX = cx + i * 170;
        const topX = cx + i * 14;
        ctx.beginPath();
        ctx.moveTo(topX, horizonY);
        ctx.lineTo(bottomX, h + 40);
        ctx.stroke();
      }

      // Moving latitudinal depth lines
      for (let z = 0; z < 14; z++) {
        const depth = ((z * 80 + gridOffset) / (14 * 80));
        const ease = depth * depth;
        const y = horizonY + ease * (h - horizonY + 40);
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.02 + ease * 0.12})`;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Soft horizon glow bar
      const hg = ctx.createLinearGradient(0, horizonY - 24, 0, horizonY + 24);
      hg.addColorStop(0, 'rgba(56, 189, 248, 0)');
      hg.addColorStop(0.5, 'rgba(56, 189, 248, 0.10)');
      hg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = hg;
      ctx.fillRect(0, horizonY - 24, w, 48);

      // 2. Depth-projected particles & constellation edges
      const projected = [];
      for (const p of particles) {
        if (!prefersReduced) {
          p.x += p.vx;
          p.y += p.vy;
          p.z += p.vz;
          if (p.z < 80) {
            p.z = 980;
            p.x = (Math.random() - 0.5) * 1400;
            p.y = (Math.random() - 0.5) * 800;
          }
        }
        const scale = 520 / p.z;
        const sx = cx + p.x * scale;
        const sy = cy + p.y * scale;
        const alpha = Math.max(0.08, Math.min(0.65, 1 - p.z / 1000));
        const size = Math.max(1, scale * 2.1);

        if (sx >= -20 && sx <= w + 20 && sy >= -20 && sy <= h + 20) {
          projected.push({ sx, sy, alpha, p });
          ctx.fillStyle = p.hue;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(sx, sy, size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // Subtle connecting lines between nearby particles
      ctx.lineWidth = 0.7;
      for (let i = 0; i < projected.length; i++) {
        for (let j = i + 1; j < projected.length; j++) {
          const dx = projected[i].sx - projected[j].sx;
          const dy = projected[i].sy - projected[j].sy;
          const d = dx * dx + dy * dy;
          if (d < 11000) {
            const a = (1 - d / 11000) * 0.14;
            ctx.strokeStyle = `rgba(96, 165, 250, ${a.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(projected[i].sx, projected[i].sy);
            ctx.lineTo(projected[j].sx, projected[j].sy);
            ctx.stroke();
          }
        }
      }

      // 3. Rotating 3D wireframe octahedrons
      for (const s of shapes) {
        const ax = time * 0.8 + s.phase;
        const ay = time * 1.15 * Math.sign(s.speed) + s.phase;
        const floatY = Math.sin(time * 1.4 + s.phase) * 18;
        const cosX = Math.cos(ax), sinX = Math.sin(ax);
        const cosY = Math.cos(ay), sinY = Math.sin(ay);

        const pts = octVertices.map(([vx, vy, vz]) => {
          const x = vx * s.r;
          const y = vy * s.r;
          const z = vz * s.r;
          const x1 = x * cosY - z * sinY;
          const z1 = x * sinY + z * cosY;
          const y2 = y * cosX - z1 * sinX;
          const z2 = y * sinX + z1 * cosX;
          const scale = 520 / Math.max(120, s.bz + z2);
          return { x: cx + (s.bx + x1) * scale, y: cy + (s.by + floatY + y2) * scale };
        });

        ctx.strokeStyle = s.color;
        ctx.lineWidth = 1.2;
        for (const [a, b] of octEdges) {
          ctx.beginPath();
          ctx.moveTo(pts[a].x, pts[a].y);
          ctx.lineTo(pts[b].x, pts[b].y);
          ctx.stroke();
        }
      }

      ctx.restore();
      if (!prefersReduced) {
        raf = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      window.removeEventListener('pointermove', handleMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 no-print" aria-hidden="true">
      {/* Soft drifting volumetric aurora orbs */}
      <div className="orb-drift-a absolute -top-28 -left-24 w-[440px] h-[440px] rounded-full bg-blue-600/20 blur-[120px]" />
      <div className="orb-drift-b absolute top-1/4 -right-28 w-[420px] h-[420px] rounded-full bg-indigo-600/20 blur-[120px]" />
      <div className="orb-drift-a absolute -bottom-32 left-1/3 w-[380px] h-[380px] rounded-full bg-cyan-500/15 blur-[110px]" />
      <canvas ref={canvasRef} className="scene-bg-3d absolute inset-0 w-full h-full" />
    </div>
  );
}
