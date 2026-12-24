import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  RotateCcw,
  Trash2,
  Plus,
  CheckCircle2,
  AlertCircle,
  GripVertical,
  Zap,
  Magnet,
  Layers,
  Shuffle,
} from 'lucide-react';
import {
  BACKGROUND_CPS,
  BARRIER_MATERIALS,
  BarrierId,
  FieldMode,
  RADIATION_SOURCES,
  RadiationType,
  SourceId,
  computeTransmission,
  samplePoisson,
} from '../data/physicsData';
import { playGeigerClick } from '../utils/audio';

interface PlacedBarrier {
  uid: string;
  id: BarrierId;
  thicknessMm: number;
}

interface ObservationEntry {
  id: string;
  sourceName: string;
  distanceCm: number;
  barriersLabel: string;
  fieldLabel: string;
  measuredCps: number;
  correctedCps: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rad: RadiationType;
  alive: boolean;
  maxDistPx: number;
  travelledPx: number;
  willPenetrate: boolean;
  stopX: number;
  phase: number;
  hitDetector: boolean;
}

interface IonFlash {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  color: string;
}

const MYSTERY_PRESETS: { label: string; emissions: RadiationType[] }[] = [
  { label: 'Alpha + Gamma', emissions: ['alpha', 'gamma'] },
  { label: 'Beta-minus + Gamma', emissions: ['betaMinus', 'gamma'] },
  { label: 'Alpha + Beta-minus', emissions: ['alpha', 'betaMinus'] },
  { label: 'Pure Alpha', emissions: ['alpha'] },
  { label: 'Pure Beta-minus', emissions: ['betaMinus'] },
  { label: 'Pure Gamma', emissions: ['gamma'] },
];

const RAD_META: Record<RadiationType, { symbol: string; name: string; color: string }> = {
  alpha: { symbol: 'α', name: 'Alpha', color: '#F59E0B' },
  betaMinus: { symbol: 'β⁻', name: 'Beta-minus', color: '#0EA5E9' },
  betaPlus: { symbol: 'β⁺', name: 'Beta-plus', color: '#10B981' },
  gamma: { symbol: 'γ', name: 'Gamma', color: '#A78BFA' },
  neutron: { symbol: 'n', name: 'Neutron', color: '#FB7185' },
};

interface PenetrationLabProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export const PenetrationLab: React.FC<PenetrationLabProps> = ({ soundEnabled, onToggleSound }) => {
  const [sourceId, setSourceId] = useState<SourceId>('am241');
  const [distanceCm, setDistanceCm] = useState<number>(3.0);
  const [placedBarriers, setPlacedBarriers] = useState<PlacedBarrier[]>([]);
  const [fieldMode, setFieldMode] = useState<FieldMode>('none');
  const [showIonisation, setShowIonisation] = useState<boolean>(true);
  const [includeBackground, setIncludeBackground] = useState<boolean>(true);

  // Drag-and-drop state
  const [draggedMaterialId, setDraggedMaterialId] = useState<BarrierId | null>(null);
  const [isOverDropZone, setIsOverDropZone] = useState<boolean>(false);
  const [isDraggingDetector, setIsDraggingDetector] = useState<boolean>(false);

  // Live GM counter state
  const [measuredCps, setMeasuredCps] = useState<number>(0);
  const [rollingSamples, setRollingSamples] = useState<number[]>([]);
  const [totalCounts, setTotalCounts] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [detectorFlash, setDetectorFlash] = useState<number>(0);

  // Mystery challenge state
  const [mysteryIndex, setMysteryIndex] = useState<number>(0);
  const [mysteryGuess, setMysteryGuess] = useState<Record<'alpha' | 'betaMinus' | 'gamma', boolean>>({
    alpha: false,
    betaMinus: false,
    gamma: false,
  });
  const [mysteryFeedback, setMysteryFeedback] = useState<'idle' | 'correct' | 'incorrect'>('idle');

