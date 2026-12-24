import React, { useMemo, useState } from 'react';
import { Download, Play, RotateCcw, Trash2, Sparkles, CheckCircle2 } from 'lucide-react';
import { BACKGROUND_CPS, computeTransmission, RadiationType, samplePoisson } from '../data/physicsData';
import { playGeigerClick } from '../utils/audio';

type DistSourceKey = 'co60' | 'am241' | 'sr90';

interface DistSourceConfig {
  id: DistSourceKey;
  name: string;
  symbol: string;
  rad: RadiationType;
  color: string;
  baseCps: number;
  minCm: number;
  maxCm: number;
  stepCm: number;
  defaultCm: number;
  sweepPoints: number[];
  note: string;
}

const DIST_SOURCES: DistSourceConfig[] = [
  {
    id: 'co60',
    name: 'Cobalt-60 (Gamma)',
    symbol: 'γ',
    rad: 'gamma',
    color: '#7C3AED',
    baseCps: 185,
    minCm: 4,
    maxCm: 60,
    stepCm: 2,
    defaultCm: 10,
    sweepPoints: [6, 10, 15, 20, 30, 40, 55],
    note: 'A-Level Required Practical 12: Gamma intensity follows the inverse-square law I = k / (d + x₀)². Plotting 1/√C against d gives a straight line with intercept −x₀.',
  },
  {
    id: 'am241',
    name: 'Americium-241 (Alpha)',
    symbol: 'α',
    rad: 'alpha',
    color: '#D97706',
    baseCps: 155,
    minCm: 1,
    maxCm: 10,
    stepCm: 0.5,
    defaultCm: 2,
    sweepPoints: [1, 2, 3, 4, 4.5, 5.5, 7, 9],
    note: 'GCSE & A-Level: Alpha particles lose energy rapidly via intense ionisation, producing a sharp cut-off range in air around 4 – 6 cm rather than an inverse-square curve.',
  },
  {
    id: 'sr90',
    name: 'Strontium-90 (Beta-minus)',
    symbol: 'β⁻',
    rad: 'betaMinus',
    color: '#0284C7',
    baseCps: 145,
    minCm: 4,
    maxCm: 60,
    stepCm: 2,
    defaultCm: 10,
    sweepPoints: [6, 12, 20, 30, 40, 50, 60],
    note: 'Beta particles undergo both geometric spreading and gradual air absorption/scattering across tens of centimetres.',
  },
];

interface DistanceReading {
  id: string;
  distanceCm: number;
  gateSeconds: number;
  rawCount: number;
  measuredCps: number;
  correctedCps: number;
  invSqrtC: number | null;
}

interface DistanceExperimentProps {
  soundEnabled: boolean;
}

