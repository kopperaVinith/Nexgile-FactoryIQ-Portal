import React, { useEffect, useRef, useState } from 'react';
import { RotateCw, Layers, Maximize2, Pause, Play, Radio, Flame, Box, Crosshair } from 'lucide-react';

const DEFAULT_COMPONENTS = [
  {
    id: 'MCU-TI-TMS570',
    label: 'MCU-TMS570',
    bx: -8, by: -8, bz: -4, bw: 54, bh: 14, bd: 54,
    thermal: 0.56,
    baseColor: [30, 41, 59],
    stroke: '#60a5fa',
    role: 'Dual-Core Lockstep Safety MCU',
    lifecycle: 'Active',
    stock: '420 / 150',
    alt: 'MCU-NXP-MPC57',
    supplier: 'Texas Instruments',
    tempC: 62,
  },
  {
    id: 'CON-AMP-38999',
    label: 'J2 NRND',
    bx: -72, by: -11, bz: -22, bw: 26, bh: 22, bd: 42,
    thermal: 0.72,
    baseColor: [120, 53, 15],
    stroke: '#fbbf24',
    role: 'MIL-DTL-38999 Circular Connector',
    lifecycle: 'NRND',
    stock: '65 / 300',
    alt: 'CON-TE-38999H',
    supplier: 'Amphenol Aero',
    tempC: 48,
  },
  {
    id: 'REG-LTC-3895',
    label: 'REG-3895',
    bx: 64, by: -7, bz: -24, bw: 38, bh: 12, bd: 30,
    thermal: 0.68,
    baseColor: [30, 58, 138],
    stroke: '#38bdf8',
    role: 'High-Voltage Buck Controller',
    lifecycle: 'Active',
    stock: '890 / 300',
    alt: 'REG-TI-LM5145',
    supplier: 'Analog Devices',
    tempC: 71,
  },
  {
    id: 'SIC-MOS-1200V',
    label: 'SIC-EOL',
    bx: 62, by: -9, bz: 26, bw: 42, bh: 16, bd: 38,
    thermal: 0.96,
    baseColor: [136, 19, 55],
    stroke: '#fb7185',
    role: '1200V SiC MOSFET Bare Die',
    lifecycle: 'EOL',
    stock: '180 / 1200',
    alt: 'SIC-INF-1200G2',
    supplier: 'CreeSemi / Wolfspeed',
    tempC: 94,
  },
  {
    id: 'DRV-ISO-5852',
    label: 'DRV-5852',
    bx: -64, by: -6, bz: 32, bw: 34, bh: 10, bd: 24,
    thermal: 0.42,
    baseColor: [15, 23, 42],
    stroke: '#34d399',
    role: 'Isolated SiC Gate Driver IC',
    lifecycle: 'Active',
    stock: '2100 / 1200',
    alt: 'DRV-INF-1EDI',
    supplier: 'Infineon',
    tempC: 54,
  },
];

function shadeRgb([r, g, b], factor, alpha = 1) {
  const cr = Math.max(0, Math.min(255, Math.round(r * factor)));
  const cg = Math.max(0, Math.min(255, Math.round(g * factor)));
  const cb = Math.max(0, Math.min(255, Math.round(b * factor)));
  return alpha < 1 ? `rgba(${cr},${cg},${cb},${alpha})` : `rgb(${cr},${cg},${cb})`;
}

function thermalRgb(heat) {
  // 0.35 cool cyan -> 0.65 amber -> 0.95 hot crimson
  if (heat >= 0.85) return [244, 63, 94];
  if (heat >= 0.65) return [245, 158, 11];
  if (heat >= 0.5) return [56, 189, 248];
  return [16, 185, 129];
}

function pointInPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

const CAMERA_PRESETS = {
  iso: { x: 0.56, y: -0.62, label: 'ISO' },
  top: { x: 1.28, y: 0.0, label: 'TOP' },
  front: { x: 0.12, y: 0.0, label: 'FRONT' },
  side: { x: 0.25, y: 1.48, label: 'SIDE' },
};

/**
 * High-Detail Interactive 3D Hardware & Assembly Digital Twin
 * - Directional 3D face lighting & specular highlights
 * - Click/hover 3D component picking with live BOM inspector overlay
 * - Thermal risk heatmap mode, camera presets, rotating orbital rings, and signal pulses
 */
