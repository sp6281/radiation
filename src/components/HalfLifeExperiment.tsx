import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  Download,
  CheckCircle2,
  AlertCircle,
  Shuffle,
} from 'lucide-react';
import {
  BACKGROUND_CPS,
  HALF_LIFE_ISOTOPES,
  HalfLifeIsotope,
  samplePoisson,
} from '../data/physicsData';
import { playGeigerClick } from '../utils/audio';
import { Nuclide } from './Nuclide';

interface DecayPoint {
  timeSec: number;
  measuredCps: number;
  correctedCps: number;
  lnC: number | null;
}

interface HalfLifeExperimentProps {
  soundEnabled: boolean;
}

export const HalfLifeExperiment: React.FC<HalfLifeExperimentProps> = ({ soundEnabled }) => {
  const [isotopeId, setIsotopeId] = useState<string>('pa234m');
  const [mysteryHalfLife, setMysteryHalfLife] = useState<number>(64);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(5);
  const [autoLogIntervalSec, setAutoLogIntervalSec] = useState<number>(15); // 0 = manual only
  const [subtractBackground, setSubtractBackground] = useState<boolean>(true);
  const [plotMode, setPlotMode] = useState<'linear' | 'log'>('linear');
  const [showConstructionLines, setShowConstructionLines] = useState<boolean>(true);

  // Simulation live state
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [liveMeasuredCps, setLiveMeasuredCps] = useState<number>(0);
  const [points, setPoints] = useState<DecayPoint[]>([]);
  const [nuclei, setNuclei] = useState<boolean[]>(() => Array(100).fill(true)); // true = undecayed

  // Student half-life answer check
  const [studentInput, setStudentInput] = useState<string>('');
  const [checkResult, setCheckResult] = useState<'idle' | 'correct' | 'close' | 'incorrect'>('idle');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const lastAutoLogRef = useRef<number>(-999);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const activeIsotope: HalfLifeIsotope = useMemo(() => {
    const found = HALF_LIFE_ISOTOPES.find((iso) => iso.id === isotopeId) ?? HALF_LIFE_ISOTOPES[0];
    if (found.isMystery) {
      return { ...found, halfLifeSeconds: mysteryHalfLife };
    }
    return found;
  }, [isotopeId, mysteryHalfLife]);

  const trueLambda = Math.LN2 / activeIsotope.halfLifeSeconds;

  // Reset run cleanly
  const resetExperiment = (nextIso?: HalfLifeIsotope) => {
    const iso = nextIso ?? activeIsotope;
    setIsRunning(false);
    setElapsedSec(0);
    setNuclei(Array(100).fill(true));
    setPoints([]);
    lastAutoLogRef.current = -999;
    setCheckResult('idle');
    setHoveredIdx(null);
    const initialSample = samplePoisson((iso.initialCountRateCps + BACKGROUND_CPS) * 2) / 2;
    setLiveMeasuredCps(initialSample);
  };

  // Initialize live reading on mount or isotope change
  useEffect(() => {
    resetExperiment(activeIsotope);
  }, [isotopeId, mysteryHalfLife]);

  const recordDataPoint = (tSec: number, measured: number) => {
    const corrected = Math.max(0, measured - (subtractBackground ? BACKGROUND_CPS : 0));
    const lnC = corrected > 0.25 ? Math.log(corrected) : null;
    setPoints((prev) => {
      if (prev.length > 0 && Math.abs(prev[prev.length - 1].timeSec - tSec) < 0.8) {
        return prev;
      }
      return [...prev, { timeSec: tSec, measuredCps: measured, correctedCps: corrected, lnC }];
    });
  };

  // Simulation loop (ticks every 200ms real time)
  useEffect(() => {
    if (!isRunning) return;

    const realStepMs = 200;
    const timer = window.setInterval(() => {
      const simDt = (realStepMs / 1000) * speedMultiplier;

      setElapsedSec((prevT) => {
        const nextT = prevT + simDt;
        const expectedSource = activeIsotope.initialCountRateCps * Math.exp(-trueLambda * nextT);
        const expectedTotal = expectedSource + BACKGROUND_CPS;
        // Sample over an effective 4-second counting gate so curve has authentic Poisson scatter
        const measured = samplePoisson(expectedTotal * 4) / 4;
        setLiveMeasuredCps(measured);

        if (soundRef.current && Math.random() < Math.min(0.95, expectedTotal / 45)) {
          playGeigerClick(0.14);
        }

        // Update 100-nuclei visual stochastic lattice
        const decayProb = 1 - Math.exp(-trueLambda * simDt);
        setNuclei((prevNuclei) =>
          prevNuclei.map((alive) => (alive ? Math.random() > decayProb : false))
        );

        // Auto-record data point if interval enabled
        if (autoLogIntervalSec > 0 && nextT - lastAutoLogRef.current >= autoLogIntervalSec) {
          lastAutoLogRef.current = nextT;
          recordDataPoint(nextT, measured);
        }

        // Stop automatically after ~4.5 half-lives so the curve stays well framed
        if (nextT >= activeIsotope.halfLifeSeconds * 4.5) {
          setIsRunning(false);
        }

        return nextT;
      });
    }, realStepMs);

    return () => window.clearInterval(timer);
  }, [isRunning, speedMultiplier, activeIsotope, trueLambda, autoLogIntervalSec, subtractBackground]);

  const handleToggleRun = () => {
    if (!isRunning && elapsedSec === 0) {
      // Log t = 0 initial point automatically when starting fresh
      const initialMeasured = samplePoisson((activeIsotope.initialCountRateCps + BACKGROUND_CPS) * 4) / 4;
      setLiveMeasuredCps(initialMeasured);
      lastAutoLogRef.current = 0;
      recordDataPoint(0, initialMeasured);
    }
    setIsRunning((r) => !r);
  };

  const handleManualRecord = () => {
    recordDataPoint(elapsedSec, liveMeasuredCps);
  };

  const randomizeMystery = () => {
    const newHalfLife = Math.round(42 + Math.random() * 72);
    setMysteryHalfLife(newHalfLife);
    setStudentInput('');
    setCheckResult('idle');
  };

  const handleCheckStudentHalfLife = () => {
    const val = parseFloat(studentInput);
    if (!Number.isFinite(val) || val <= 0) return;
    const errPct = Math.abs(val - activeIsotope.halfLifeSeconds) / activeIsotope.halfLifeSeconds;
    if (errPct <= 0.1) setCheckResult('correct');
    else if (errPct <= 0.2) setCheckResult('close');
    else setCheckResult('incorrect');
  };

  // Linear regression on ln(Cc) vs t to estimate lambda & t1/2 from student data
  const logFit = useMemo(() => {
    const valid = points.filter((p) => p.lnC !== null && p.correctedCps > 1.5);
    if (valid.length < 3) return null;
    const n = valid.length;
    const sumX = valid.reduce((a, p) => a + p.timeSec, 0);
    const sumY = valid.reduce((a, p) => a + (p.lnC ?? 0), 0);
    const sumXY = valid.reduce((a, p) => a + p.timeSec * (p.lnC ?? 0), 0);
    const sumXX = valid.reduce((a, p) => a + p.timeSec * p.timeSec, 0);
    const denom = n * sumXX - sumX * sumX;
    if (Math.abs(denom) < 1e-9) return null;
    const slope = (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;
    const estLambda = -slope;
    if (estLambda <= 0) return null;
    return {
      slope,
      intercept,
      estLambda,
      estHalfLife: Math.LN2 / estLambda,
    };
  }, [points]);

  const exportCsv = () => {
    if (points.length === 0) return;
    const header = 'Time (s),Measured Count Rate (cps),Corrected Count Rate Cc (cps),ln(Cc)\n';
    const body = points
      .map(
        (p) =>
          `${p.timeSec.toFixed(1)},${p.measuredCps.toFixed(2)},${p.correctedCps.toFixed(2)},${
            p.lnC !== null ? p.lnC.toFixed(4) : ''
          }`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `radiation_halflife_${activeIsotope.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const undecayedCount = nuclei.filter(Boolean).length;
  const correctedLiveCps = Math.max(0, liveMeasuredCps - (subtractBackground ? BACKGROUND_CPS : 0));

  // SVG Graph geometry
  const chartW = 640;
  const chartH = 310;
  const pad = { top: 22, right: 24, bottom: 46, left: 60 };
  const plotW = chartW - pad.left - pad.right;
  const plotH = chartH - pad.top - pad.bottom;

  const maxTimeX = Math.max(
    Math.ceil((activeIsotope.halfLifeSeconds * 3.8) / 20) * 20,
    Math.ceil(elapsedSec / 20) * 20
  );
  const yMaxLinear = Math.ceil((activeIsotope.initialCountRateCps * 1.15) / 20) * 20;
  const yMaxLog = Math.ceil(Math.log(activeIsotope.initialCountRateCps * 1.2) * 2) / 2;

  const mapX = (t: number) => pad.left + (Math.min(maxTimeX, t) / maxTimeX) * plotW;
  const mapY = (val: number) => {
    const maxV = plotMode === 'linear' ? yMaxLinear : yMaxLog;
    return pad.top + plotH - (Math.max(0, Math.min(maxV, val)) / maxV) * plotH;
  };

  // Theoretical curve path (only shown for non-mystery OR after student passes mystery)
  const revealTruth = !activeIsotope.isMystery || checkResult === 'correct';
  const theoryPath = useMemo(() => {
    if (!revealTruth) return '';
    const steps = 70;
    const parts: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * maxTimeX;
      const c = activeIsotope.initialCountRateCps * Math.exp(-trueLambda * t);
      const val = plotMode === 'linear' ? c : Math.log(Math.max(0.5, c));
      if (plotMode === 'log' && val < 0) break;
      parts.push(`${i === 0 ? 'M' : 'L'} ${mapX(t).toFixed(1)} ${mapY(val).toFixed(1)}`);
    }
    return parts.join(' ');
  }, [revealTruth, maxTimeX, activeIsotope, trueLambda, plotMode, yMaxLinear, yMaxLog]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            GCSE Half-Life Curve &amp; A-Level Exponential Decay Law (N = N₀e⁻λᵗ)
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Half-Life Measurement Lab
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Observe random nuclear decay in real time, record corrected count rates against time, and determine half-life (t₁/₂) and decay constant (λ) from linear or logarithmic plots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={exportCsv}
            disabled={points.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => resetExperiment()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Sample
          </button>
        </div>
      </div>

      {/* Main Two-Column Lab Layout */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Left Column: Isotope, Controls, 100-Nuclei Grid (4 cols) */}
        <div className="xl:col-span-4 space-y-5">
          {/* Isotope Picker */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-sm font-semibold text-slate-900">Radioactive Sample</h2>
              {activeIsotope.isMystery && (
                <button
                  type="button"
                  onClick={randomizeMystery}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  New Mystery
                </button>
              )}
            </div>

            <div className="mt-3 space-y-2">
              {HALF_LIFE_ISOTOPES.map((iso) => (
                <button
                  key={iso.id}
                  type="button"
                  onClick={() => setIsotopeId(iso.id)}
                  className={`w-full rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                    isotopeId === iso.id
                      ? 'border-blue-600 bg-blue-50/60'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{iso.name}</span>
                    <span className="text-xs font-mono text-slate-500">{iso.decayType}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                    <Nuclide mass={iso.massNumber} atomic={iso.atomicNumber} symbol={iso.symbol} size="sm" />
                    <span>→</span>
                    <Nuclide mass={iso.daughterMass} atomic={iso.daughterAtomic} symbol={iso.daughterSymbol} size="sm" />
                  </div>
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-600 leading-relaxed">{activeIsotope.syllabusNote}</p>
          </div>

          {/* Timer & Logging Controls */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-sm font-semibold text-slate-900">Decay Timer &amp; Sampling</h2>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={subtractBackground}
                  onChange={(e) => setSubtractBackground(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                />
                Subtract Bg
              </label>
            </div>

            {/* Live Numeric Scaler */}
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-950 p-4 text-white">
              <div>
                <div className="text-[11px] font-mono text-slate-400">ELAPSED TIME</div>
                <div className="mt-1 text-2xl font-semibold font-mono tabular-nums">
                  {elapsedSec.toFixed(1)}
                  <span className="ml-1 text-xs font-normal text-slate-400">s</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] font-mono text-slate-400">CORRECTED RATE</div>
                <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-sky-400">
                  {correctedLiveCps.toFixed(1)}
                  <span className="ml-1 text-xs font-normal text-slate-400">cps</span>
                </div>
              </div>
            </div>

            {/* Speed & Auto-sample selectors */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-xs font-medium text-slate-700 mb-1.5">Lab Speed</div>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                  {[1, 5, 15].map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setSpeedMultiplier(spd)}
                      className={`rounded-md py-1 text-xs font-mono font-medium transition-colors cursor-pointer ${
                        speedMultiplier === spd
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {spd}×
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-700 mb-1.5">Sampling</div>
                <select
                  value={autoLogIntervalSec}
                  onChange={(e) => setAutoLogIntervalSec(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
                >
                  <option value={10}>Auto every 10 s</option>
                  <option value={15}>Auto every 15 s</option>
                  <option value={25}>Auto every 25 s</option>
                  <option value={0}>Manual only</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleRun}
                className={`flex-1 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer ${
                  isRunning ? 'bg-slate-900 hover:bg-slate-800' : 'bg-blue-700 hover:bg-blue-800'
                }`}
              >
                {isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {isRunning ? 'Pause Timer' : elapsedSec > 0 ? 'Resume' : 'Start Decay'}
              </button>

              <button
                type="button"
                onClick={handleManualRecord}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Log Point
              </button>
            </div>
          </div>

          {/* 100-Nuclei Random Decay Visualizer */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-sm font-semibold text-slate-900">100-Nuclei Random Decay Model</h2>
              <span className="text-xs font-mono tabular-nums text-slate-600">
                {undecayedCount} / 100 left
              </span>
            </div>
            <div className="mt-3.5 grid grid-cols-10 gap-1.5">
              {nuclei.map((alive, idx) => (
                <div
                  key={idx}
                  className={`aspect-square rounded-full transition-colors duration-300 ${
                    alive ? 'bg-blue-600' : 'bg-slate-200'
                  }`}
                  title={alive ? 'Undecayed parent nucleus' : 'Decayed daughter nucleus'}
                />
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                Parent ({activeIsotope.symbol})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
                Daughter ({activeIsotope.daughterSymbol})
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Decay Graph, Student Half-Life Check, Data Table (8 cols) */}
        <div className="xl:col-span-8 space-y-5">
          {/* Interactive SVG Decay Curve */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {plotMode === 'linear' ? 'Activity / Count Rate Decay Curve' : 'Logarithmic Plot: ln(C_c) vs Time (A-Level)'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {plotMode === 'linear'
                    ? 'Measure the time taken for the corrected count rate to halve across consecutive intervals.'
                    : 'From C = C₀e⁻λᵗ, taking natural logs gives ln(C) = ln(C₀) − λt (gradient = −λ).'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setPlotMode('linear')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      plotMode === 'linear' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    C_c vs t
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlotMode('log')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      plotMode === 'log' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    ln(C_c) vs t
                  </button>
                </div>

                {plotMode === 'linear' && revealTruth && (
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer ml-1">
                    <input
                      type="checkbox"
                      checked={showConstructionLines}
                      onChange={(e) => setShowConstructionLines(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                    />
                    t₁/₂ guides
                  </label>
                )}
              </div>
            </div>

            <div className="mt-4 relative">
              <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-auto select-none">
                {/* Horizontal grid */}
                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const val = frac * (plotMode === 'linear' ? yMaxLinear : yMaxLog);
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
                        {plotMode === 'linear' ? Math.round(val) : val.toFixed(1)}
                      </text>
                    </g>
                  );
                })}

                {/* Vertical grid */}
                {[0, 0.2, 0.4, 0.6, 0.8, 1].map((frac) => {
                  const t = frac * maxTimeX;
                  const x = mapX(t);
                  return (
                    <g key={frac}>
                      <line x1={x} y1={pad.top} x2={x} y2={chartH - pad.bottom} stroke="#F1F5F9" strokeWidth="1" />
                      <text
                        x={x}
                        y={chartH - pad.bottom + 16}
                        textAnchor="middle"
                        className="fill-slate-500 font-mono text-[10px]"
                      >
                        {Math.round(t)}
                      </text>
                    </g>
                  );
                })}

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
                  Elapsed Time t (s)
                </text>
                <text
                  x={16}
                  y={pad.top + plotH / 2}
                  textAnchor="middle"
                  transform={`rotate(-90 16 ${pad.top + plotH / 2})`}
                  className="fill-slate-700 text-[11px] font-medium"
                >
                  {plotMode === 'linear' ? 'Corrected Count Rate C_c (cps)' : 'ln(C_c)'}
                </text>

                {/* Half-Life Construction Lines (C0/2, C0/4) */}
                {plotMode === 'linear' && showConstructionLines && revealTruth && (
                  <>
                    {[1, 2].map((mult) => {
                      const cLevel = activeIsotope.initialCountRateCps / Math.pow(2, mult);
                      const tLevel = activeIsotope.halfLifeSeconds * mult;
                      if (tLevel > maxTimeX) return null;
                      const x = mapX(tLevel);
                      const y = mapY(cLevel);
                      return (
                        <g key={mult}>
                          <line
                            x1={pad.left}
                            y1={y}
                            x2={x}
                            y2={y}
                            stroke="#D97706"
                            strokeWidth="1.3"
                            strokeDasharray="4 4"
                          />
                          <line
                            x1={x}
                            y1={y}
                            x2={x}
                            y2={chartH - pad.bottom}
                            stroke="#D97706"
                            strokeWidth="1.3"
                            strokeDasharray="4 4"
                          />
                          <text
                            x={x + 4}
                            y={y - 5}
                            className="fill-amber-700 font-mono text-[10px] font-semibold"
                          >
                            {mult === 1 ? 'C₀/2 → t₁/₂' : 'C₀/4 → 2t₁/₂'} ({tLevel.toFixed(0)}s)
                          </text>
                        </g>
                      );
                    })}
                  </>
                )}

                {/* Theoretical model curve */}
                {theoryPath && (
                  <path
                    d={theoryPath}
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="2"
                    strokeDasharray="6 4"
                    opacity="0.6"
                  />
                )}

                {/* Student log best-fit line */}
                {plotMode === 'log' && logFit && (
                  <line
                    x1={mapX(0)}
                    y1={mapY(logFit.intercept)}
                    x2={mapX(maxTimeX)}
                    y2={mapY(Math.max(0, logFit.slope * maxTimeX + logFit.intercept))}
                    stroke="#0F766E"
                    strokeWidth="2"
                  />
                )}

                {/* Experimental Data Points */}
                {points.map((p, idx) => {
                  const val = plotMode === 'linear' ? p.correctedCps : p.lnC;
                  if (val === null || val < 0) return null;
                  const cx = mapX(p.timeSec);
                  const cy = mapY(val);
                  const isHovered = hoveredIdx === idx;
                  return (
                    <g
                      key={idx}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isHovered ? 6 : 4.2}
                        fill="#1D4ED8"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                    </g>
                  );
                })}
              </svg>

              {hoveredIdx !== null && points[hoveredIdx] && (
                <div className="absolute right-3 top-3 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs font-mono tabular-nums shadow-sm">
                  <div className="font-semibold text-slate-900">t = {points[hoveredIdx].timeSec.toFixed(1)} s</div>
                  <div className="text-blue-700">C_c = {points[hoveredIdx].correctedCps.toFixed(2)} cps</div>
                  {points[hoveredIdx].lnC !== null && (
                    <div className="text-slate-600">ln(C_c) = {points[hoveredIdx].lnC.toFixed(3)}</div>
                  )}
                </div>
              )}
            </div>

            {/* Live Regression Readout for A-Level */}
            {logFit && (
              <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                  <span>
                    <span className="text-slate-500">Fitted gradient (−λ):</span>{' '}
                    <strong className="text-slate-900">{logFit.slope.toFixed(5)} s⁻¹</strong>
                  </span>
                  <span>
                    <span className="text-slate-500">Experimental t₁/₂ = ln(2)/λ:</span>{' '}
                    <strong className="text-blue-700">{logFit.estHalfLife.toFixed(1)} s</strong>
                  </span>
                </div>
                {revealTruth && (
                  <span className="font-mono tabular-nums text-slate-500">
                    True t₁/₂: {activeIsotope.halfLifeSeconds.toFixed(1)} s · λ: {trueLambda.toFixed(5)} s⁻¹
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Student Half-Life Check Panel */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-100">
              Calculate &amp; Verify Half-Life (t₁/₂)
            </h2>
            <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">
              Use your decay curve (time for C_c to drop from C₀ to C₀/2, or t₁/₂ = ln 2 / λ from the log gradient) and enter your calculated half-life below:
            </p>
            <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1 max-w-xs">
                <input
                  type="number"
                  step="0.5"
                  placeholder="Enter measured t₁/₂"
                  value={studentInput}
                  onChange={(e) => {
                    setStudentInput(e.target.value);
                    setCheckResult('idle');
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 pr-14 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400">
                  seconds
                </span>
              </div>
              <button
                type="button"
                onClick={handleCheckStudentHalfLife}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Check Calculation
              </button>
            </div>

            {checkResult !== 'idle' && (
              <div
                className={`mt-3 flex items-start gap-2 rounded-lg border p-3 text-xs ${
                  checkResult === 'correct'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                {checkResult === 'correct' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                )}
                <span>
                  {checkResult === 'correct'
                    ? `Spot on! True half-life is ${activeIsotope.halfLifeSeconds.toFixed(1)} s, giving decay constant λ = ln(2) / ${activeIsotope.halfLifeSeconds.toFixed(1)} = ${trueLambda.toFixed(5)} s⁻¹.`
                    : checkResult === 'close'
                    ? 'Very close (within 20%)! Try letting the decay run for 2–3 half-lives or switching to the ln(C_c) vs t graph for a sharper gradient.'
                    : 'Off target. Read the starting count rate C₀ at t = 0, halve it, and read the matching time on the horizontal axis.'}
                </span>
              </div>
            )}
          </div>

          {/* Recorded Time-Series Table */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-sm font-semibold text-slate-900">
                Decay Data Table ({points.length} readings)
              </h2>
              <span className="text-xs font-mono text-slate-500">
                {subtractBackground ? `Bg subtracted (${BACKGROUND_CPS.toFixed(2)} cps)` : 'Raw count rate'}
              </span>
            </div>

            {points.length === 0 ? (
              <div className="py-7 text-center text-sm text-slate-500">
                Press <span className="font-medium text-slate-700">Start Decay</span> to collect timed count-rate measurements automatically or log points manually.
              </div>
            ) : (
              <div className="mt-3 max-h-60 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-medium">Time t (s)</th>
                      <th className="py-2 pr-3 font-medium text-right">Measured C (cps)</th>
                      <th className="py-2 pr-3 font-medium text-right">Corrected C_c (cps)</th>
                      <th className="py-2 font-medium text-right">ln(C_c)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {points.map((p, i) => (
                      <tr key={i} className="text-slate-700">
                        <td className="py-2 pr-3 font-semibold text-slate-900">{p.timeSec.toFixed(1)}</td>
                        <td className="py-2 pr-3 text-right">{p.measuredCps.toFixed(2)}</td>
                        <td className="py-2 pr-3 text-right font-semibold text-blue-700">{p.correctedCps.toFixed(2)}</td>
                        <td className="py-2 text-right">{p.lnC !== null ? p.lnC.toFixed(3) : '—'}</td>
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
