import React, { useState } from 'react';
import { PenetrationLab } from './components/PenetrationLab';
import { DistanceExperiment } from './components/DistanceExperiment';
import { HalfLifeExperiment } from './components/HalfLifeExperiment';
import { NuclearEquations } from './components/NuclearEquations';
import { SyllabusDrawer } from './components/SyllabusDrawer';

type LabView = 'penetration' | 'distance' | 'halflife' | 'equations';

const NAV_ITEMS: { id: LabView; label: string }[] = [
  { id: 'penetration', label: 'Penetration Lab' },
  { id: 'distance', label: 'Counts vs Distance' },
  { id: 'halflife', label: 'Half-Life' },
  { id: 'equations', label: 'Nuclear Equations' },
];

export default function App() {
  const [activeView, setActiveView] = useState<LabView>('penetration');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [syllabusOpen, setSyllabusOpen] = useState<boolean>(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveView('penetration')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Radiation
          </button>

          {/* Zone 2: 4 concise single-line navigation links */}
          <nav
            aria-label="Primary lab modules"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-blue-700 font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-blue-700" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setSyllabusOpen(true)}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Syllabus Reference
            </button>
          </div>
        </div>

        {/* Compact mobile navigation row below 768px */}
        <nav
          aria-label="Mobile lab modules"
          className="flex md:hidden items-center gap-1 overflow-x-auto border-t border-slate-100 bg-white px-4 py-2"
        >
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeView === item.id
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Main Laboratory Workspace */}
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {activeView === 'penetration' && (
          <PenetrationLab
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled((s) => !s)}
          />
        )}
        {activeView === 'distance' && <DistanceExperiment soundEnabled={soundEnabled} />}
        {activeView === 'halflife' && <HalfLifeExperiment soundEnabled={soundEnabled} />}
        {activeView === 'equations' && <NuclearEquations />}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-4 py-4 text-xs text-slate-500 sm:px-6 lg:px-8">
          <span>Radiation · GCSE &amp; A-Level Nuclear Physics Simulator</span>
          <button
            type="button"
            onClick={() => setSyllabusOpen(true)}
            className="font-medium text-slate-700 hover:text-blue-700 transition-colors cursor-pointer"
          >
            Open Formula &amp; Radiation Reference
          </button>
        </div>
      </footer>

      {/* Syllabus Reference Slide-Over */}
      <SyllabusDrawer open={syllabusOpen} onClose={() => setSyllabusOpen(false)} />
    </div>
  );
}