export default function DigitalTwin3D({
  title = 'APX-FC4-MAIN Rev C — 3D Digital Twin',
  height = 300,
  bomItems = [],
}) {
  const canvasRef = useRef(null);
  const [explode, setExplode] = useState(0.30);
  const [zoom, setZoom] = useState(1.0);
  const [autoRotate, setAutoRotate] = useState(true);
  const [breathing, setBreathing] = useState(true);
  const [thermalMode, setThermalMode] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);

  const dragRef = useRef({ active: false, moved: false, lastX: 0, lastY: 0 });
  const rotRef = useRef({ x: 0.56, y: -0.62 });
  const targetRotRef = useRef(null);
  const hitZonesRef = useRef([]);

  // Merge live BOM data into 3D component definitions
  const components = DEFAULT_COMPONENTS.map((comp) => {
    const match = bomItems.find((b) => b.part_number === comp.id);
    if (!match) return comp;
    const shortage = match.stock_qty < match.required_qty;
    return {
      ...comp,
      role: match.description || comp.role,
      lifecycle: match.lifecycle_status || comp.lifecycle,
      stock: `${match.stock_qty} / ${match.required_qty}`,
      alt: match.alternate_part || comp.alt,
      supplier: match.supplier_name || comp.supplier,
      unitCost: match.unit_cost,
      shortage,
      thermal: match.lifecycle_status === 'EOL' ? 0.96 : shortage ? 0.8 : comp.thermal,
    };
  });

  const activeComponent = components.find((c) => c.id === (selectedId || hoveredId));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let raf;
    let t = 0;

    // Light vector (normalized) for realistic 3D directional shading
    const lx = -0.35, ly = -0.82, lz = -0.45;

    const render = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      t += 0.018;

      if (targetRotRef.current) {
        rotRef.current.x += (targetRotRef.current.x - rotRef.current.x) * 0.12;
        rotRef.current.y += (targetRotRef.current.y - rotRef.current.y) * 0.12;
        if (
          Math.abs(targetRotRef.current.x - rotRef.current.x) < 0.005 &&
          Math.abs(targetRotRef.current.y - rotRef.current.y) < 0.005
        ) {
          targetRotRef.current = null;
        }
      } else if (autoRotate && !dragRef.current.active) {
        rotRef.current.x += Math.sin(t * 0.55) * 0.0007;
        rotRef.current.y += 0.0072;
      }

      const rx = rotRef.current.x;
      const ry = rotRef.current.y;
      const cosX = Math.cos(rx), sinX = Math.sin(rx);
      const cosY = Math.cos(ry), sinY = Math.sin(ry);
      const fov = 530 * zoom;
      const cx = w / 2;
      const cy = h / 2 + 8;
      const floatY = autoRotate ? Math.sin(t * 1.65) * 5.0 : 0;

      const projectRaw = (x, y, z, useFloat) => {
        const yy = useFloat ? y + floatY : y;
        const x1 = x * cosY - z * sinY;
        const z1 = x * sinY + z * cosY;
        const y2 = yy * cosX - z1 * sinX;
        const z2 = yy * sinX + z1 * cosX;
        const dist = 430 + z2;
        const scale = fov / Math.max(120, dist);
        return { x: cx + x1 * scale, y: cy + y2 * scale, z: z2, s: scale };
      };
      const project = (x, y, z) => projectRaw(x, y, z, true);
      const projectStatic = (x, y, z) => projectRaw(x, y, z, false);

      const rotateNormal = (nx, ny, nz) => {
        const x1 = nx * cosY - nz * sinY;
        const z1 = nx * sinY + nz * cosY;
        const y2 = ny * cosX - z1 * sinX;
        const z2 = ny * sinX + z1 * cosX;
        return [x1, y2, z2];
      };

      // 1. Subtle 3D floor horizon grid
      ctx.strokeStyle = thermalMode ? 'rgba(244, 63, 94, 0.14)' : 'rgba(56, 189, 248, 0.13)';
      ctx.lineWidth = 1;
      for (let g = -150; g <= 150; g += 30) {
        const a = projectStatic(g, 62, -120);
        const b = projectStatic(g, 62, 120);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        const c = projectStatic(-150, 62, g * 0.8);
        const d = projectStatic(150, 62, g * 0.8);
        ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
      }

      // 2. Dual counter-rotating holographic rings + orbiting telemetry beacons
      const drawRing = (radius, yOff, angleShift, color, dash) => {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.25;
        if (dash) ctx.setLineDash(dash);
        ctx.beginPath();
        for (let i = 0; i <= 64; i++) {
          const ang = (i / 64) * Math.PI * 2 + angleShift;
          const p = projectStatic(Math.cos(ang) * radius, yOff, Math.sin(ang) * radius);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
        ctx.restore();
      };
      drawRing(150, 50, t * 0.45, thermalMode ? 'rgba(251, 113, 133, 0.30)' : 'rgba(56, 189, 248, 0.28)', [10, 8]);
      drawRing(122, 54, -t * 0.65, thermalMode ? 'rgba(251, 191, 36, 0.25)' : 'rgba(129, 140, 248, 0.24)', [4, 10]);

      for (let b = 0; b < 3; b++) {
        const ang = t * 0.88 + (b * Math.PI * 2) / 3;
        const bp = projectStatic(Math.cos(ang) * 150, 50, Math.sin(ang) * 150);
        const glow = ctx.createRadialGradient(bp.x, bp.y, 0, bp.x, bp.y, 8);
        const col = thermalMode ? 'rgba(251, 113, 133, 0.95)' : (b === 0 ? 'rgba(56, 189, 248, 0.95)' : b === 1 ? 'rgba(52, 211, 153, 0.9)' : 'rgba(129, 140, 248, 0.9)');
        glow.addColorStop(0, col);
        glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(bp.x, bp.y, 8, 0, Math.PI * 2); ctx.fill();
      }

      const faces = [];
      const hitZones = [];

      const addLitBox = (bx, by, bz, bw, bh, bd, rgb, strokeCol, alpha = 1, label = null, compId = null) => {
        const hw = bw / 2, hh = bh / 2, hd = bd / 2;
        const pts = [
          project(bx - hw, by - hh, bz - hd), // 0
          project(bx + hw, by - hh, bz - hd), // 1
          project(bx + hw, by - hh, bz + hd), // 2
          project(bx - hw, by - hh, bz + hd), // 3
          project(bx - hw, by + hh, bz - hd), // 4
          project(bx + hw, by + hh, bz - hd), // 5
          project(bx + hw, by + hh, bz + hd), // 6
          project(bx - hw, by + hh, bz + hd), // 7
        ];
        const quads = [
          { idx: [0, 1, 2, 3], n: [0, -1, 0], isTop: true },
          { idx: [4, 5, 6, 7], n: [0, 1, 0] },
          { idx: [3, 2, 6, 7], n: [0, 0, 1] },
          { idx: [0, 1, 5, 4], n: [0, 0, -1] },
          { idx: [1, 2, 6, 5], n: [1, 0, 0] },
          { idx: [0, 3, 7, 4], n: [-1, 0, 0] },
        ];
        quads.forEach((q) => {
          const [rnX, rnY, rnZ] = rotateNormal(q.n[0], q.n[1], q.n[2]);
          const dot = Math.max(0, rnX * lx + rnY * ly + rnZ * lz);
          const shade = 0.58 + dot * 0.85;
          const poly = q.idx.map((i) => pts[i]);
          const avgZ = q.idx.reduce((s, i) => s + pts[i].z, 0) / 4;
          faces.push({
            pts: poly,
            avgZ,
            fill: shadeRgb(rgb, shade, alpha),
            stroke: strokeCol,
            label: q.isTop ? label : null,
            compId,
            isTop: q.isTop,
          });
          if (compId && q.isTop) {
            hitZones.push({ compId, poly, avgZ });
          }
        });
      };

      const effExplode = breathing
        ? Math.max(0.05, Math.min(1, explode + Math.sin(t * 1.1) * 0.09))
        : explode;
      const gap = effExplode * 46;

      // Layer 1: Anodized Aluminum Thermal Baseplate
      addLitBox(0, 28 + gap * 0.72, 0, 214, 7, 142, [38, 50, 72], 'rgba(148, 163, 184, 0.45)', 0.94);

      // Layer 2: Multi-layer Emerald PCB Substrate
      addLitBox(0, 6, 0, 202, 8, 130, thermalMode ? [22, 30, 48] : [6, 95, 70], thermalMode ? 'rgba(148,163,184,0.45)' : '#34d399', 0.98);

      // Gold mounting holes on PCB corners
      [[-92, -56], [92, -56], [92, 56], [-92, 56]].forEach(([mx, mz]) => {
        const mp = project(mx, 1, mz);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, 3.2 * mp.s, 0, Math.PI * 2);
        ctx.fill();
      });

      // Layer 3: Interactive 3D IC Components + Metallic Pin Leads
      const compLift = -gap;
      components.forEach((c) => {
        const isSel = selectedId === c.id;
        const isHov = hoveredId === c.id;
        const rgb = thermalMode ? thermalRgb(c.thermal) : c.baseColor;
        const stroke = isSel ? '#ffffff' : isHov ? '#bae6fd' : thermalMode ? '#fde68a' : c.stroke;
        addLitBox(c.bx, c.by + compLift, c.bz, c.bw, c.bh, c.bd, rgb, stroke, 0.98, c.label, c.id);

        // Pulsing heat/selection halo above high-risk or selected components
        if (isSel || isHov || (thermalMode && c.thermal >= 0.72)) {
          const hp = project(c.bx, c.by + compLift - c.bh / 2 - 4, c.bz);
          const rad = (isSel ? 34 : 26) + Math.sin(t * 4) * 5;
          const halo = ctx.createRadialGradient(hp.x, hp.y, 0, hp.x, hp.y, rad);
          const hCol = c.thermal >= 0.85 ? 'rgba(244,63,94,0.45)' : isSel ? 'rgba(56,189,248,0.45)' : 'rgba(251,191,36,0.38)';
          halo.addColorStop(0, hCol);
          halo.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(hp.x, hp.y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Layer 4: Conformal Coat / Optical Inspection Shield
      addLitBox(
        0, -30 - gap * 1.35, 0, 198, 2, 126,
        thermalMode ? [244, 63, 94] : [56, 189, 248],
        thermalMode ? 'rgba(251, 113, 133, 0.4)' : 'rgba(56, 189, 248, 0.5)',
        0.13
      );

      // Vertical holographic alignment guides
      ctx.strokeStyle = thermalMode ? 'rgba(251,113,133,0.22)' : 'rgba(56, 189, 248, 0.24)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      [[-95, -60], [95, -60], [95, 60], [-95, 60]].forEach(([px, pz]) => {
        const top = project(px, -30 - gap * 1.35, pz);
        const bot = project(px, 28 + gap * 0.72, pz);
        ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(bot.x, bot.y); ctx.stroke();
      });
      ctx.setLineDash([]);

      // Depth-sort faces
      faces.sort((a, b) => b.avgZ - a.avgZ);
      faces.forEach((f) => {
        ctx.beginPath();
        ctx.moveTo(f.pts[0].x, f.pts[0].y);
        for (let i = 1; i < f.pts.length; i++) ctx.lineTo(f.pts[i].x, f.pts[i].y);
        ctx.closePath();
        ctx.fillStyle = f.fill;
        ctx.fill();
        if (f.stroke) {
          ctx.strokeStyle = f.stroke;
          ctx.lineWidth = selectedId && f.compId === selectedId ? 2 : 1;
          ctx.stroke();
        }
        if (f.label) {
          const lxP = f.pts.reduce((s, p) => s + p.x, 0) / 4;
          const lyP = f.pts.reduce((s, p) => s + p.y, 0) / 4;
          ctx.fillStyle = '#f8fafc';
          ctx.font = '700 9px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(f.label, lxP, lyP + 3);
        }
      });

      // PCB Copper Bus Traces + Animated Data Pulses
      const tracePts = [
        [[-8, 1, -4], [64, 1, -24], '#38bdf8'],
        [[-8, 1, -4], [-72, 1, -22], '#fbbf24'],
        [[-8, 1, -4], [62, 1, 26], '#fb7185'],
        [[-64, 1, 32], [62, 1, 26], '#34d399'],
      ];
      tracePts.forEach(([a, b, pulseColor], idx) => {
        const p1 = project(a[0], a[1], a[2]);
        const p2 = project(b[0], b[1], b[2]);
        ctx.strokeStyle = thermalMode ? 'rgba(251, 191, 36, 0.45)' : 'rgba(52, 211, 153, 0.6)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();

        const u = (t * 0.58 + idx * 0.25) % 1;
        const qx = p1.x + (p2.x - p1.x) * u;
        const qy = p1.y + (p2.y - p1.y) * u;
        const pg = ctx.createRadialGradient(qx, qy, 0, qx, qy, 7.5);
        pg.addColorStop(0, '#ffffff');
        pg.addColorStop(0.35, pulseColor);
        pg.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(qx, qy, 7.5, 0, Math.PI * 2); ctx.fill();
      });

      // Save sorted hit zones (front-most first for accurate picking)
      hitZones.sort((a, b) => a.avgZ - b.avgZ);
      hitZonesRef.current = hitZones;

      ctx.restore();
      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [explode, zoom, autoRotate, breathing, thermalMode, selectedId, hoveredId, bomItems]);

  const getCanvasPoint = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const hitTest = (x, y) => {
    for (const z of hitZonesRef.current) {
      if (pointInPoly(x, y, z.poly)) return z.compId;
    }
    return null;
  };

  const onPointerDown = (e) => {
    dragRef.current = { active: true, moved: false, lastX: e.clientX, lastY: e.clientY };
  };
  const onPointerMove = (e) => {
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragRef.current.moved = true;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      targetRotRef.current = null;
      rotRef.current = {
        x: Math.max(-1.35, Math.min(1.35, rotRef.current.x + dy * 0.008)),
        y: rotRef.current.y + dx * 0.008,
      };
    } else if (canvasRef.current) {
      const pt = getCanvasPoint(e);
      setHoveredId(hitTest(pt.x, pt.y));
    }
  };
  const onPointerUp = (e) => {
    if (!dragRef.current.moved && canvasRef.current) {
      const pt = getCanvasPoint(e);
      const hit = hitTest(pt.x, pt.y);
      setSelectedId((prev) => (prev === hit ? null : hit));
    }
    dragRef.current.active = false;
  };

  const goPreset = (key) => {
    const p = CAMERA_PRESETS[key];
    setAutoRotate(false);
    targetRotRef.current = { x: p.x, y: p.y };
  };

  const activeCount = components.filter((c) => c.lifecycle === 'Active').length;
  const riskCount = components.filter((c) => c.lifecycle !== 'Active').length;

  return (
    <div className="glass-3d rounded-2xl overflow-hidden flex flex-col card-enter-3d">
      <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full animate-pulse ${thermalMode ? 'bg-rose-400 shadow-[0_0_10px_#fb7185]' : 'bg-cyan-400 shadow-[0_0_10px_#22d3ee]'}`} />
            <h3 className="text-sm font-semibold text-white">{title}</h3>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Click any 3D chip to inspect live BOM &amp; risk · Drag to orbit</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-lg bg-slate-900/90 border border-white/10 p-0.5 text-[10px]">
            {Object.entries(CAMERA_PRESETS).map(([k, p]) => (
              <button key={k} onClick={() => goPreset(k)} className="px-1.5 py-0.5 rounded text-slate-300 hover:bg-white/10 hover:text-white font-semibold">
                {p.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => setThermalMode((v) => !v)}
            className={`btn-3d-ghost px-2 py-1 rounded-lg text-[11px] inline-flex items-center gap-1 ${thermalMode ? 'text-rose-300 border-rose-400/50 bg-rose-500/15' : ''}`}
            title="Toggle 3D Thermal Risk Heatmap"
          >
            <Flame className="w-3 h-3" /> {thermalMode ? 'Thermal' : 'CAD'}
          </button>
          <button
            onClick={() => setBreathing((v) => !v)}
            className={`btn-3d-ghost px-2 py-1 rounded-lg text-[11px] inline-flex items-center gap-1 ${breathing ? 'text-cyan-300 border-cyan-400/40' : ''}`}
          >
            <Radio className="w-3 h-3" />
          </button>
          <button
            onClick={() => setAutoRotate((v) => !v)}
            className="btn-3d-ghost px-2 py-1 rounded-lg text-[11px] inline-flex items-center gap-1"
          >
            {autoRotate ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          </button>
          <button
            onClick={() => { targetRotRef.current = { x: 0.56, y: -0.62 }; setZoom(1); setExplode(0.30); setSelectedId(null); setAutoRotate(true); }}
            className="btn-3d-ghost px-2 py-1 rounded-lg text-[11px] inline-flex items-center gap-1"
            title="Reset 3D view"
          >
            <RotateCw className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className="relative bg-gradient-to-b from-slate-950/90 via-[#070d1d] to-slate-950/95 overflow-hidden">
        <div
          className={`scanline-3d pointer-events-none absolute inset-x-0 h-16 bg-gradient-to-b from-transparent ${thermalMode ? 'via-rose-500/15' : 'via-cyan-400/15'} to-transparent`}
          aria-hidden="true"
        />

        <canvas
          ref={canvasRef}
          style={{ height }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={() => { dragRef.current.active = false; setHoveredId(null); }}
          className={`w-full block relative z-10 ${hoveredId ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
        />

        {/* Top-left HUD badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 pointer-events-none z-20">
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-400/35 backdrop-blur">
            ACTIVE: {activeCount}
          </span>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-400/35 backdrop-blur">
            RISK/EOL: {riskCount}
          </span>
        </div>

        {/* Live 3D Component Inspector Callout */}
        {activeComponent && (
          <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-72 z-30 p-3 rounded-xl bg-slate-950/90 border border-cyan-400/45 shadow-[0_12px_30px_rgba(0,0,0,0.85)] backdrop-blur-xl text-xs modal-enter-3d">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-bold text-cyan-300 inline-flex items-center gap-1">
                <Crosshair className="w-3.5 h-3.5" /> {activeComponent.id}
              </span>
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${activeComponent.lifecycle === 'Active' ? 'bg-emerald-500/20 text-emerald-300' : activeComponent.lifecycle === 'NRND' ? 'bg-amber-500/20 text-amber-300' : 'bg-rose-500/20 text-rose-300'}`}>
                {activeComponent.lifecycle}
              </span>
            </div>
            <div className="text-white font-medium mt-1">{activeComponent.role}</div>
            <div className="grid grid-cols-2 gap-1.5 mt-2 text-[11px] text-slate-300">
              <div>Stock/Req: <b className={activeComponent.lifecycle === 'EOL' ? 'text-rose-300' : 'text-emerald-300'}>{activeComponent.stock}</b></div>
              <div>Peak Temp: <b className={activeComponent.tempC >= 85 ? 'text-rose-300' : 'text-cyan-300'}>{activeComponent.tempC}°C</b></div>
              <div className="col-span-2 truncate">Supplier: <span className="text-white">{activeComponent.supplier}</span></div>
              <div className="col-span-2 truncate">Alternate: <span className="font-mono text-amber-300">{activeComponent.alt}</span></div>
            </div>
          </div>
        )}

        {/* Hint pill when nothing selected */}
        {!activeComponent && (
          <div className="absolute bottom-3 right-3 z-20 pointer-events-none hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/75 border border-white/10 text-[10px] text-slate-400">
            <Box className="w-3 h-3 text-cyan-400" /> Click chip to inspect BOM
          </div>
        )}
      </div>

      {/* Bottom controls */}
      <div className="px-4 py-2.5 border-t border-white/10 bg-slate-950/75 backdrop-blur flex flex-wrap items-center justify-between gap-4 text-xs text-slate-300">
        <label className="flex items-center gap-2">
          <Layers className="w-3.5 h-3.5 text-cyan-400" />
          <span>Explode</span>
          <input type="range" min="0" max="1" step="0.05" value={explode} onChange={(e) => setExplode(Number(e.target.value))} className="w-24 accent-cyan-400" />
        </label>
        <label className="flex items-center gap-2">
          <Maximize2 className="w-3.5 h-3.5 text-blue-400" />
          <span>Zoom ({Math.round(zoom * 100)}%)</span>
          <input type="range" min="0.7" max="1.5" step="0.05" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-24 accent-blue-400" />
        </label>
      </div>
    </div>
  );
}
