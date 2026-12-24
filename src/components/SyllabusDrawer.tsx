import React from 'react';
import { X } from 'lucide-react';
import { RADIATION_SUMMARY_TABLE } from '../data/physicsData';

interface SyllabusDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const SyllabusDrawer: React.FC<SyllabusDrawerProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40"
      role="dialog"
      aria-modal="true"
      aria-label="GCSE and A-Level Nuclear Physics Syllabus Reference"
      onClick={onClose}
    >
      <div
        className="relative h-full w-full max-w-2xl overflow-y-auto bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div>
            <p className="text-xs font-medium text-slate-500">GCSE &amp; A-Level Physics Specification</p>
            <h2 className="mt-0.5 text-xl font-bold text-slate-900">Nuclear Physics Reference Sheet</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reference sheet"
            className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Section 1: Radiation Properties Summary Table */}
        <section className="mt-6">
          <h3 className="text-sm font-semibold text-slate-900">1. Properties of Ionising Radiation</h3>
          <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-2.5 font-semibold">Type</th>
                  <th className="p-2.5 font-semibold">Nature &amp; Charge</th>
                  <th className="p-2.5 font-semibold">Range in Air</th>
                  <th className="p-2.5 font-semibold">Stopped By</th>
                  <th className="p-2.5 font-semibold">Ionisation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {RADIATION_SUMMARY_TABLE.map((row) => (
                  <tr key={row.type}>
                    <td className="p-2.5 font-semibold text-slate-900 whitespace-nowrap">{row.type}</td>
                    <td className="p-2.5">
                      {row.nature} <span className="font-mono text-slate-500">({row.charge})</span>
                    </td>
                    <td className="p-2.5 whitespace-nowrap">{row.rangeAir}</td>
                    <td className="p-2.5">{row.stoppedBy}</td>
                    <td className="p-2.5">{row.ionisation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 2: Key Equations */}
        <section className="mt-7">
          <h3 className="text-sm font-semibold text-slate-900">2. Key Quantitative Equations</h3>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              {
                name: 'Activity & Decay Constant',
                eq: 'A = −ΔN/Δt = λN',
                note: 'Activity A in becquerels (Bq = s⁻¹), λ in s⁻¹.',
              },
              {
                name: 'Exponential Decay Law',
                eq: 'N = N₀ e^(−λt)   |   C = C₀ e^(−λt)',
                note: 'Applies equally to undecayed nuclei N, activity A, and corrected count rate C.',
              },
              {
                name: 'Half-Life Relation',
                eq: 't₁/₂ = ln(2) / λ  ≈  0.693 / λ',
                note: 'Constant for a given isotope; unaffected by temperature or chemical state.',
              },
              {
                name: 'Inverse-Square Law (Gamma)',
                eq: 'I = k / x²   ⇒   1/√C_c ∝ (d + x₀)',
                note: 'Verify in Counts vs Distance by plotting 1/√C_c against d.',
              },
              {
                name: 'Gamma Absorption (A-Level)',
                eq: 'I = I₀ e^(−μx)',
                note: 'μ is the linear attenuation coefficient; half-value thickness x₁/₂ = ln(2)/μ.',
              },
              {
                name: 'Nuclear Radius (A-Level)',
                eq: 'R = R₀ A^(1/3)',
                note: 'R₀ ≈ 1.2 × 10⁻¹⁵ m, proving all nuclei have constant density (~2 × 10¹⁷ kg/m³).',
              },
            ].map((item) => (
              <div key={item.name} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="text-xs font-semibold text-slate-900">{item.name}</div>
                <div className="mt-1.5 font-mono text-sm font-semibold text-blue-700">{item.eq}</div>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">{item.note}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: N-Z Nuclear Stability Chart SVG (A-Level) */}
        <section className="mt-7">
          <h3 className="text-sm font-semibold text-slate-900">
            3. Nuclear Stability Curve (Neutron Number N vs Proton Number Z)
          </h3>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            Light stable nuclei sit on N = Z. Heavier nuclei require excess neutrons (N &gt; Z) to provide sufficient strong nuclear force to overcome electrostatic proton-proton repulsion.
          </p>
          <div className="mt-3 rounded-lg border border-slate-200 bg-white p-4">
            <svg viewBox="0 0 460 220" className="w-full h-auto">
              {/* Axes */}
              <line x1="48" y1="18" x2="48" y2="188" stroke="#475569" strokeWidth="1.5" />
              <line x1="48" y1="188" x2="430" y2="188" stroke="#475569" strokeWidth="1.5" />

              {/* N = Z line */}
              <line x1="48" y1="188" x2="290" y2="28" stroke="#94A3B8" strokeWidth="1.2" strokeDasharray="5 4" />
              <text x="296" y="34" className="fill-slate-500 font-mono text-[10px]">
                N = Z
              </text>

              {/* Stability Belt curve */}
              <path
                d="M 48 188 Q 130 132 195 78 T 268 24"
                fill="none"
                stroke="#1D4ED8"
                strokeWidth="9"
                strokeLinecap="round"
                opacity="0.24"
              />
              <path
                d="M 48 188 Q 130 132 195 78 T 268 24"
                fill="none"
                stroke="#1D4ED8"
                strokeWidth="2.2"
              />

              {/* Annotations */}
              <text x="90" y="76" className="fill-sky-700 text-[11px] font-semibold">
                β⁻ emitters (neutron-rich)
              </text>
              <text x="90" y="90" className="fill-slate-500 text-[10px]">
                n → p + β⁻ + ν̄ₑ
              </text>

              <text x="260" y="138" className="fill-emerald-700 text-[11px] font-semibold">
                β⁺ / Electron Capture (proton-rich)
              </text>
              <text x="260" y="152" className="fill-slate-500 text-[10px]">
                p → n + β⁺ + νₑ
              </text>

              <text x="282" y="54" className="fill-amber-700 text-[11px] font-semibold">
                α emitters (Z &gt; 82)
              </text>

              {/* Axis labels */}
              <text x="239" y="210" textAnchor="middle" className="fill-slate-700 text-[11px] font-medium">
                Proton Number (Z)
              </text>
              <text
                x="16"
                y="105"
                textAnchor="middle"
                transform="rotate(-90 16 105)"
                className="fill-slate-700 text-[11px] font-medium"
              >
                Neutron Number (N)
              </text>
            </svg>
          </div>
        </section>
      </div>
    </div>
  );
};
