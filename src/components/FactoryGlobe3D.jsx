import React, { useEffect, useRef, useState } from 'react';
import { Globe, Pause, Play, MapPin, Truck } from 'lucide-react';

const GEO_NODES = {
  'SITE-AUS': { name: 'Austin Plant', lat: 30.26, lon: -97.74, type: 'site', util: 86, status: 'Operational' },
  'SITE-MUN': { name: 'Munich Hub', lat: 48.13, lon: 11.58, type: 'site', util: 74, status: 'Operational' },
  'SITE-PEN': { name: 'Penang Campus', lat: 5.41, lon: 100.33, type: 'site', util: 91, status: 'High Load' },
  'Seattle, USA': { name: 'Seattle (Apex)', lat: 47.6, lon: -122.33, type: 'dest' },
  'Boston, USA': { name: 'Boston (MedTech)', lat: 42.36, lon: -71.06, type: 'dest' },
  'Detroit, USA': { name: 'Detroit (VoltDrive)', lat: 42.33, lon: -83.04, type: 'dest' },
};

const ORIGIN_MATCH = (originStr = '') => {
  const s = originStr.toLowerCase();
  if (s.includes('austin')) return GEO_NODES['SITE-AUS'];
  if (s.includes('munich')) return GEO_NODES['SITE-MUN'];
  if (s.includes('penang')) return GEO_NODES['SITE-PEN'];
  return GEO_NODES['SITE-AUS'];
};

function latLonToVec3(lat, lon, r) {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lon + 180) * Math.PI) / 180;
  return {
    x: -r * Math.sin(phi) * Math.cos(theta),
    y: -r * Math.cos(phi),
    z: r * Math.sin(phi) * Math.sin(theta),
  };
}

/**
 * Interactive 3D Global Manufacturing & Logistics Network Globe
 * - True 3D latitude/longitude wireframe sphere with volumetric rim glow
 * - Live manufacturing site nodes colored by utilization load
 * - Animated 3D curved shipment arcs with moving cargo pulses
 */