  // Observation Log
  const [observations, setObservations] = useState<ObservationEntry[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const ionsRef = useRef<IonFlash[]>([]);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const activeSource = useMemo(
    () => RADIATION_SOURCES.find((s) => s.id === sourceId) ?? RADIATION_SOURCES[0],
    [sourceId]
  );

  const activeEmissions: RadiationType[] = useMemo(() => {
    if (sourceId === 'mystery') {
      return MYSTERY_PRESETS[mysteryIndex].emissions;
    }
    return activeSource.emissions;
  }, [sourceId, mysteryIndex, activeSource]);

  // Physics transmission breakdown per active emission
  const physicsResult = useMemo(() => {
    const barrierInputs = placedBarriers.map((b) => ({ id: b.id, thicknessMm: b.thicknessMm }));
    const perRad = activeEmissions.map((rad) => {
      const t = computeTransmission(rad, distanceCm, barrierInputs, fieldMode);
      const componentBase = activeSource.baseActivityCps / activeEmissions.length;
      return {
        rad,
        ...t,
        expectedCps: componentBase * t.totalFraction,
      };
    });

    const sourceExpectedCps = perRad.reduce((acc, r) => acc + r.expectedCps, 0);
    const totalExpectedCps = sourceExpectedCps + (includeBackground ? BACKGROUND_CPS : 0);
    const unattenuatedRef = activeSource.baseActivityCps;
    const transmissionPct = Math.min(100, (sourceExpectedCps / unattenuatedRef) * 100);

    return {
      perRad,
      sourceExpectedCps,
      totalExpectedCps,
      transmissionPct,
    };
  }, [activeEmissions, activeSource, distanceCm, placedBarriers, fieldMode, includeBackground]);

  const physicsRef = useRef(physicsResult);
  physicsRef.current = physicsResult;

  // Reset running counter whenever source/barriers/distance/field changes
  useEffect(() => {
    setRollingSamples([]);
    setTotalCounts(0);
    setElapsedSec(0);
  }, [sourceId, distanceCm, placedBarriers, fieldMode, includeBackground, mysteryIndex]);

  // 250ms Poisson counter tick for smooth real-time GM tube readout & audio clicks
  useEffect(() => {
    const dt = 0.25;
    const timer = window.setInterval(() => {
      const expected = physicsRef.current.totalExpectedCps;
      const countsInInterval = samplePoisson(expected * dt);
      const instantCps = countsInInterval / dt;

      if (countsInInterval > 0) {
        setDetectorFlash(1);
        if (soundRef.current) {
          // Play up to 3 staggered clicks per 250ms window so high count rates sound authentically rapid
          const clicksToPlay = Math.min(3, countsInInterval);
          for (let i = 0; i < clicksToPlay; i++) {
            window.setTimeout(() => {
              playGeigerClick(0.16);
            }, i * 65 + Math.random() * 25);
          }
        }
      } else {
        setDetectorFlash((prev) => Math.max(0, prev - 0.35));
      }

      setTotalCounts((prev) => prev + countsInInterval);
      setElapsedSec((prev) => prev + dt);
      setRollingSamples((prev) => {
        const next = [...prev.slice(-11), instantCps]; // 3-second rolling window
        const avg = next.reduce((a, b) => a + b, 0) / next.length;
        setMeasuredCps(avg);
        return next;
      });
    }, 250);

    return () => window.clearInterval(timer);
  }, []);

  // Optical bench geometry helper (maps distanceCm 1..50 cm to canvas coordinates)
  const BENCH_MIN_CM = 1;
  const BENCH_MAX_CM = 50;

  const getBenchGeometry = (width: number) => {
    const sourceX = 96;
    const minDetectorX = 165;
    const maxDetectorX = width - 110;
    const norm = (distanceCm - BENCH_MIN_CM) / (BENCH_MAX_CM - BENCH_MIN_CM);
    const detectorX = minDetectorX + norm * (maxDetectorX - minDetectorX);
    const barrierZoneStart = sourceX + 24;
    const barrierZoneEnd = Math.max(barrierZoneStart + 44, detectorX - 24);
    const barrierCenterX = (sourceX + detectorX) * 0.5;
    return { sourceX, minDetectorX, maxDetectorX, detectorX, barrierZoneStart, barrierZoneEnd, barrierCenterX };
  };

  // Live Canvas animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let lastTime = performance.now();
    let emitAccumulator = 0;

    // Pre-generate background air molecule positions for ionisation view
    const airMolecules: { rx: number; ry: number; phase: number }[] = [];
    for (let i = 0; i < 64; i++) {
      airMolecules.push({
        rx: 0.14 + Math.random() * 0.72,
        ry: 0.24 + Math.random() * 0.52,
        phase: Math.random() * Math.PI * 2,
      });
    }

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;

      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const benchY = height * 0.5;
      const geo = getBenchGeometry(width);
      const pxPerCm = (geo.maxDetectorX - geo.minDetectorX) / (BENCH_MAX_CM - BENCH_MIN_CM);

      // 1. Dark laboratory optical chamber background
      ctx.fillStyle = '#0B1220';
      ctx.fillRect(0, 0, width, height);

      // Subtle precision millimeter grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < width; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height - 42);
        ctx.stroke();
      }
      for (let gy = 32; gy < height - 42; gy += 32) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      // 2. Electric or Magnetic Field Region Overlay
      if (fieldMode !== 'none') {
        const fieldLeft = geo.sourceX + 26;
        const fieldRight = Math.max(fieldLeft + 70, geo.detectorX - 18);
        const fieldTop = 26;
        const fieldBottom = height - 66;

        if (fieldMode === 'electric') {
          // Top positive plate (+)
          ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
          ctx.fillRect(fieldLeft, fieldTop, fieldRight - fieldLeft, 12);
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(fieldLeft, fieldTop, fieldRight - fieldLeft, 12);

          // Bottom negative plate (-)
          ctx.fillStyle = 'rgba(59, 130, 246, 0.22)';
          ctx.fillRect(fieldLeft, fieldBottom - 12, fieldRight - fieldLeft, 12);
          ctx.strokeStyle = '#3B82F6';
          ctx.strokeRect(fieldLeft, fieldBottom - 12, fieldRight - fieldLeft, 12);

          // Plate polarity markers & E-field arrows
          ctx.font = '600 11px "IBM Plex Mono", monospace';
          ctx.fillStyle = '#FCA5A5';
          ctx.fillText('+  +  +  Positive Plate (+V)', fieldLeft + 8, fieldTop - 5);
          ctx.fillStyle = '#93C5FD';
          ctx.fillText('−  −  −  Negative Plate (−V)', fieldLeft + 8, fieldBottom + 13);

          ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
          ctx.setLineDash([4, 4]);
          for (let fx = fieldLeft + 28; fx < fieldRight - 16; fx += 46) {
            ctx.beginPath();
            ctx.moveTo(fx, fieldTop + 14);
            ctx.lineTo(fx, fieldBottom - 14);
            ctx.stroke();
          }
          ctx.setLineDash([]);
        } else {
          // Magnetic field region (into or out of page)
          ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
          ctx.fillRect(fieldLeft, fieldTop, fieldRight - fieldLeft, fieldBottom - fieldTop);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
          ctx.setLineDash([5, 5]);
          ctx.strokeRect(fieldLeft, fieldTop, fieldRight - fieldLeft, fieldBottom - fieldTop);
          ctx.setLineDash([]);

          ctx.font = '500 11px "IBM Plex Mono", monospace';
          ctx.fillStyle = '#7DD3FC';
          ctx.fillText(
            fieldMode === 'magneticInto' ? 'B-Field ⊗ Into Page' : 'B-Field ⊙ Out of Page',
            fieldLeft + 8,
            fieldTop - 6
          );

          ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
          ctx.fillStyle = 'rgba(125, 211, 252, 0.5)';
          ctx.lineWidth = 1.2;
          for (let fx = fieldLeft + 24; fx < fieldRight - 16; fx += 38) {
            for (let fy = fieldTop + 24; fy < fieldBottom - 16; fy += 38) {
              ctx.beginPath();
              ctx.arc(fx, fy, 6, 0, Math.PI * 2);
              ctx.stroke();
              if (fieldMode === 'magneticInto') {
                ctx.beginPath();
                ctx.moveTo(fx - 3.5, fy - 3.5);
                ctx.lineTo(fx + 3.5, fy + 3.5);
                ctx.moveTo(fx + 3.5, fy - 3.5);
                ctx.lineTo(fx - 3.5, fy + 3.5);
                ctx.stroke();
              } else {
                ctx.beginPath();
                ctx.arc(fx, fy, 2, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        }
      }

      // 3. Air molecules (when Ionisation View is enabled)
      if (showIonisation) {
        for (const m of airMolecules) {
          const mx = m.rx * width;
          if (mx < geo.sourceX + 18 || mx > geo.detectorX - 10) continue;
          const my = m.ry * (height - 46) + Math.sin(now * 0.0014 + m.phase) * 3;
          ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
          ctx.beginPath();
          ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Barrier Drop Zone indicator between Source and Detector
      const dropWidth = Math.min(112, Math.max(52, geo.detectorX - geo.sourceX - 38));
      const dropX = geo.barrierCenterX - dropWidth / 2;
      const dropTop = benchY - 76;
      const dropHeight = 152;

      if (isOverDropZone || draggedMaterialId) {
        ctx.fillStyle = isOverDropZone ? 'rgba(59, 130, 246, 0.18)' : 'rgba(59, 130, 246, 0.08)';
        ctx.fillRect(dropX, dropTop, dropWidth, dropHeight);
        ctx.strokeStyle = isOverDropZone ? '#60A5FA' : 'rgba(96, 165, 250, 0.55)';
        ctx.lineWidth = isOverDropZone ? 2 : 1.5;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(dropX, dropTop, dropWidth, dropHeight);
        ctx.setLineDash([]);

        ctx.font = '600 11px "DM Sans", sans-serif';
        ctx.fillStyle = '#93C5FD';
        ctx.textAlign = 'center';
        ctx.fillText(isOverDropZone ? 'Release to place' : 'Drop barrier here', geo.barrierCenterX, dropTop - 8);
        ctx.textAlign = 'left';
      } else if (placedBarriers.length === 0) {
        // Subtle dashed slot prompt so users immediately know they can drop a barrier here
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(geo.barrierCenterX - 24, benchY - 58, 48, 116);
        ctx.setLineDash([]);
        ctx.font = '500 10px "IBM Plex Mono", monospace';
        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.textAlign = 'center';
        ctx.fillText('AIR ONLY', geo.barrierCenterX, benchY - 65);
        ctx.textAlign = 'left';
      }

      // 5. Render placed barriers with realistic visual thickness scaling
      const barrierRects: { x: number; w: number; id: BarrierId; thicknessMm: number; label: string }[] = [];
      if (placedBarriers.length > 0) {
        const totalGap = (placedBarriers.length - 1) * 8;
        const widths = placedBarriers.map((b) => {
          if (b.id === 'paper') return 5 + b.thicknessMm * 6;
          if (b.id === 'card') return 8 + b.thicknessMm * 2;
          if (b.id === 'aluminium') return 10 + b.thicknessMm * 1.4;
          if (b.id === 'lead') return 14 + b.thicknessMm * 0.72;
          return 18 + b.thicknessMm * 0.22;
        });
        const totalW = widths.reduce((a, b) => a + b, 0) + totalGap;
        let curX = geo.barrierCenterX - totalW / 2;

        placedBarriers.forEach((b, idx) => {
          const mat = BARRIER_MATERIALS.find((m) => m.id === b.id);
          const w = Math.min(54, Math.max(5, widths[idx]));
          const bx = Math.max(geo.sourceX + 14, Math.min(geo.detectorX - 18 - w, curX));
          const bh = 136;
          const by = benchY - bh / 2;

          barrierRects.push({
            x: bx,
            w,
            id: b.id,
            thicknessMm: b.thicknessMm,
            label: mat?.shortName ?? b.id,
          });

          // Draw barrier stand clamp at bottom
          ctx.fillStyle = '#334155';
          ctx.fillRect(bx - 3, by + bh, w + 6, 12);

          // Draw material body
          ctx.fillStyle = mat?.benchFill ?? '#94A3B8';
          if (b.id === 'water') {
            ctx.fillStyle = 'rgba(14, 165, 233, 0.45)';
          }
          ctx.fillRect(bx, by, w, bh);
          ctx.strokeStyle = mat?.benchStroke ?? '#CBD5E1';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(bx, by, w, bh);

          // Subtle diagonal hatching for lead or aluminium
          if (b.id === 'lead' || b.id === 'aluminium') {
            ctx.save();
            ctx.beginPath();
            ctx.rect(bx, by, w, bh);
            ctx.clip();
            ctx.strokeStyle = 'rgba(255,255,255,0.12)';
            ctx.lineWidth = 1;
            for (let hy = by - w; hy < by + bh + w; hy += 10) {
              ctx.beginPath();
              ctx.moveTo(bx, hy);
              ctx.lineTo(bx + w, hy + w);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Label above barrier
          ctx.font = '500 10.5px "IBM Plex Mono", monospace';
          ctx.fillStyle = '#E2E8F0';
          ctx.textAlign = 'center';
          ctx.fillText(
            `${mat?.shortName ?? b.id} (${b.thicknessMm >= 10 ? b.thicknessMm.toFixed(0) : b.thicknessMm.toFixed(1)}mm)`,
            bx + w / 2,
            by - 8
          );
          ctx.textAlign = 'left';

          curX += w + 8;
        });
      }

      // 6. Emit new particles smoothly
      const emitRatePerSec = 26;
      emitAccumulator += dt * emitRatePerSec;
      while (emitAccumulator >= 1) {
        emitAccumulator -= 1;
        const rad = activeEmissions[Math.floor(Math.random() * activeEmissions.length)];
        const pr = physicsRef.current.perRad.find((p) => p.rad === rad);
        const barrierFrac = pr ? pr.barrierFraction : 1;
        const airFrac = pr ? pr.airFraction : 1;

        const speed =
          rad === 'alpha'
            ? 230
            : rad === 'gamma'
            ? 560
            : rad === 'neutron'
            ? 320
            : 430;

        const spreadY = (Math.random() - 0.5) * (rad === 'alpha' ? 20 : 28);
        const willPassBarriers = Math.random() < barrierFrac;
        const willPassAir = Math.random() < Math.max(0.05, airFrac);

        // Determine stopping x coordinate based on real physics
        let stopX = width + 40;
        if (!willPassBarriers && barrierRects.length > 0) {
          // Stop inside the blocking barrier
          const targetBarrier = barrierRects[Math.floor(Math.random() * barrierRects.length)];
          stopX = targetBarrier.x + Math.random() * Math.min(targetBarrier.w, rad === 'alpha' ? 2 : targetBarrier.w);
        } else if (rad === 'alpha') {
          // Alpha straggling range ~4.2 to 5.8 cm in air
          const rangeCm = 4.2 + Math.random() * 1.8;
          stopX = geo.sourceX + rangeCm * pxPerCm + 18;
        } else if (!willPassAir) {
          stopX = geo.sourceX + 25 + Math.random() * Math.max(30, geo.detectorX - geo.sourceX);
        }

        particlesRef.current.push({
          x: geo.sourceX + 8,
          y: benchY + (Math.random() - 0.5) * 14,
          vx: speed,
          vy: spreadY,
          rad,
          alive: true,
          maxDistPx: width,
          travelledPx: 0,
          willPenetrate: willPassBarriers,
          stopX,
          phase: Math.random() * Math.PI * 2,
          hitDetector: false,
        });
      }

      // 7. Update & draw particles
      const nextParticles: Particle[] = [];
      for (const p of particlesRef.current) {
        if (!p.alive) continue;

        // Apply Electric or Magnetic Field transverse acceleration
        if (fieldMode !== 'none' && p.x > geo.sourceX + 22 && p.x < geo.detectorX - 10) {
          let accelY = 0;
          if (fieldMode === 'electric') {
            // Top is +, bottom is -. Positive (+α, +β+) deflect DOWN (+y); Negative (-β-) deflect UP (-y)
            if (p.rad === 'alpha') accelY = 120; // Heavy -> slight deflection
            else if (p.rad === 'betaMinus') accelY = -620; // Light negative -> sharp upward deflection
            else if (p.rad === 'betaPlus') accelY = 620; // Light positive -> sharp downward deflection
          } else if (fieldMode === 'magneticInto') {
            // B into page, v right -> Fleming's Left-Hand Rule: + charge deflects UP (-y), - charge deflects DOWN (+y)
            if (p.rad === 'alpha') accelY = -125;
            else if (p.rad === 'betaMinus') accelY = 640;
            else if (p.rad === 'betaPlus') accelY = -640;
          } else if (fieldMode === 'magneticOut') {
            if (p.rad === 'alpha') accelY = 125;
            else if (p.rad === 'betaMinus') accelY = -640;
            else if (p.rad === 'betaPlus') accelY = 640;
          }
          p.vy += accelY * dt;
        }

        // Mild random air scattering for beta particles
        if ((p.rad === 'betaMinus' || p.rad === 'betaPlus') && Math.random() < 0.08) {
          p.vy += (Math.random() - 0.5) * 45;
        }

        const prevX = p.x;
        const prevY = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.travelledPx += p.vx * dt;

        // Spawn ionisation flashes along particle path (directly demonstrating ionising power!)
        if (showIonisation && p.x < geo.detectorX - 4 && p.y > 26 && p.y < height - 56) {
          const ionProb =
            p.rad === 'alpha'
              ? 0.62 // Very high ionisation density
              : p.rad === 'betaMinus' || p.rad === 'betaPlus'
              ? 0.12 // Moderate ionisation
              : p.rad === 'gamma'
              ? 0.015 // Weak ionisation
              : 0.02; // Indirect neutron
          if (Math.random() < ionProb) {
            ionsRef.current.push({
              x: p.x + (Math.random() - 0.5) * 8,
              y: p.y + (Math.random() - 0.5) * 8,
              life: 0.42,
              maxLife: 0.42,
              color: RAD_META[p.rad].color,
            });
          }
        }

        // Check stopping boundary (barrier or air range)
        if (p.x >= p.stopX) {
          p.alive = false;
          // Small absorption spark
          ionsRef.current.push({
            x: p.stopX,
            y: p.y,
            life: 0.28,
            maxLife: 0.28,
            color: RAD_META[p.rad].color,
          });
          continue;
        }

        // Check GM Detector Mica Window intersection
        if (p.x >= geo.detectorX - 2 && p.x <= geo.detectorX + 24 && Math.abs(p.y - benchY) <= 28) {
          p.alive = false;
          p.hitDetector = true;
          ionsRef.current.push({
            x: geo.detectorX + 6,
            y: p.y,
            life: 0.24,
            maxLife: 0.24,
            color: '#38BDF8',
          });
          continue;
        }

        // Bounds check
        if (p.x > width + 10 || p.y < 22 || p.y > height - 52) {
          p.alive = false;
          continue;
        }

        // Draw particle by type
        const color = RAD_META[p.rad].color;
        if (p.rad === 'alpha') {
          // Thick golden-amber trail + 4-nucleon cluster
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(prevX - 10, prevY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();

          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(p.x - 2, p.y - 2, 2.5, 0, Math.PI * 2);
          ctx.arc(p.x + 2, p.y + 2, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF3C7';
          ctx.beginPath();
          ctx.arc(p.x + 2, p.y - 2, 2.2, 0, Math.PI * 2);
          ctx.arc(p.x - 2, p.y + 2, 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.rad === 'betaMinus' || p.rad === 'betaPlus') {
          ctx.strokeStyle = p.rad === 'betaMinus' ? 'rgba(14, 165, 233, 0.5)' : 'rgba(16, 185, 129, 0.5)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(prevX - 8, prevY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();

          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.rad === 'gamma') {
          // Sinusoidal electromagnetic wave packet
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          const waveLen = 22;
          for (let wx = -waveLen; wx <= 0; wx += 2) {
            const wy = Math.sin((wx + p.x) * 0.45 + p.phase) * 4.5;
            if (wx === -waveLen) ctx.moveTo(p.x + wx, p.y + wy);
            else ctx.lineTo(p.x + wx, p.y + wy);
          }
          ctx.stroke();
        } else {
          // Neutron
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(prevX - 6, prevY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }

        nextParticles.push(p);
      }
      particlesRef.current = nextParticles.slice(-140);

      // 8. Draw Ion-Pair Flashes
      const nextIons: IonFlash[] = [];
      for (const ion of ionsRef.current) {
        ion.life -= dt;
        if (ion.life <= 0) continue;
        const alpha = ion.life / ion.maxLife;
        ctx.fillStyle = ion.color;
        ctx.globalAlpha = alpha * 0.75;
        ctx.beginPath();
        ctx.arc(ion.x, ion.y, 1.8 + (1 - alpha) * 3.5, 0, Math.PI * 2);
        ctx.fill();

        if (showIonisation && alpha > 0.55) {
          ctx.font = '600 9px "IBM Plex Mono", monospace';
          ctx.fillStyle = '#F8FAFC';
          ctx.fillText('+', ion.x - 4, ion.y - 2);
          ctx.fillStyle = '#38BDF8';
          ctx.fillText('e⁻', ion.x + 3, ion.y + 4);
        }
        ctx.globalAlpha = 1;
        nextIons.push(ion);
      }
      ionsRef.current = nextIons.slice(-120);

      // 9. Draw Collimated Radioactive Source Cup (Left)
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(20, benchY - 34, 76, 68, 6);
      ctx.fill();
      ctx.stroke();

      // Lead collimator aperture nozzle
      ctx.fillStyle = '#334155';
      ctx.fillRect(88, benchY - 18, 12, 36);
      ctx.fillStyle = activeSource.color;
      ctx.fillRect(94, benchY - 10, 5, 20);

      // Source label
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'center';
      ctx.fillText(activeSource.isotope, 56, benchY - 4);
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.fillStyle = activeSource.color;
      ctx.fillText(activeSource.labelSymbol, 56, benchY + 14);
      ctx.textAlign = 'left';

      // 10. Draw Movable Geiger-Müller Tube Detector (Right)
      const gmX = geo.detectorX;
      // Mica window front
      ctx.fillStyle = detectorFlash > 0.35 ? '#38BDF8' : '#94A3B8';
      ctx.fillRect(gmX, benchY - 26, 6, 52);

      // Cylindrical GM body
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = isDraggingDetector ? '#60A5FA' : '#64748B';
      ctx.lineWidth = isDraggingDetector ? 2 : 1.5;
      ctx.beginPath();
      ctx.roundRect(gmX + 6, benchY - 30, 82, 60, [0, 8, 8, 0]);
      ctx.fill();
      ctx.stroke();

      // Anode wire inside window hint
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(gmX + 12, benchY);
      ctx.lineTo(gmX + 78, benchY);
      ctx.stroke();

      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'center';
      ctx.fillText('GM TUBE', gmX + 47, benchY - 5);
      ctx.font = '400 10px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText('↔ Drag', gmX + 47, benchY + 12);
      ctx.textAlign = 'left';

      // Detector clamp to ruler
      ctx.fillStyle = '#475569';
      ctx.fillRect(gmX + 28, benchY + 30, 12, height - 42 - (benchY + 30));

      // 11. Optical Bench Metric Ruler (Bottom)
      const rulerTop = height - 42;
      ctx.fillStyle = '#162033';
      ctx.fillRect(0, rulerTop, width, 42);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, rulerTop);
      ctx.lineTo(width, rulerTop);
      ctx.stroke();

      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#94A3B8';
      ctx.textAlign = 'center';

      for (let cm = 0; cm <= BENCH_MAX_CM; cm += 1) {
        const tx = geo.minDetectorX + ((cm - BENCH_MIN_CM) / (BENCH_MAX_CM - BENCH_MIN_CM)) * (geo.maxDetectorX - geo.minDetectorX);
        if (tx < geo.sourceX || tx > width - 24) continue;
        const isMajor = cm % 5 === 0;
        ctx.strokeStyle = isMajor ? '#64748B' : '#334155';
        ctx.beginPath();
        ctx.moveTo(tx, rulerTop);
        ctx.lineTo(tx, rulerTop + (isMajor ? 12 : 6));
        ctx.stroke();
        if (isMajor && cm >= 0) {
          ctx.fillText(`${cm} cm`, tx, rulerTop + 26);
        }
      }

      // Highlight current detector distance marker on ruler
      ctx.fillStyle = '#3B82F6';
      ctx.beginPath();
      ctx.moveTo(gmX, rulerTop);
      ctx.lineTo(gmX - 5, rulerTop - 7);
      ctx.lineTo(gmX + 5, rulerTop - 7);
      ctx.closePath();
      ctx.fill();
      ctx.textAlign = 'left';

      ctx.restore();
      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(animId);
  }, [
    activeSource,
    activeEmissions,
    distanceCm,
    placedBarriers,
    fieldMode,
    showIonisation,
    isOverDropZone,
    draggedMaterialId,
    isDraggingDetector,
    detectorFlash,
  ]);

  // Pointer dragging for the GM Detector directly on the canvas
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const geo = getBenchGeometry(rect.width);
    if (x >= geo.detectorX - 16 && x <= geo.detectorX + 96) {
      setIsDraggingDetector(true);
      canvas.setPointerCapture(e.pointerId);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingDetector) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const geo = getBenchGeometry(rect.width);
    const clamped = Math.max(geo.minDetectorX, Math.min(geo.maxDetectorX, x));
    const norm = (clamped - geo.minDetectorX) / (geo.maxDetectorX - geo.minDetectorX);
    const rawCm = BENCH_MIN_CM + norm * (BENCH_MAX_CM - BENCH_MIN_CM);
    const snapped = rawCm < 10 ? Math.round(rawCm * 2) / 2 : Math.round(rawCm);
    setDistanceCm(Math.max(BENCH_MIN_CM, Math.min(BENCH_MAX_CM, snapped)));
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isDraggingDetector) {
      setIsDraggingDetector(false);
      canvasRef.current?.releasePointerCapture(e.pointerId);
    }
  };

  // Drag-and-drop handlers for barrier materials
  const addBarrier = (id: BarrierId) => {
    const mat = BARRIER_MATERIALS.find((m) => m.id === id);
    if (!mat) return;
    setPlacedBarriers((prev) => {
      // Allow up to 2 stacked barriers; if same material already placed, replace or stack up to 2
      if (prev.length >= 2) {
        return [prev[1], { uid: `${id}-${Date.now()}`, id, thicknessMm: mat.defaultThicknessMm }];
      }
      return [...prev, { uid: `${id}-${Date.now()}`, id, thicknessMm: mat.defaultThicknessMm }];
    });
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isOverDropZone) setIsOverDropZone(true);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsOverDropZone(false);
    const matId = (e.dataTransfer.getData('text/plain') || draggedMaterialId) as BarrierId;
    if (matId && BARRIER_MATERIALS.some((m) => m.id === matId)) {
      addBarrier(matId);
    }
    setDraggedMaterialId(null);
  };

  const updateBarrierThickness = (uid: string, mm: number) => {
    setPlacedBarriers((prev) => prev.map((b) => (b.uid === uid ? { ...b, thicknessMm: mm } : b)));
  };

  const removeBarrier = (uid: string) => {
    setPlacedBarriers((prev) => prev.filter((b) => b.uid !== uid));
  };

  const clearBench = () => {
    setPlacedBarriers([]);
    setFieldMode('none');
  };

  const recordObservation = () => {
    const barriersLabel =
      placedBarriers.length === 0
        ? 'Air only'
        : placedBarriers
            .map((b) => {
              const m = BARRIER_MATERIALS.find((x) => x.id === b.id);
              return `${m?.shortName ?? b.id} (${b.thicknessMm} mm)`;
            })
            .join(' + ');

    const fieldLabel =
      fieldMode === 'none'
        ? 'None'
        : fieldMode === 'electric'
        ? 'Electric'
        : fieldMode === 'magneticInto'
        ? 'B-Field ⊗'
        : 'B-Field ⊙';

    const corrected = Math.max(0, measuredCps - (includeBackground ? BACKGROUND_CPS : 0));

    setObservations((prev) => [
      {
        id: String(Date.now()),
        sourceName: sourceId === 'mystery' ? 'Unknown Source X' : `${activeSource.isotope} (${activeSource.labelSymbol})`,
        distanceCm,
        barriersLabel,
        fieldLabel,
        measuredCps,
        correctedCps: corrected,
      },
      ...prev.slice(0, 11),
    ]);
  };

  const checkMysteryAnswer = () => {
    const actual = MYSTERY_PRESETS[mysteryIndex].emissions;
    const match =
      mysteryGuess.alpha === actual.includes('alpha') &&
      mysteryGuess.betaMinus === actual.includes('betaMinus') &&
      mysteryGuess.gamma === actual.includes('gamma');
    setMysteryFeedback(match ? 'correct' : 'incorrect');
  };

  const randomizeMystery = () => {
    const next = (mysteryIndex + 1 + Math.floor(Math.random() * (MYSTERY_PRESETS.length - 1))) % MYSTERY_PRESETS.length;
    setMysteryIndex(next);
    setMysteryGuess({ alpha: false, betaMinus: false, gamma: false });
    setMysteryFeedback('idle');
  };

  const correctedCps = Math.max(0, measuredCps - (includeBackground ? BACKGROUND_CPS : 0));
  const avgCountRate = elapsedSec > 0 ? totalCounts / elapsedSec : measuredCps;

  return (
    <div className="space-y-6">
      {/* Page Intro Row */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            GCSE &amp; A-Level Nuclear Physics · Interactive Optical Bench
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Penetration, Ionisation &amp; Field Deflection
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Select a sealed radioactive source, drag barrier materials onto the bench between the source and GM tube, and adjust distance or apply electric and magnetic fields.
          </p>
        </div>

        {/* Utility Toolbar */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleSound}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              soundEnabled
                ? 'border-blue-600 bg-blue-50 text-blue-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {soundEnabled ? 'GM Audio On' : 'GM Audio Muted'}
          </button>
          <button
            type="button"
            onClick={() => setShowIonisation((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showIonisation
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            {showIonisation ? 'Ionisation View On' : 'Ionisation View Off'}
          </button>
          <button
            type="button"
            onClick={clearBench}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear Bench
          </button>
        </div>
      </div>

      {/* Main Two-Zone Scientific Sandbox */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* LEFT / MAIN STAGE (8 cols on xl) */}
        <div className="xl:col-span-8 space-y-5">
          {/* Interactive Optical Bench Canvas with Drag-and-Drop Target */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={() => setIsOverDropZone(false)}
            onDrop={handleDrop}
            className={`relative overflow-hidden rounded-xl border bg-slate-950 transition-colors ${
              isOverDropZone ? 'border-blue-500 ring-2 ring-blue-500/30' : 'border-slate-200'
            }`}
          >
            {/* Top Instrument Bar inside Bench */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/90 px-4 py-2.5 text-xs text-slate-300">
              <div className="flex items-center gap-2.5 font-mono tabular-nums">
                <span className="font-semibold text-white">
                  {sourceId === 'mystery' ? 'Unknown Source X' : activeSource.name}
                </span>
                <span className="text-slate-500">·</span>
                <span>Distance: {distanceCm.toFixed(1)} cm</span>
                <span className="text-slate-500">·</span>
                <span>
                  Barriers: {placedBarriers.length === 0 ? 'None (Air)' : `${placedBarriers.length}/2 placed`}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400">
                {activeEmissions.map((rad) => (
                  <span key={rad} className="inline-flex items-center gap-1.5">
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: RAD_META[rad].color }}
                    />
                    <span className="text-slate-200">
                      {sourceId === 'mystery' ? '? Emission' : `${RAD_META[rad].symbol} ${RAD_META[rad].name}`}
                    </span>
                  </span>
                ))}
              </div>
            </div>

            {/* Canvas Viewport */}
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              className={`block h-[310px] w-full sm:h-[340px] touch-none ${
                isDraggingDetector ? 'cursor-grabbing' : 'cursor-crosshair'
              }`}
            />

            {/* Bottom Controls Strip: Distance Slider + Field Mode */}
            <div className="grid grid-cols-1 gap-4 border-t border-slate-800 bg-slate-900 px-4 py-3.5 sm:grid-cols-12 sm:items-center">
              <div className="sm:col-span-6">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="bench-distance" className="font-medium text-slate-300">
                    Source–Detector Distance
                  </label>
                  <span className="font-mono font-semibold tabular-nums text-white">
                    {distanceCm.toFixed(1)} cm
                  </span>
                </div>
                <input
                  id="bench-distance"
                  type="range"
                  min={BENCH_MIN_CM}
                  max={BENCH_MAX_CM}
                  step={distanceCm < 10 ? 0.5 : 1}
                  value={distanceCm}
                  onChange={(e) => setDistanceCm(parseFloat(e.target.value))}
                  className="lab-slider mt-2 w-full"
                />
                <div className="mt-1 flex justify-between text-[10px] font-mono text-slate-400">
                  <span>1 cm</span>
                  <span>5 cm (α range)</span>
                  <span>25 cm</span>
                  <span>50 cm</span>
                </div>
              </div>

              <div className="sm:col-span-6">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                    <Magnet className="h-3.5 w-3.5 text-slate-400" />
                    Deflection Field (A-Level)
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    {fieldMode === 'none'
                      ? 'Off'
                      : fieldMode === 'electric'
                      ? 'E-Field (+ top / − bottom)'
                      : fieldMode === 'magneticInto'
                      ? 'B-Field ⊗ Into'
                      : 'B-Field ⊙ Out'}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-950 p-1">
                  {(
                    [
                      { id: 'none', label: 'Off' },
                      { id: 'electric', label: 'Electric' },
                      { id: 'magneticInto', label: 'B ⊗' },
                      { id: 'magneticOut', label: 'B ⊙' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setFieldMode(mode.id)}
                      className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        fieldMode === mode.id
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Drag-and-Drop Barrier Shelf + Active Barrier Thickness Controls */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Barrier Materials Shelf
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Drag any absorber onto the optical bench above, or click to insert (stack up to 2 barriers).
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500">
                {placedBarriers.length}/2 active
              </span>
            </div>

            {/* Draggable Material Tiles */}
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {BARRIER_MATERIALS.map((mat) => (
                <div
                  key={mat.id}
                  draggable
                  onDragStart={(e) => {
                    setDraggedMaterialId(mat.id);
                    e.dataTransfer.setData('text/plain', mat.id);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onDragEnd={() => {
                    setDraggedMaterialId(null);
                    setIsOverDropZone(false);
                  }}
                  onClick={() => addBarrier(mat.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      addBarrier(mat.id);
                    }
                  }}
                  className="group flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-left transition-colors hover:border-blue-400 hover:bg-blue-50/40 cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="h-5 w-5 rounded border border-slate-300 shrink-0"
                      style={{ backgroundColor: mat.swatchColor }}
                    />
                    <GripVertical className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-600" />
                  </div>
                  <div className="mt-2.5">
                    <div className="text-sm font-semibold text-slate-900">{mat.shortName}</div>
                    <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                      {mat.defaultThicknessMm} mm · {mat.densityText}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Active Placed Barriers with Thickness Adjustment */}
            {placedBarriers.length > 0 && (
              <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Layers className="h-3.5 w-3.5 text-slate-500" />
                    Placed Barriers on Bench
                  </span>
                  <button
                    type="button"
                    onClick={() => setPlacedBarriers([])}
                    className="text-xs font-medium text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
                  >
                    Remove all
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {placedBarriers.map((pb) => {
                    const mat = BARRIER_MATERIALS.find((m) => m.id === pb.id)!;
                    return (
                      <div
                        key={pb.uid}
                        className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-3.5 w-3.5 rounded-sm border border-slate-300"
                              style={{ backgroundColor: mat.swatchColor }}
                            />
                            <span className="text-sm font-semibold text-slate-900">{mat.name}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeBarrier(pb.uid)}
                            aria-label={`Remove ${mat.name}`}
                            className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between text-xs">
                          <span className="text-slate-600">Thickness</span>
                          <span className="font-mono font-semibold tabular-nums text-slate-900">
                            {pb.thicknessMm >= 10 ? pb.thicknessMm.toFixed(0) : pb.thicknessMm.toFixed(2)} mm
                          </span>
                        </div>
                        <input
                          type="range"
                          min={mat.minThicknessMm}
                          max={mat.maxThicknessMm}
                          step={mat.stepMm}
                          value={pb.thicknessMm}
                          onChange={(e) => updateBarrierThickness(pb.uid, parseFloat(e.target.value))}
                          className="lab-slider mt-1.5 w-full"
                        />
                        <p className="mt-2 text-xs text-slate-500 leading-relaxed">{mat.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Recorded Observations Table */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Lab Observation Log
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Log readings across different materials and distances to construct penetration &amp; ionisation conclusions.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {observations.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setObservations([])}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Clear Log
                  </button>
                )}
                <button
                  type="button"
                  onClick={recordObservation}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-800 transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Record Reading
                </button>
              </div>
            </div>

            {observations.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">
                No readings recorded yet. Place a barrier on the bench and click <span className="font-medium text-slate-700">Record Reading</span> to compare count rates.
              </div>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-medium">Source</th>
                      <th className="py-2 pr-3 font-medium">Distance</th>
                      <th className="py-2 pr-3 font-medium">Barriers</th>
                      <th className="py-2 pr-3 font-medium">Field</th>
                      <th className="py-2 pr-3 font-medium text-right">Measured (cps)</th>
                      <th className="py-2 font-medium text-right">Corrected (cps)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {observations.map((row) => (
                      <tr key={row.id} className="text-slate-700">
                        <td className="py-2.5 pr-3 font-sans font-medium text-slate-900">{row.sourceName}</td>
                        <td className="py-2.5 pr-3">{row.distanceCm.toFixed(1)} cm</td>
                        <td className="py-2.5 pr-3 font-sans">{row.barriersLabel}</td>
                        <td className="py-2.5 pr-3 font-sans">{row.fieldLabel}</td>
                        <td className="py-2.5 pr-3 text-right">{row.measuredCps.toFixed(1)}</td>
                        <td className="py-2.5 text-right font-semibold text-blue-700">
                          {row.correctedCps.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT CONTROL & INSTRUMENT COLUMN (4 cols on xl) */}
        <div className="xl:col-span-4 space-y-5">
          {/* Live Geiger-Müller Counter Readout */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-sm font-semibold text-slate-900">Geiger-Müller Scaler</h2>
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeBackground}
                  onChange={(e) => setIncludeBackground(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                Background ({BACKGROUND_CPS.toFixed(2)} cps)
              </label>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs text-slate-500">Live Count Rate</div>
                <div className="mt-1 flex items-baseline">
                  <span className="text-3xl font-semibold font-mono tabular-nums text-slate-900">
                    {measuredCps.toFixed(1)}
                  </span>
                  <span className="ml-1.5 text-xs font-mono text-slate-400">cps</span>
                </div>
                <div className="mt-0.5 text-xs font-mono tabular-nums text-slate-500">
                  {Math.round(measuredCps * 60)} cpm
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500">Corrected (C − C_bg)</div>
                <div className="mt-1 flex items-baseline">
                  <span className="text-3xl font-semibold font-mono tabular-nums text-blue-700">
                    {correctedCps.toFixed(1)}
                  </span>
                  <span className="ml-1.5 text-xs font-mono text-slate-400">cps</span>
                </div>
                <div className="mt-0.5 text-xs font-mono tabular-nums text-slate-500">
                  Mean: {avgCountRate.toFixed(1)} cps ({Math.floor(elapsedSec)}s)
                </div>
              </div>
            </div>

            {/* Transmission Bar */}
            <div className="mt-4 pt-3.5 border-t border-slate-100">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Relative Transmission</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {physicsResult.transmissionPct.toFixed(1)}%
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-200"
                  style={{ width: `${Math.min(100, Math.max(0, physicsResult.transmissionPct))}%` }}
                />
              </div>

              {/* Physical explanation of what is happening right now */}
              <div className="mt-3 text-xs text-slate-600 leading-relaxed">
                {correctedCps < 0.8 ? (
                  <span className="text-slate-700">
                    <strong className="font-semibold text-slate-900">Signal at background level.</strong>{' '}
                    {physicsResult.perRad.find((r) => r.stoppedBy)?.stoppedBy
                      ? `Blocked by: ${physicsResult.perRad.find((r) => r.stoppedBy)?.stoppedBy}.`
                      : 'Radiation is fully absorbed before reaching the GM tube.'}
                  </span>
                ) : (
                  <span>
                    <strong className="font-semibold text-slate-900">Radiation detected.</strong>{' '}
                    {sourceId === 'mystery'
                      ? 'Test Paper, 5 mm Aluminium, and Lead to identify which radiation types pass through.'
                      : `Ionising power: ${activeSource.ionisationLevel}. Typical range in air: ${activeSource.rangeInAirText}.`}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Radioactive Source Selector */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-sm font-semibold text-slate-900">Sealed Radioactive Sources</h2>
              <span className="text-xs text-slate-500">Select emitter</span>
            </div>

            <div className="mt-3 space-y-2">
              {RADIATION_SOURCES.map((src) => {
                const isSelected = src.id === sourceId;
                return (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => setSourceId(src.id)}
                    className={`w-full rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/60'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md font-mono text-sm font-semibold text-white shrink-0"
                          style={{ backgroundColor: src.color }}
                        >
                          {src.labelSymbol}
                        </span>
                        <div>
                          <div className="text-sm font-semibold text-slate-900">{src.name}</div>
                          <div className="text-xs text-slate-500">
                            {src.syllabus} · {src.ionisationLevel} ionisation
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-mono text-slate-500 shrink-0">{src.chargeText}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Source Properties OR Mystery Source Challenge */}
          {sourceId === 'mystery' ? (
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h2 className="text-sm font-semibold text-slate-900">Identify Unknown Source X</h2>
                <button
                  type="button"
                  onClick={randomizeMystery}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  New Sample
                </button>
              </div>
              <p className="mt-3 text-xs text-slate-600 leading-relaxed">
                Move the GM tube to 2 cm, then test Paper (stops α), 5 mm Aluminium (stops β⁻), and thick Lead (reduces γ). Tick all emissions present:
              </p>

              <div className="mt-3.5 space-y-2">
                {(
                  [
                    { key: 'alpha', label: 'Alpha (α) — blocked by paper / >5 cm air' },
                    { key: 'betaMinus', label: 'Beta-minus (β⁻) — blocked by 5 mm aluminium' },
                    { key: 'gamma', label: 'Gamma (γ) — penetrates aluminium, reduced by lead' },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 cursor-pointer hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={mysteryGuess[item.key]}
                      onChange={(e) => {
                        setMysteryGuess((prev) => ({ ...prev, [item.key]: e.target.checked }));
                        setMysteryFeedback('idle');
                      }}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>

              <button
                type="button"
                onClick={checkMysteryAnswer}
                className="mt-4 w-full rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Verify Deduction
              </button>

              {mysteryFeedback !== 'idle' && (
                <div
                  className={`mt-3 flex items-start gap-2 rounded-lg border p-3 text-xs ${
                    mysteryFeedback === 'correct'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  {mysteryFeedback === 'correct' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <span>
                    {mysteryFeedback === 'correct'
                      ? `Correct! This sample emits ${MYSTERY_PRESETS[mysteryIndex].label}. Click "New Sample" to test another unknown source.`
                      : 'Not quite yet. Compare the count rate at 2 cm with no barrier, with Paper, and with 5 mm Aluminium.'}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-100">
                Source Physics Profile
              </h2>
              <p className="mt-3 text-xs text-slate-600 leading-relaxed">{activeSource.shortDesc}</p>
              <dl className="mt-3.5 grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs">
                <div>
                  <dt className="text-slate-500">Charge</dt>
                  <dd className="font-mono font-semibold text-slate-900 mt-0.5">{activeSource.chargeText}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Mass</dt>
                  <dd className="font-mono font-semibold text-slate-900 mt-0.5">{activeSource.massText}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Typical Speed</dt>
                  <dd className="font-mono font-semibold text-slate-900 mt-0.5">{activeSource.speedText}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Range in Air</dt>
                  <dd className="font-mono font-semibold text-slate-900 mt-0.5">{activeSource.rangeInAirText}</dd>
                </div>
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
