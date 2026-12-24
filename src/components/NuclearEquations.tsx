import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Lightbulb,
  ArrowRight,
  RotateCcw,
  Search,
  BookOpen,
  ClipboardCheck,
} from 'lucide-react';
import {
  ELEMENTS_BY_Z,
  EQUATION_QUESTIONS,
  EquationQuestion,
  EquationTerm,
  SyllabusLevel,
  WORKED_EXAMPLES,
} from '../data/physicsData';
import { Nuclide } from './Nuclide';

export const NuclearEquations: React.FC = () => {
  const [subTab, setSubTab] = useState<'quiz' | 'examples'>('quiz');
  const [levelFilter, setLevelFilter] = useState<'All' | SyllabusLevel>('All');

  // Quiz state
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<'unanswered' | 'correct' | 'incorrect'>('unanswered');
  const [showHint, setShowHint] = useState<boolean>(false);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);

  // Built-in Periodic Table Z lookup helper
  const [zSearch, setZSearch] = useState<string>('');

  const filteredQuestions = useMemo(() => {
    if (levelFilter === 'All') return EQUATION_QUESTIONS;
    return EQUATION_QUESTIONS.filter((q) => q.level === levelFilter);
  }, [levelFilter]);

  const filteredExamples = useMemo(() => {
    if (levelFilter === 'All') return WORKED_EXAMPLES;
    return WORKED_EXAMPLES.filter((ex) => ex.level === levelFilter);
  }, [levelFilter]);

  const activeQuestion: EquationQuestion = filteredQuestions[currentIdx] ?? filteredQuestions[0];

  const handleFilterChange = (lvl: 'All' | SyllabusLevel) => {
    setLevelFilter(lvl);
    setCurrentIdx(0);
    setAnswers({});
    setStatus('unanswered');
    setShowHint(false);
  };

  const selectQuestion = (idx: number) => {
    setCurrentIdx(idx);
    setAnswers({});
    setStatus('unanswered');
    setShowHint(false);
  };

  const getBlankKey = (side: string, termIndex: number, field: string) =>
    `${side}-${termIndex}-${field}`;

  const handleInputChange = (key: string, val: string) => {
    setAnswers((prev) => ({ ...prev, [key]: val }));
    if (status !== 'unanswered') setStatus('unanswered');
  };

  const checkAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    const allMatch = activeQuestion.blanks.every((b) => {
      const key = getBlankKey(b.side, b.termIndex, b.field);
      const userVal = (answers[key] ?? '').trim().toLowerCase().replace(/^\+/, '');
      const expected = b.answer.trim().toLowerCase().replace(/^\+/, '');
      return userVal === expected;
    });

    if (allMatch) {
      setStatus('correct');
      setSolvedIds((prev) => (prev.includes(activeQuestion.id) ? prev : [...prev, activeQuestion.id]));
    } else {
      setStatus('incorrect');
    }
  };

  const revealSolution = () => {
    const filled: Record<string, string> = {};
    for (const b of activeQuestion.blanks) {
      filled[getBlankKey(b.side, b.termIndex, b.field)] = b.answer;
    }
    setAnswers(filled);
    setStatus('correct');
  };

  const renderInteractiveTerm = (
    term: EquationTerm,
    side: 'reactants' | 'products',
    termIndex: number
  ) => {
    const massBlank = activeQuestion.blanks.find(
      (b) => b.side === side && b.termIndex === termIndex && b.field === 'mass'
    );
    const atomicBlank = activeQuestion.blanks.find(
      (b) => b.side === side && b.termIndex === termIndex && b.field === 'atomic'
    );
    const symbolBlank = activeQuestion.blanks.find(
      (b) => b.side === side && b.termIndex === termIndex && b.field === 'symbol'
    );

    if (!massBlank && !atomicBlank && !symbolBlank) {
      return (
        <Nuclide
          mass={term.mass}
          atomic={term.atomic}
          symbol={term.symbol}
          coeff={term.coeff}
          size="lg"
        />
      );
    }

    const inputBase =
      'rounded border font-mono text-center font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600/30 transition-colors';
    const stateColor =
      status === 'correct'
        ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
        : status === 'incorrect'
        ? 'border-rose-400 bg-rose-50 text-rose-900'
        : 'border-blue-400 bg-blue-50/60 text-slate-900';

    return (
      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
        {term.coeff && term.coeff > 1 && (
          <span className="text-2xl font-semibold text-slate-500 mr-0.5">{term.coeff}</span>
        )}
        <span className="inline-flex flex-col items-end gap-1">
          {massBlank ? (
            <input
              type="text"
              inputMode="numeric"
              aria-label={massBlank.label}
              placeholder={massBlank.placeholder}
              value={answers[getBlankKey(side, termIndex, 'mass')] ?? ''}
              onChange={(e) => handleInputChange(getBlankKey(side, termIndex, 'mass'), e.target.value)}
              className={`${inputBase} ${stateColor} w-12 py-0.5 text-xs`}
            />
          ) : (
            <span className="text-xs font-medium text-slate-600 pr-1">{term.mass}</span>
          )}
          {atomicBlank ? (
            <input
              type="text"
              inputMode="numeric"
              aria-label={atomicBlank.label}
              placeholder={atomicBlank.placeholder}
              value={answers[getBlankKey(side, termIndex, 'atomic')] ?? ''}
              onChange={(e) =>
                handleInputChange(getBlankKey(side, termIndex, 'atomic'), e.target.value)
              }
              className={`${inputBase} ${stateColor} w-12 py-0.5 text-xs`}
            />
          ) : (
            <span className="text-xs font-medium text-slate-600 pr-1">{term.atomic}</span>
          )}
        </span>
        {symbolBlank ? (
          <input
            type="text"
            aria-label={symbolBlank.label}
            placeholder={symbolBlank.placeholder}
            value={answers[getBlankKey(side, termIndex, 'symbol')] ?? ''}
            onChange={(e) =>
              handleInputChange(getBlankKey(side, termIndex, 'symbol'), e.target.value)
            }
            className={`${inputBase} ${stateColor} w-14 py-1.5 text-lg`}
          />
        ) : (
          <span className="text-2xl font-semibold text-slate-900">{term.symbol}</span>
        )}
      </span>
    );
  };

  const matchedElements = useMemo(() => {
    const q = zSearch.trim().toLowerCase();
    const entries = Object.entries(ELEMENTS_BY_Z).map(([z, el]) => ({
      z: Number(z),
      ...el,
    }));
    if (!q) return entries;
    return entries.filter(
      (e) =>
        String(e.z).includes(q) ||
        e.symbol.toLowerCase().includes(q) ||
        e.name.toLowerCase().includes(q)
    );
  }, [zSearch]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Conservation of Nucleon Number (A), Proton Number (Z) &amp; Lepton Number (L)
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Nuclear Equations &amp; Practice Quiz
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Review worked GCSE and A-Level decay equations (α, β⁻, β⁺, electron capture, γ, fission, and fusion), then test yourself by balancing missing nuclides.
          </p>
        </div>

        {/* Workspace Controls */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setSubTab('quiz')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'quiz' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              Practice Quiz ({solvedIds.length}/{EQUATION_QUESTIONS.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('examples')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                subTab === 'examples' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Worked Examples
            </button>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['All', 'GCSE', 'A-Level'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => handleFilterChange(lvl)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  levelFilter === lvl ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {subTab === 'examples' ? (
        /* WORKED EXAMPLES GRID */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {filteredExamples.map((ex) => (
            <article key={ex.id} className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>{ex.level} · {ex.decayKind}</span>
                </div>
                <h2 className="mt-1 text-base font-semibold text-slate-900">{ex.title}</h2>

                {/* Equation Box */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-4">
                  {ex.reactants.map((r, i) => (
                    <React.Fragment key={i}>
                      {i > 0 && <span className="font-mono text-lg text-slate-400">+</span>}
                      <Nuclide mass={r.mass} atomic={r.atomic} symbol={r.symbol} coeff={r.coeff} size="lg" />
                    </React.Fragment>
                  ))}
                  <span className="font-mono text-xl text-slate-400 mx-1">→</span>
                  {ex.products.map((p, i) => (
                    <React.Fragment key={i}>
                      {i > 0 && <span className="font-mono text-lg text-slate-400">+</span>}
                      <Nuclide
                        mass={p.mass}
                        atomic={p.atomic}
                        symbol={p.symbol}
                        coeff={p.coeff}
                        size="lg"
                        highlight={Boolean(p.isParticle)}
                      />
                    </React.Fragment>
                  ))}
                </div>

                <p className="mt-3.5 text-sm text-slate-600 leading-relaxed">{ex.summary}</p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 font-mono text-xs text-slate-500">
                {ex.conservationCheck}
              </div>
            </article>
          ))}
        </div>
      ) : (
        /* INTERACTIVE PRACTICE QUIZ */
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
          {/* Left: Interactive Question Workspace (8 cols) */}
          <div className="xl:col-span-8 space-y-5">
            {/* Question Selector Strip */}
            <div className="flex flex-wrap items-center gap-1.5">
              {filteredQuestions.map((q, idx) => {
                const isDone = solvedIds.includes(q.id);
                const isActive = idx === currentIdx;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => selectQuestion(idx)}
                    className={`h-9 min-w-[36px] rounded-lg border px-2.5 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                      isActive
                        ? 'border-blue-600 bg-blue-700 text-white'
                        : isDone
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Q{idx + 1}
                  </button>
                );
              })}
            </div>

            {/* Active Question Card */}
            <form
              onSubmit={checkAnswer}
              className="rounded-xl border border-slate-200 bg-white p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
                <div className="text-xs font-medium text-slate-500">
                  Question {currentIdx + 1} of {filteredQuestions.length} · {activeQuestion.level} · {activeQuestion.decayKind}
                </div>
                {solvedIds.includes(activeQuestion.id) && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Completed
                  </span>
                )}
              </div>

              <h2 className="mt-4 text-base font-semibold text-slate-900 leading-snug">
                {activeQuestion.prompt}
              </h2>

              {/* Interactive Equation Row */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50 px-5 py-7">
                {activeQuestion.reactants.map((r, i) => (
                  <React.Fragment key={`r-${i}`}>
                    {i > 0 && <span className="font-mono text-xl text-slate-400">+</span>}
                    {renderInteractiveTerm(r, 'reactants', i)}
                  </React.Fragment>
                ))}
                <span className="font-mono text-2xl text-slate-400 mx-1">→</span>
                {activeQuestion.products.map((p, i) => (
                  <React.Fragment key={`p-${i}`}>
                    {i > 0 && <span className="font-mono text-xl text-slate-400">+</span>}
                    {renderInteractiveTerm(p, 'products', i)}
                  </React.Fragment>
                ))}
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 transition-colors cursor-pointer"
                  >
                    Check Answer
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowHint((h) => !h)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                    {showHint ? 'Hide Hint' : 'Hint'}
                  </button>
                  <button
                    type="button"
                    onClick={revealSolution}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Show Solution
                  </button>
                </div>

                {currentIdx < filteredQuestions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => selectQuestion(currentIdx + 1)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Next Question
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => selectQuestion(0)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Start Over
                  </button>
                )}
              </div>

              {/* Hint Callout */}
              {showHint && (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950">
                  <span className="font-semibold">Hint: </span>
                  {activeQuestion.hint}
                </div>
              )}

              {/* Feedback Callout */}
              {status !== 'unanswered' && (
                <div
                  className={`mt-4 flex items-start gap-2.5 rounded-lg border p-4 text-sm ${
                    status === 'correct'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                      : 'border-rose-200 bg-rose-50 text-rose-950'
                  }`}
                >
                  {status === 'correct' ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-semibold">
                      {status === 'correct' ? 'Correct — equation balanced.' : 'Not balanced yet — check nucleon and proton totals.'}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed opacity-90">
                      {status === 'correct' ? activeQuestion.explanation : activeQuestion.hint}
                    </p>
                  </div>
                </div>
              )}
            </form>
          </div>

          {/* Right: Periodic Table Z-Lookup Helper (4 cols) */}
          <div className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">Periodic Table Z-Lookup</h2>
            <p className="mt-1 text-xs text-slate-500">
              Search by atomic number (Z), symbol, or element name when identifying daughter nuclei.
            </p>
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="e.g. 93, Np, Thorium..."
                value={zSearch}
                onChange={(e) => setZSearch(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="mt-3 max-h-[340px] overflow-y-auto divide-y divide-slate-100 border-t border-slate-100">
              {matchedElements.map((el) => (
                <div key={el.z} className="flex items-center justify-between py-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 font-mono font-semibold tabular-nums text-blue-700">
                      {el.z}
                    </span>
                    <span className="w-8 font-mono font-semibold text-slate-900">{el.symbol}</span>
                    <span className="text-slate-600">{el.name}</span>
                  </div>
                </div>
              ))}
              {matchedElements.length === 0 && (
                <div className="py-6 text-center text-xs text-slate-400">No matching element</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