export default function FactoryGlobe3D({ sites = [], shipments = [], height = 260 }) {
  const canvasRef = useRef(null);
  const [autoSpin, setAutoSpin] = useState(true);
  const [selected, setSelected] = useState(null);
  const rotRef = useRef({ lon: 0.45, lat: 0.36 });
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0 });
  const screenNodesRef = useRef([]);

  const liveSites = ['SITE-AUS', 'SITE-MUN', 'SITE-PEN'].map((id) => {
    const base = GEO_NODES[id];
    const match = sites.find((s) => s.id === id);
    return match ? { ...base, id, name: match.name, util: match.utilization_pct, status: match.status, certs: match.certifications } : { ...base, id };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let raf;
    let t = 0;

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

      t += 0.016;
      if (autoSpin && !dragRef.current.active) {
        rotRef.current.lon += 0.0042;
      }

      const cx = w / 2;
      const cy = h / 2;
      const R = Math.min(w, h) * 0.39;
      const cosY = Math.cos(rotRef.current.lon), sinY = Math.sin(rotRef.current.lon);
      const cosX = Math.cos(rotRef.current.lat), sinX = Math.sin(rotRef.current.lat);

      const proj = (v) => {
        const x1 = v.x * cosY - v.z * sinY;
        const z1 = v.x * sinY + v.z * cosY;
        const y2 = v.y * cosX - z1 * sinX;
        const z2 = v.y * sinX + z1 * cosX;
        return { x: cx + x1, y: cy + y2, z: z2, visible: z2 > -R * 0.12 };
      };

      // Atmospheric volumetric halo
      const halo = ctx.createRadialGradient(cx, cy, R * 0.65, cx, cy, R * 1.32);
      halo.addColorStop(0, 'rgba(37, 99, 235, 0.25)');
      halo.addColorStop(0.55, 'rgba(56, 189, 248, 0.14)');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.32, 0, Math.PI * 2); ctx.fill();

      // Core shaded dark sphere
      const sg = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
      sg.addColorStop(0, 'rgba(30, 58, 138, 0.72)');
      sg.addColorStop(0.65, 'rgba(10, 18, 38, 0.90)');
      sg.addColorStop(1, 'rgba(3, 7, 18, 0.96)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Latitude wireframe rings
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.15)';
      ctx.lineWidth = 0.85;
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        let started = false;
        for (let lon = -180; lon <= 180; lon += 10) {
          const p = proj(latLonToVec3(lat, lon, R));
          if (p.z > 0) {
            if (!started) { ctx.moveTo(p.x, p.y); started = true; }
            else ctx.lineTo(p.x, p.y);
          } else started = false;
        }
        ctx.stroke();
      }

      // Longitude meridians
      for (let lon = -180; lon < 180; lon += 30) {
        ctx.beginPath();
        let started = false;
        for (let lat = -90; lat <= 90; lat += 8) {
          const p = proj(latLonToVec3(lat, lon, R));
          if (p.z > 0) {
            if (!started) { ctx.moveTo(p.x, p.y); started = true; }
            else ctx.lineTo(p.x, p.y);
          } else started = false;
        }
        ctx.stroke();
      }

      // Animated curved shipment arcs
      const arcs = shipments.length ? shipments : [
        { id: 'SHP-1', shipment_number: 'SHP-2026-9012', origin_site: 'Austin, USA', destination: 'Seattle, USA', status: 'In Transit' },
        { id: 'SHP-2', shipment_number: 'SHP-2026-9018', origin_site: 'Munich, DE', destination: 'Boston, USA', status: 'Customs Hold' },
        { id: 'SHP-3', shipment_number: 'SHP-2026-9025', origin_site: 'Penang, MY', destination: 'Detroit, USA', status: 'Delayed' },
      ];

      arcs.forEach((sh, idx) => {
        const o = ORIGIN_MATCH(sh.origin_site);
        const d = GEO_NODES[sh.destination] || GEO_NODES['Boston, USA'];
        const v1 = latLonToVec3(o.lat, o.lon, R);
        const v2 = latLonToVec3(d.lat, d.lon, R);
        const color = sh.status === 'Delayed' ? '#fb7185' : sh.status === 'Customs Hold' ? '#fbbf24' : '#34d399';

        ctx.beginPath();
        let drew = false;
        const pts = [];
        for (let i = 0; i <= 28; i++) {
          const f = i / 28;
          const lift = 1 + Math.sin(f * Math.PI) * 0.28;
          const x = (v1.x + (v2.x - v1.x) * f);
          const y = (v1.y + (v2.y - v1.y) * f);
          const z = (v1.z + (v2.z - v1.z) * f);
          const len = Math.sqrt(x * x + y * y + z * z) || 1;
          const p = proj({ x: (x / len) * R * lift, y: (y / len) * R * lift, z: (z / len) * R * lift });
          pts.push(p);
          if (p.z > -R * 0.25) {
            if (!drew) { ctx.moveTo(p.x, p.y); drew = true; }
            else ctx.lineTo(p.x, p.y);
          } else drew = false;
        }
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Moving cargo pulse along arc
        const pIdx = Math.floor(((t * 0.42 + idx * 0.33) % 1) * (pts.length - 1));
        const cp = pts[pIdx];
        if (cp && cp.z > -R * 0.2) {
          const pg = ctx.createRadialGradient(cp.x, cp.y, 0, cp.x, cp.y, 7);
          pg.addColorStop(0, '#fff');
          pg.addColorStop(0.4, color);
          pg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = pg;
          ctx.beginPath(); ctx.arc(cp.x, cp.y, 7, 0, Math.PI * 2); ctx.fill();
        }
      });

      // Plot sites & destination nodes
      const screenNodes = [];
      const drawNode = (node, col, rDot) => {
        const p = proj(latLonToVec3(node.lat, node.lon, R));
        if (!p.visible) return;
        const pulse = rDot + 4 + Math.sin(t * 3.5 + node.lat) * 2.5;
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;

        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(p.x, p.y, rDot, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.font = '600 9px Inter, sans-serif';
        ctx.fillText(node.name, p.x + 8, p.y + 3);
        screenNodes.push({ ...node, sx: p.x, sy: p.y });
      };

      liveSites.forEach((s) => {
        const c = s.util >= 90 ? '#fb7185' : s.util >= 80 ? '#fbbf24' : '#34d399';
        drawNode(s, c, 4.2);
      });
      Object.values(GEO_NODES).filter((n) => n.type === 'dest').forEach((d) => drawNode(d, '#38bdf8', 3));

      screenNodesRef.current = screenNodes;
      ctx.restore();
      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [autoSpin, sites, shipments]);

  const onPointerDown = (e) => {
    dragRef.current = { active: true, moved: false, lastX: e.clientX, lastY: e.clientY };
  };
  const onPointerMove = (e) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragRef.current.moved = true;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    rotRef.current = {
      lon: rotRef.current.lon + dx * 0.008,
      lat: Math.max(-0.9, Math.min(0.9, rotRef.current.lat + dy * 0.008)),
    };
  };
  const onPointerUp = (e) => {
    if (!dragRef.current.moved && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const hit = screenNodesRef.current.find((n) => Math.hypot(n.sx - x, n.sy - y) < 16);
      setSelected(hit || null);
    }
    dragRef.current.active = false;
  };

  return (
    <div className="glass-3d rounded-2xl overflow-hidden flex flex-col card-enter-3d h-full">
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-cyan-400 animate-spin" style={{ animationDuration: '12s' }} />
            <h3 className="text-sm font-semibold text-white">3D Global Network Globe</h3>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Live sites &amp; active shipment arcs · Drag to rotate</p>
        </div>
        <button
          onClick={() => setAutoSpin((v) => !v)}
          className="btn-3d-ghost px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1"
        >
          {autoSpin ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          {autoSpin ? 'Pause' : 'Spin'}
        </button>
      </div>

      <div className="relative flex-1 bg-gradient-to-b from-slate-950/90 via-[#050b1a] to-slate-950/95">
        <canvas
          ref={canvasRef}
          style={{ height }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={() => { dragRef.current.active = false; }}
          className="w-full block cursor-grab active:cursor-grabbing"
        />

        {selected && (
          <div className="absolute bottom-3 left-3 right-3 p-2.5 rounded-xl bg-slate-950/90 border border-cyan-400/40 backdrop-blur-xl text-xs modal-enter-3d">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white inline-flex items-center gap-1">
                {selected.type === 'site' ? <MapPin className="w-3.5 h-3.5 text-cyan-400" /> : <Truck className="w-3.5 h-3.5 text-blue-400" />}
                {selected.name}
              </span>
              {selected.util !== undefined && (
                <span className="font-bold text-cyan-300">{selected.util}% Load</span>
              )}
            </div>
            {selected.certs && <div className="text-[11px] text-slate-400 mt-0.5">{selected.certs}</div>}
          </div>
        )}

        {!selected && (
          <div className="absolute bottom-2.5 left-3 flex flex-wrap gap-2 text-[10px] pointer-events-none">
            <span className="inline-flex items-center gap-1 text-emerald-300"><span className="w-2 h-2 rounded-full bg-emerald-400" /> Optimal</span>
            <span className="inline-flex items-center gap-1 text-amber-300"><span className="w-2 h-2 rounded-full bg-amber-400" /> Customs/High</span>
            <span className="inline-flex items-center gap-1 text-rose-300"><span className="w-2 h-2 rounded-full bg-rose-400" /> Delayed/90%+</span>
          </div>
        )}
      </div>
    </div>
  );
}