export const DistanceExperiment: React.FC<DistanceExperimentProps> = ({ soundEnabled }) => {
  const [sourceKey, setSourceKey] = useState<DistSourceKey>('co60');
  const [distanceCm, setDistanceCm] = useState<number>(10);
  const [gateSeconds, setGateSeconds] = useState<number>(30);
  const [measuredBgCps, setMeasuredBgCps] = useState<number | null>(null);
  const [isCounting, setIsCounting] = useState<boolean>(false);
  const [countingLabel, setCountingLabel] = useState<string>('');
  const [readings, setReadings] = useState<DistanceReading[]>([]);
  const [plotMode, setPlotMode] = useState<'linear' | 'invSqrt'>('linear');
  const [showFitLine, setShowFitLine] = useState<boolean>(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const src = useMemo(() => DIST_SOURCES.find((s) => s.id === sourceKey)!, [sourceKey]);

  const handleSourceChange = (key: DistSourceKey) => {
    const next = DIST_SOURCES.find((s) => s.id === key)!;
    setSourceKey(key);
    setDistanceCm(next.defaultCm);
    setReadings([]);
    setHoveredIdx(null);
    if (key !== 'co60') setPlotMode('linear');
  };

  const getExpectedSourceCps = (dCm: number) => {
    const t = computeTransmission(src.rad, dCm, [], 'none');
    return src.baseCps * t.totalFraction;
  };

  const measureBackground = () => {
    if (isCounting) return;
    setIsCounting(true);
    setCountingLabel('Measuring background (60 s simulated)...');
    window.setTimeout(() => {
      const bgCount = samplePoisson(BACKGROUND_CPS * 60);
      setMeasuredBgCps(bgCount / 60);
      if (soundEnabled) playGeigerClick(0.2);
      setIsCounting(false);
      setCountingLabel('');
    }, 550);
  };

  const takeReadingAt = (targetCm: number) => {
    const bgUsed = measuredBgCps ?? 0;
    const expectedTotal = getExpectedSourceCps(targetCm) + BACKGROUND_CPS;
    const rawCount = samplePoisson(expectedTotal * gateSeconds);
    const measuredCps = rawCount / gateSeconds;
    const correctedCps = Math.max(0, measuredCps - bgUsed);
    const invSqrtC = correctedCps > 0.35 ? 1 / Math.sqrt(correctedCps) : null;

    return {
      id: `${Date.now()}-${Math.random()}`,
      distanceCm: targetCm,
      gateSeconds,
      rawCount,
      measuredCps,
      correctedCps,
      invSqrtC,
    };
  };

  const handleTakeSingleReading = () => {
    if (isCounting) return;
    setIsCounting(true);
    setCountingLabel(`Counting at ${distanceCm} cm (${gateSeconds} s gate)...`);
    window.setTimeout(() => {
      const entry = takeReadingAt(distanceCm);
      if (soundEnabled) playGeigerClick(0.22);
      setReadings((prev) =>
        [...prev.filter((r) => Math.abs(r.distanceCm - entry.distanceCm) > 0.01), entry].sort(
          (a, b) => a.distanceCm - b.distanceCm
        )
      );
      setIsCounting(false);
      setCountingLabel('');
    }, 450);
  };

  const handleRunSweep = () => {
    if (isCounting) return;
    const bg = measuredBgCps ?? samplePoisson(BACKGROUND_CPS * 60) / 60;
    if (measuredBgCps === null) setMeasuredBgCps(bg);

    const nextReadings: DistanceReading[] = src.sweepPoints.map((d) => {
      const expectedTotal = getExpectedSourceCps(d) + BACKGROUND_CPS;
      const rawCount = samplePoisson(expectedTotal * gateSeconds);
      const measuredCps = rawCount / gateSeconds;
      const correctedCps = Math.max(0, measuredCps - bg);
      return {
        id: `${d}-${Date.now()}-${Math.random()}`,
        distanceCm: d,
        gateSeconds,
        rawCount,
        measuredCps,
        correctedCps,
        invSqrtC: correctedCps > 0.35 ? 1 / Math.sqrt(correctedCps) : null,
      };
    });
    if (soundEnabled) playGeigerClick(0.22);
    setReadings(nextReadings);
  };

  // Linear regression on (d, 1/sqrt(Cc)) to find systematic offset x0 and R^2
  const regression = useMemo(() => {
    const pts = readings.filter((r) => r.invSqrtC !== null && r.correctedCps > 0.5);
    if (pts.length < 2) return null;
    const n = pts.length;
    const sumX = pts.reduce((a, p) => a + p.distanceCm, 0);
    const sumY = pts.reduce((a, p) => a + (p.invSqrtC ?? 0), 0);
    const sumXY = pts.reduce((a, p) => a + p.distanceCm * (p.invSqrtC ?? 0), 0);
    const sumXX = pts.reduce((a, p) => a + p.distanceCm * p.distanceCm, 0);

    const denom = n * sumXX - sumX * sumX;
    if (Math.abs(denom) < 1e-9) return null;

    const m = (n * sumXY - sumX * sumY) / denom;
    const b = (sumY - m * sumX) / n;
    const meanY = sumY / n;
    const ssTot = pts.reduce((a, p) => a + Math.pow((p.invSqrtC ?? 0) - meanY, 2), 0);
    const ssRes = pts.reduce((a, p) => a + Math.pow((p.invSqrtC ?? 0) - (m * p.distanceCm + b), 2), 0);
    const r2 = ssTot > 1e-9 ? Math.max(0, 1 - ssRes / ssTot) : 1;
    const x0 = m > 1e-6 ? b / m : 0; // Since y = m(d + x0) = m*d + m*x0

    return { m, b, r2, x0 };
  }, [readings]);

  const exportCsv = () => {
    if (readings.length === 0) return;
    const header = 'Distance (cm),Gate Time (s),Raw Count,Measured Rate (cps),Background (cps),Corrected Rate Cc (cps),1/sqrt(Cc)\n';
    const bg = measuredBgCps ?? 0;
    const body = readings
      .map(
        (r) =>
          `${r.distanceCm},${r.gateSeconds},${r.rawCount},${r.measuredCps.toFixed(3)},${bg.toFixed(3)},${r.correctedCps.toFixed(3)},${
            r.invSqrtC !== null ? r.invSqrtC.toFixed(4) : ''
          }`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `radiation_distance_${src.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // SVG Chart coordinate mapping
  const chartW = 640;
  const chartH = 310;
  const pad = { top: 22, right: 24, bottom: 46, left: 62 };
  const plotW = chartW - pad.left - pad.right;
  const plotH = chartH - pad.top - pad.bottom;

  const xMin = plotMode === 'invSqrt' ? -6 : 0;
  const xMax = src.maxCm;

  const yMax = useMemo(() => {
    if (plotMode === 'linear') {
      const dataMax = readings.reduce((m, r) => Math.max(m, r.correctedCps), 0);
      return Math.max(25, Math.ceil(Math.max(dataMax, src.baseCps * 0.65) / 20) * 20);
    }
    const dataMax = readings.reduce((m, r) => Math.max(m, r.invSqrtC ?? 0), 0);
    return Math.max(0.5, Math.ceil(dataMax * 1.15 * 10) / 10);
  }, [plotMode, readings, src.baseCps]);

  const mapX = (x: number) => pad.left + ((x - xMin) / (xMax - xMin)) * plotW;
  const mapY = (y: number) => pad.top + plotH - (Math.max(0, Math.min(yMax, y)) / yMax) * plotH;

  // Theoretical curve path for linear mode
  const theoryPath = useMemo(() => {
    if (plotMode !== 'linear') return '';
    const steps = 60;
    const parts: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const d = src.minCm + (i / steps) * (src.maxCm - src.minCm);
      const y = getExpectedSourceCps(d);
      const px = mapX(d);
      const py = mapY(y);
      parts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
    }
    return parts.join(' ');
  }, [plotMode, src, yMax]);

  const benchPosPct = ((distanceCm - src.minCm) / (src.maxCm - src.minCm)) * 72 + 18;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            A-Level Required Practical 12 &amp; GCSE Range Investigation
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Counts vs Distance Experiment
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Measure background radiation, position the Geiger-Müller tube along the metre rule, and verify the inverse-square law for gamma rays or the sharp air range of alpha particles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRunSweep}
            disabled={isCounting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-blue-600" />
            Quick 7-Point Sweep
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={readings.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setReadings([]);
              setMeasuredBgCps(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Data
          </button>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Left Control Column (4 cols) */}
        <div className="xl:col-span-4 space-y-5">
          {/* Source Selector */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-100">
              1. Select Radiation Source
            </h2>
            <div className="mt-3 space-y-2">
              {DIST_SOURCES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSourceChange(s.id)}
                  className={`w-full rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                    sourceKey === s.id
                      ? 'border-blue-600 bg-blue-50/60'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">{s.name}</span>
                    <span
                      className="inline-flex h-6 w-6 items-center justify-center rounded font-mono text-xs font-semibold text-white"
                      style={{ backgroundColor: s.color }}
                    >
                      {s.symbol}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Bench range: {s.minCm} – {s.maxCm} cm
                  </div>
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-600 leading-relaxed">{src.note}</p>
          </div>

          {/* Measurement Controls */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-100">
              2. Take Measurements
            </h2>

            {/* Background Measurement */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-slate-800">Background Count Rate (C_bg)</div>
                  <div className="mt-0.5 text-xs font-mono tabular-nums text-slate-600">
                    {measuredBgCps !== null ? `${measuredBgCps.toFixed(2)} cps (${Math.round(measuredBgCps * 60)} cpm)` : 'Not measured yet'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={measureBackground}
                  disabled={isCounting}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {measuredBgCps !== null ? 'Re-measure' : 'Measure Bg'}
                </button>
              </div>
              {measuredBgCps === null && (
                <p className="mt-2 text-[11px] text-amber-700">
                  Tip: Always measure background radiation first so it is subtracted from each count rate.
                </p>
              )}
            </div>

            {/* Distance Slider */}
            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="exp-dist-slider" className="font-medium text-slate-700">
                  Detector Distance (d)
                </label>
                <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                  {distanceCm.toFixed(src.stepCm < 1 ? 1 : 0)} cm
                </span>
              </div>
              <input
                id="exp-dist-slider"
                type="range"
                min={src.minCm}
                max={src.maxCm}
                step={src.stepCm}
                value={distanceCm}
                onChange={(e) => setDistanceCm(parseFloat(e.target.value))}
                className="lab-slider mt-2 w-full"
              />
              <div className="mt-1 flex justify-between text-[10px] font-mono text-slate-400">
                <span>{src.minCm} cm</span>
                <span>{Math.round((src.minCm + src.maxCm) / 2)} cm</span>
                <span>{src.maxCm} cm</span>
              </div>
            </div>

            {/* Counting Gate Time */}
            <div>
              <div className="text-xs font-medium text-slate-700 mb-1.5">Counting Gate Duration</div>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 p-1">
                {[10, 30, 60].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setGateSeconds(sec)}
                    className={`rounded-md py-1.5 text-xs font-mono font-medium transition-colors cursor-pointer ${
                      gateSeconds === sec ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {sec} s
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleTakeSingleReading}
              disabled={isCounting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Play className="h-4 w-4" />
              {isCounting ? countingLabel : `Take Reading at ${distanceCm} cm`}
            </button>
          </div>

          {/* A-Level Analysis Box */}
          {sourceKey === 'co60' && regression && (
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <h2 className="text-sm font-semibold text-slate-900">Inverse-Square Linear Fit</h2>
              </div>
              <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">
                From <span className="font-mono text-slate-800">1/√C_c = m(d + x₀)</span> fitted to your readings:
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-slate-500">Systematic Offset (x₀)</dt>
                  <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-blue-700">
                    {regression.x0.toFixed(2)} cm
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Linearity (R²)</dt>
                  <dd className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900">
                    {regression.r2.toFixed(4)}
                  </dd>
                </div>
              </dl>
              <p className="mt-2.5 text-[11px] text-slate-500 leading-relaxed">
                The true source-to-sensitive-volume offset in this apparatus is <span className="font-mono">2.00 cm</span> (recessed holder + GM tube end window).
              </p>
            </div>
          )}
        </div>

        {/* Right Graph + Apparatus + Data Table (8 cols) */}
        <div className="xl:col-span-8 space-y-5">
          {/* Compact Bench Position Visual */}
          <div className="rounded-xl border border-slate-200 bg-slate-950 p-4 text-slate-200">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400 mb-3">
              <span>APPARATUS BENCH · {src.name.toUpperCase()}</span>
              <span>d = {distanceCm.toFixed(src.stepCm < 1 ? 1 : 0)} cm</span>
            </div>
            <div className="relative h-20 rounded-lg bg-slate-900 border border-slate-800 overflow-hidden">
              {/* Optical beam cone */}
              <div
                className="absolute top-1/2 -translate-y-1/2 h-8 opacity-25 transition-all duration-200"
                style={{
                  left: '14%',
                  width: `${Math.max(4, benchPosPct - 14)}%`,
                  background: `linear-gradient(90deg, ${src.color}, transparent)`,
                }}
              />
              {/* Source holder */}
              <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
                <div className="flex h-11 w-14 flex-col items-center justify-center rounded bg-slate-800 border border-slate-600 font-mono text-[11px]">
                  <span className="font-semibold text-white">{src.symbol}</span>
                  <span className="text-[9px] text-slate-400">0 cm</span>
                </div>
              </div>

              {/* GM Tube positioned dynamically */}
              <div
                className="absolute top-1/2 -translate-y-1/2 transition-all duration-200 flex items-center"
                style={{ left: `${benchPosPct}%` }}
              >
                <div className="h-9 w-1.5 bg-sky-400 rounded-l" />
                <div className="flex h-10 w-16 flex-col items-center justify-center rounded-r bg-slate-800 border border-slate-600 font-mono text-[10px]">
                  <span className="font-semibold text-white">GM</span>
                  <span className="text-sky-300">{distanceCm} cm</span>
                </div>
              </div>

              {/* Ruler rail */}
              <div className="absolute bottom-0 inset-x-0 h-3 bg-slate-800/90 border-t border-slate-700" />
            </div>
          </div>

          {/* Interactive Scientific SVG Graph */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {plotMode === 'linear' ? 'Corrected Count Rate vs Distance' : 'Inverse-Square Linearisation (1/√C_c vs d)'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {plotMode === 'linear'
                    ? 'Hover over any plotted measurement point to inspect exact coordinates.'
                    : 'Straight line confirms I ∝ 1/(d + x₀)²; negative x-intercept reveals systematic zero error x₀.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {sourceKey === 'co60' && (
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => setPlotMode('linear')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        plotMode === 'linear' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      C_c vs d
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlotMode('invSqrt')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        plotMode === 'invSqrt' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      1/√C_c vs d
                    </button>
                  </div>
                )}

                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer ml-1">
                  <input
                    type="checkbox"
                    checked={showFitLine}
                    onChange={(e) => setShowFitLine(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                  />
                  {plotMode === 'linear' ? 'Model curve' : 'Best-fit line'}
                </label>
              </div>
            </div>

            <div className="mt-4 relative">
              <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-auto select-none">
                {/* Horizontal grid lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const val = frac * yMax;
                  const y = mapY(val);
                  return (
                    <g key={frac}>
                      <line x1={pad.left} y1={y} x2={chartW - pad.right} y2={y} stroke="#E2E8F0" strokeWidth="1" />
                      <text
                        x={pad.left - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-500 font-mono text-[10px]"
                      >
                        {plotMode === 'linear' ? Math.round(val) : val.toFixed(2)}
                      </text>
                    </g>
                  );
                })}

                {/* Vertical grid lines */}
                {Array.from({ length: 7 }, (_, i) => {
                  const val = xMin + (i / 6) * (xMax - xMin);
                  const x = mapX(val);
                  return (
                    <g key={i}>
                      <line x1={x} y1={pad.top} x2={x} y2={chartH - pad.bottom} stroke="#F1F5F9" strokeWidth="1" />
                      <text
                        x={x}
                        y={chartH - pad.bottom + 16}
                        textAnchor="middle"
                        className="fill-slate-500 font-mono text-[10px]"
                      >
                        {val.toFixed(src.maxCm <= 12 ? 1 : 0)}
                      </text>
                    </g>
                  );
                })}

                {/* Zero x-axis vertical reference line in invSqrt mode */}
                {plotMode === 'invSqrt' && (
                  <line
                    x1={mapX(0)}
                    y1={pad.top}
                    x2={mapX(0)}
                    y2={chartH - pad.bottom}
                    stroke="#94A3B8"
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                  />
                )}

                {/* Axes */}
                <line x1={pad.left} y1={pad.top} x2={pad.left} y2={chartH - pad.bottom} stroke="#475569" strokeWidth="1.5" />
                <line
                  x1={pad.left}
                  y1={chartH - pad.bottom}
                  x2={chartW - pad.right}
                  y2={chartH - pad.bottom}
                  stroke="#475569"
                  strokeWidth="1.5"
                />

                {/* Axis Titles */}
                <text
                  x={pad.left + plotW / 2}
                  y={chartH - 8}
                  textAnchor="middle"
                  className="fill-slate-700 text-[11px] font-medium"
                >
                  Measured Distance d (cm)
                </text>
                <text
                  x={16}
                  y={pad.top + plotH / 2}
                  textAnchor="middle"
                  transform={`rotate(-90 16 ${pad.top + plotH / 2})`}
                  className="fill-slate-700 text-[11px] font-medium"
                >
                  {plotMode === 'linear' ? 'Corrected Count Rate C_c (cps)' : '1 / √C_c (s¹/²)'}
                </text>

                {/* Theoretical Curve or Regression Fit */}
                {showFitLine && plotMode === 'linear' && (
                  <path
                    d={theoryPath}
                    fill="none"
                    stroke={src.color}
                    strokeWidth="2"
                    strokeDasharray="6 4"
                    opacity="0.65"
                  />
                )}

                {showFitLine && plotMode === 'invSqrt' && regression && (
                  <>
                    <line
                      x1={mapX(Math.max(xMin, -regression.x0))}
                      y1={mapY(Math.max(0, regression.m * Math.max(xMin, -regression.x0) + regression.b))}
                      x2={mapX(xMax)}
                      y2={mapY(regression.m * xMax + regression.b)}
                      stroke="#1D4ED8"
                      strokeWidth="2"
                      strokeDasharray="6 4"
                    />
                    {/* Intercept marker */}
                    {regression.x0 > 0 && regression.x0 < 6 && (
                      <g>
                        <circle cx={mapX(-regression.x0)} cy={mapY(0)} r="4" fill="#DC2626" />
                        <text
                          x={mapX(-regression.x0) + 6}
                          y={mapY(0) - 8}
                          className="fill-rose-700 font-mono text-[10px] font-semibold"
                        >
                          −x₀ = −{regression.x0.toFixed(1)} cm
                        </text>
                      </g>
                    )}
                  </>
                )}

                {/* Plotted Measured Data Points */}
                {readings.map((r, idx) => {
                  const yVal = plotMode === 'linear' ? r.correctedCps : r.invSqrtC;
                  if (yVal === null) return null;
                  const cx = mapX(r.distanceCm);
                  const cy = mapY(yVal);
                  const isHovered = hoveredIdx === idx;

                  return (
                    <g
                      key={r.id}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className="cursor-pointer"
                    >
                      {isHovered && (
                        <>
                          <line x1={cx} y1={pad.top} x2={cx} y2={chartH - pad.bottom} stroke="#CBD5E1" strokeDasharray="3 3" />
                          <line x1={pad.left} y1={cy} x2={chartW - pad.right} y2={cy} stroke="#CBD5E1" strokeDasharray="3 3" />
                        </>
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isHovered ? 6 : 4.5}
                        fill={src.color}
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Compact Crosshair Readout */}
              {hoveredIdx !== null && readings[hoveredIdx] && (
                <div className="absolute right-3 top-3 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs font-mono tabular-nums shadow-sm">
                  <div className="font-semibold text-slate-900">
                    d = {readings[hoveredIdx].distanceCm} cm
                  </div>
                  <div className="text-slate-600">
                    C_c = {readings[hoveredIdx].correctedCps.toFixed(2)} cps
                  </div>
                  {readings[hoveredIdx].invSqrtC !== null && (
                    <div className="text-blue-700">
                      1/√C_c = {readings[hoveredIdx].invSqrtC.toFixed(4)}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Data Table */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-sm font-semibold text-slate-900">
                Recorded Measurements ({readings.length})
              </h2>
              <span className="text-xs font-mono text-slate-500">
                C_bg = {measuredBgCps !== null ? `${measuredBgCps.toFixed(2)} cps` : '0.00 cps (unmeasured)'}
              </span>
            </div>

            {readings.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">
                Click <span className="font-medium text-slate-700">Measure Bg</span>, choose a distance, and click{' '}
                <span className="font-medium text-slate-700">Take Reading</span> (or use <span className="font-medium text-slate-700">Quick 7-Point Sweep</span>).
              </div>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-medium">Distance d (cm)</th>
                      <th className="py-2 pr-3 font-medium text-right">Raw Count N</th>
                      <th className="py-2 pr-3 font-medium text-right">Measured C (cps)</th>
                      <th className="py-2 pr-3 font-medium text-right">Corrected C_c (cps)</th>
                      <th className="py-2 pr-3 font-medium text-right">1 / √C_c</th>
                      <th className="py-2 text-right font-medium">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {readings.map((r) => (
                      <tr key={r.id} className="text-slate-700">
                        <td className="py-2 pr-3 font-semibold text-slate-900">{r.distanceCm.toFixed(src.stepCm < 1 ? 1 : 0)}</td>
                        <td className="py-2 pr-3 text-right">{r.rawCount}</td>
                        <td className="py-2 pr-3 text-right">{r.measuredCps.toFixed(2)}</td>
                        <td className="py-2 pr-3 text-right font-semibold text-blue-700">{r.correctedCps.toFixed(2)}</td>
                        <td className="py-2 pr-3 text-right">{r.invSqrtC !== null ? r.invSqrtC.toFixed(4) : '—'}</td>
                        <td className="py-2 text-right">
                          <button
                            type="button"
                            onClick={() => setReadings((prev) => prev.filter((item) => item.id !== r.id))}
                            aria-label={`Delete reading at ${r.distanceCm} cm`}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
