export type RadiationType = 'alpha' | 'betaMinus' | 'betaPlus' | 'gamma' | 'neutron';

export type SourceId = 'am241' | 'sr90' | 'na22' | 'co60' | 'cf252' | 'mystery';

export type BarrierId = 'none' | 'paper' | 'card' | 'aluminium' | 'lead' | 'water';

export type FieldMode = 'none' | 'electric' | 'magneticInto' | 'magneticOut';

export type SyllabusLevel = 'GCSE' | 'A-Level';

export interface RadiationSource {
  id: SourceId;
  name: string;
  isotope: string;
  massNumber: number;
  atomicNumber: number;
  symbol: string;
  emissions: RadiationType[];
  syllabus: SyllabusLevel;
  baseActivityCps: number; // Unattenuated count rate at 2 cm reference
  color: string;
  labelSymbol: string;
  shortDesc: string;
  rangeInAirText: string;
  ionisationLevel: 'Very High' | 'Moderate' | 'Low' | 'Indirect' | 'Investigate';
  chargeText: string;
  massText: string;
  speedText: string;
}

export interface BarrierMaterial {
  id: BarrierId;
  name: string;
  shortName: string;
  defaultThicknessMm: number;
  minThicknessMm: number;
  maxThicknessMm: number;
  stepMm: number;
  swatchColor: string;
  benchFill: string;
  benchStroke: string;
  densityText: string;
  description: string;
}

export interface HalfLifeIsotope {
  id: string;
  name: string;
  symbol: string;
  massNumber: number;
  atomicNumber: number;
  daughterSymbol: string;
  daughterMass: number;
  daughterAtomic: number;
  decayType: string;
  halfLifeSeconds: number;
  initialCountRateCps: number;
  syllabusNote: string;
  isMystery?: boolean;
}

export interface EquationTerm {
  mass: number | string;
  atomic: number | string;
  symbol: string;
  coeff?: number;
  isParticle?: boolean;
  subscriptNote?: string;
}

export interface WorkedExample {
  id: string;
  title: string;
  level: SyllabusLevel;
  decayKind: string;
  reactants: EquationTerm[];
  products: EquationTerm[];
  summary: string;
  conservationCheck: string;
}

export interface EquationQuestion {
  id: string;
  level: SyllabusLevel;
  prompt: string;
  decayKind: string;
  reactants: EquationTerm[];
  products: EquationTerm[];
  blanks: {
    side: 'products' | 'reactants';
    termIndex: number;
    field: 'mass' | 'atomic' | 'symbol';
    answer: string;
    placeholder: string;
    label: string;
  }[];
  explanation: string;
  hint: string;
}

export const BACKGROUND_CPS = 0.42; // Realistic ~25 counts per minute

export const RADIATION_SOURCES: RadiationSource[] = [
  {
    id: 'am241',
    name: 'Americium-241',
    isotope: 'Am-241',
    massNumber: 241,
    atomicNumber: 95,
    symbol: 'Am',
    emissions: ['alpha'],
    syllabus: 'GCSE',
    baseActivityCps: 145,
    color: '#F59E0B',
    labelSymbol: 'α',
    shortDesc: 'Helium-4 nucleus (2 protons, 2 neutrons). Strongly ionising, short range in air.',
    rangeInAirText: '3 – 6 cm in air',
    ionisationLevel: 'Very High',
    chargeText: '+2e',
    massText: '4 u (heavy)',
    speedText: '~0.05c – 0.1c',
  },
  {
    id: 'sr90',
    name: 'Strontium-90',
    isotope: 'Sr-90',
    massNumber: 90,
    atomicNumber: 38,
    symbol: 'Sr',
    emissions: ['betaMinus'],
    syllabus: 'GCSE',
    baseActivityCps: 130,
    color: '#0EA5E9',
    labelSymbol: 'β⁻',
    shortDesc: 'Fast-moving electron emitted from the nucleus when a neutron converts to a proton.',
    rangeInAirText: '~1 – 3 m in air',
    ionisationLevel: 'Moderate',
    chargeText: '-1e',
    massText: '1/1836 u (very light)',
    speedText: 'up to ~0.9c',
  },
  {
    id: 'co60',
    name: 'Cobalt-60',
    isotope: 'Co-60',
    massNumber: 60,
    atomicNumber: 27,
    symbol: 'Co',
    emissions: ['gamma'],
    syllabus: 'GCSE',
    baseActivityCps: 115,
    color: '#8B5CF6',
    labelSymbol: 'γ',
    shortDesc: 'High-frequency electromagnetic wave emitted when an excited nucleus loses energy.',
    rangeInAirText: 'Infinite (obeys 1/x²)',
    ionisationLevel: 'Low',
    chargeText: '0 (neutral)',
    massText: '0 (photon)',
    speedText: 'c (3.0 × 10⁸ m/s)',
  },
  {
    id: 'na22',
    name: 'Sodium-22',
    isotope: 'Na-22',
    massNumber: 22,
    atomicNumber: 11,
    symbol: 'Na',
    emissions: ['betaPlus'],
    syllabus: 'A-Level',
    baseActivityCps: 120,
    color: '#10B981',
    labelSymbol: 'β⁺',
    shortDesc: 'Positron (antimatter electron) emitted when a proton decays into a neutron.',
    rangeInAirText: '~0.5 – 1.5 m (annihilates)',
    ionisationLevel: 'Moderate',
    chargeText: '+1e',
    massText: '1/1836 u (positron)',
    speedText: 'up to ~0.85c',
  },
  {
    id: 'cf252',
    name: 'Californium-252',
    isotope: 'Cf-252',
    massNumber: 252,
    atomicNumber: 98,
    symbol: 'Cf',
    emissions: ['neutron'],
    syllabus: 'A-Level',
    baseActivityCps: 105,
    color: '#F43F5E',
    labelSymbol: 'n',
    shortDesc: 'Uncharged nucleon. Stopped best by hydrogen-rich materials such as water or wax.',
    rangeInAirText: 'Tens of metres in air',
    ionisationLevel: 'Indirect',
    chargeText: '0 (neutral)',
    massText: '1 u',
    speedText: '~0.05c (fast neutron)',
  },
  {
    id: 'mystery',
    name: 'Unknown Source X',
    isotope: 'Sample X',
    massNumber: 0,
    atomicNumber: 0,
    symbol: '?',
    emissions: ['alpha', 'gamma'], // Can be randomized in component
    syllabus: 'GCSE',
    baseActivityCps: 140,
    color: '#334155',
    labelSymbol: '?',
    shortDesc: 'Mystery laboratory source. Use paper, aluminium, lead, and distance to identify emissions.',
    rangeInAirText: 'Determine experimentally',
    ionisationLevel: 'Investigate',
    chargeText: 'Test with field',
    massText: 'Unknown',
    speedText: 'Unknown',
  },
];

export const BARRIER_MATERIALS: BarrierMaterial[] = [
  {
    id: 'paper',
    name: 'Paper Sheet',
    shortName: 'Paper',
    defaultThicknessMm: 0.1,
    minThicknessMm: 0.05,
    maxThicknessMm: 0.5,
    stepMm: 0.05,
    swatchColor: '#F8FAFC',
    benchFill: '#F1F5F9',
    benchStroke: '#CBD5E1',
    densityText: '0.8 g/cm³',
    description: 'Thin cellulose sheet. Completely absorbs alpha particles; beta and gamma pass freely.',
  },
  {
    id: 'card',
    name: 'Thick Card',
    shortName: 'Card',
    defaultThicknessMm: 1.5,
    minThicknessMm: 0.5,
    maxThicknessMm: 5.0,
    stepMm: 0.5,
    swatchColor: '#D6B88D',
    benchFill: '#C7A270',
    benchStroke: '#9A7747',
    densityText: '1.1 g/cm³',
    description: 'Stops all alpha particles and slightly attenuates low-energy beta particles.',
  },
  {
    id: 'aluminium',
    name: 'Aluminium Plate',
    shortName: 'Aluminium',
    defaultThicknessMm: 5.0,
    minThicknessMm: 0.5,
    maxThicknessMm: 15.0,
    stepMm: 0.5,
    swatchColor: '#94A3B8',
    benchFill: '#94A3B8',
    benchStroke: '#E2E8F0',
    densityText: '2.7 g/cm³',
    description: '3–5 mm of aluminium stops beta particles; gamma rays pass through almost unattenuated.',
  },
  {
    id: 'lead',
    name: 'Lead Block',
    shortName: 'Lead',
    defaultThicknessMm: 15.0,
    minThicknessMm: 2.0,
    maxThicknessMm: 60.0,
    stepMm: 2.0,
    swatchColor: '#475569',
    benchFill: '#475569',
    benchStroke: '#94A3B8',
    densityText: '11.3 g/cm³',
    description: 'High-density absorber. Reduces gamma intensity exponentially (half-value thickness ~12 mm).',
  },
  {
    id: 'water',
    name: 'Water / Paraffin Tank',
    shortName: 'Water / Wax',
    defaultThicknessMm: 80.0,
    minThicknessMm: 10.0,
    maxThicknessMm: 200.0,
    stepMm: 10.0,
    swatchColor: '#38BDF8',
    benchFill: '#0284C7',
    benchStroke: '#7DD3FC',
    densityText: '1.0 g/cm³ (H-rich)',
    description: 'Hydrogen nuclei slow and absorb fast neutrons effectively via elastic collisions.',
  },
];

/**
 * Computes physical transmission fraction (0 to 1) for a single radiation type
 * given distance in cm and an array of active barriers with thicknesses in mm.
 */
export function computeTransmission(
  rad: RadiationType,
  distanceCm: number,
  barriers: { id: BarrierId; thicknessMm: number }[],
  fieldMode: FieldMode = 'none'
): {
  airFraction: number;
  barrierFraction: number;
  fieldFraction: number;
  totalFraction: number;
  stoppedBy: string | null;
} {
  // 1. Air distance attenuation + inverse square geometry
  // Detector aperture geometric factor with effective zero offset x0 = 2.0 cm
  const x0 = 2.0;
  const geomRef = (2.0 + x0) * (2.0 + x0);
  const geomFactor = Math.min(1, geomRef / ((distanceCm + x0) * (distanceCm + x0)));

  let airFraction = 1;
  let stoppedBy: string | null = null;

  if (rad === 'alpha') {
    // Sharp Bragg-like cutoff around 5.0 cm in air
    if (distanceCm <= 3.5) {
      airFraction = 1 - 0.04 * distanceCm;
    } else if (distanceCm < 6.2) {
      // Smooth sigmoidal straggling falloff around 5 cm
      const t = (distanceCm - 3.5) / 2.7;
      airFraction = Math.max(0, (1 - 0.14) * Math.pow(1 - t, 2.2));
    } else {
      airFraction = 0;
      stoppedBy = 'Air (> 6 cm range)';
    }
    airFraction *= Math.min(1, 0.55 + 0.45 * geomFactor);
  } else if (rad === 'betaMinus') {
    // Range ~150-200 cm in air + geometric spreading
    const airAbsorption = Math.exp(-distanceCm / 125);
    airFraction = airAbsorption * Math.pow(geomFactor, 0.85);
  } else if (rad === 'betaPlus') {
    const airAbsorption = Math.exp(-distanceCm / 95);
    airFraction = airAbsorption * Math.pow(geomFactor, 0.85);
  } else if (rad === 'gamma') {
    // Negligible air absorption over 1 m; classic inverse-square law I = k / (d + x0)^2
    airFraction = geomFactor;
  } else if (rad === 'neutron') {
    airFraction = Math.exp(-distanceCm / 350) * Math.pow(geomFactor, 0.9);
  }

  // 2. Material barrier attenuation
  let barrierFraction = 1;
  for (const b of barriers) {
    if (b.id === 'none' || b.thicknessMm <= 0) continue;
    let f = 1;
    if (rad === 'alpha') {
      // Stopped completely by paper, card, aluminium, lead, or water
      f = b.thicknessMm >= 0.04 ? 0 : Math.exp(-b.thicknessMm * 120);
      if (f === 0 && !stoppedBy) stoppedBy = BARRIER_MATERIALS.find((m) => m.id === b.id)?.shortName ?? b.id;
    } else if (rad === 'betaMinus' || rad === 'betaPlus') {
      if (b.id === 'paper') {
        f = Math.exp(-b.thicknessMm * 0.25);
      } else if (b.id === 'card') {
        f = Math.exp(-b.thicknessMm * 0.32);
      } else if (b.id === 'aluminium') {
        // ~4-5 mm Al absorbs ~99%+ of Sr-90 beta
        f = b.thicknessMm >= 5.5 ? 0 : Math.exp(-b.thicknessMm * 0.92) * Math.max(0, 1 - b.thicknessMm / 6.0);
        if (f < 0.01 && !stoppedBy) stoppedBy = `${b.thicknessMm.toFixed(1)} mm Aluminium`;
      } else if (b.id === 'lead') {
        f = b.thicknessMm >= 1.5 ? 0 : Math.exp(-b.thicknessMm * 4.0);
        if (f === 0 && !stoppedBy) stoppedBy = 'Lead';
      } else if (b.id === 'water') {
        f = b.thicknessMm >= 12 ? 0 : Math.exp(-b.thicknessMm * 0.38);
        if (f < 0.01 && !stoppedBy) stoppedBy = 'Water / Wax';
      }
    } else if (rad === 'gamma') {
      // Exponential attenuation I = I0 * exp(-mu * x)
      // Lead half-value layer (HVL) for Co-60 ~12 mm -> mu = ln(2)/12 = 0.0578 mm^-1
      if (b.id === 'paper') f = Math.exp(-b.thicknessMm * 0.0005);
      else if (b.id === 'card') f = Math.exp(-b.thicknessMm * 0.0008);
      else if (b.id === 'aluminium') f = Math.exp(-b.thicknessMm * 0.014);
      else if (b.id === 'lead') f = Math.exp(-b.thicknessMm * 0.058);
      else if (b.id === 'water') f = Math.exp(-b.thicknessMm * 0.0062);
    } else if (rad === 'neutron') {
      if (b.id === 'paper' || b.id === 'card') f = Math.exp(-b.thicknessMm * 0.002);
      else if (b.id === 'aluminium') f = Math.exp(-b.thicknessMm * 0.005);
      else if (b.id === 'lead') f = Math.exp(-b.thicknessMm * 0.008);
      else if (b.id === 'water') {
        // Hydrogen-rich moderator strongly attenuates neutrons
        f = Math.exp(-b.thicknessMm * 0.032);
        if (f < 0.04 && !stoppedBy) stoppedBy = `${b.thicknessMm.toFixed(0)} mm Water / Wax`;
      }
    }
    barrierFraction *= f;
  }

  // 3. Field deflection effect on hitting the straight-ahead GM tube window
  let fieldFraction = 1;
  if (fieldMode !== 'none' && distanceCm >= 6) {
    if (rad === 'betaMinus' || rad === 'betaPlus') {
      // Light charged particles deflect strongly away from straight-ahead detector
      fieldFraction = Math.max(0.02, Math.exp(-(distanceCm - 4) * 0.14));
      if (fieldFraction < 0.15 && !stoppedBy) stoppedBy = 'Deflected off-axis by field';
    } else if (rad === 'alpha') {
      // Heavy alpha particles deflect slightly; still mostly hit close detector
      fieldFraction = Math.max(0.45, Math.exp(-(distanceCm - 4) * 0.04));
    } else {
      // Gamma and neutron are uncharged -> unaffected by electric/magnetic fields
      fieldFraction = 1;
    }
  }

  const totalFraction = airFraction * barrierFraction * fieldFraction;
  return { airFraction, barrierFraction, fieldFraction, totalFraction, stoppedBy };
}

/**
 * Poisson random variate (Knuth for small lambda, Gaussian approx for large lambda)
 */
export function samplePoisson(lambda: number): number {
  if (lambda <= 0) return 0;
  if (lambda < 35) {
    const L = Math.exp(-lambda);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= Math.random();
    } while (p > L);
    return k - 1;
  }
  // Box-Muller normal approximation for larger means
  const u1 = Math.max(1e-7, Math.random());
  const u2 = Math.random();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * z));
}

export const HALF_LIFE_ISOTOPES: HalfLifeIsotope[] = [
  {
    id: 'pa234m',
    name: 'Protactinium-234m',
    symbol: 'Pa',
    massNumber: 234,
    atomicNumber: 91,
    daughterSymbol: 'U',
    daughterMass: 234,
    daughterAtomic: 92,
    decayType: 'β⁻ decay',
    halfLifeSeconds: 70.2,
    initialCountRateCps: 96,
    syllabusNote: 'Classic A-Level school laboratory protactinium generator practical (t₁/₂ ≈ 70 s).',
  },
  {
    id: 'rn220',
    name: 'Radon-220 (Thoron)',
    symbol: 'Rn',
    massNumber: 220,
    atomicNumber: 86,
    daughterSymbol: 'Po',
    daughterMass: 216,
    daughterAtomic: 84,
    decayType: 'α decay',
    halfLifeSeconds: 55.6,
    initialCountRateCps: 112,
    syllabusNote: 'Short-lived radioactive gas used in classroom decay curve demonstrations (t₁/₂ ≈ 55.6 s).',
  },
  {
    id: 'ba137m',
    name: 'Barium-137m',
    symbol: 'Ba',
    massNumber: 137,
    atomicNumber: 56,
    daughterSymbol: 'Ba',
    daughterMass: 137,
    daughterAtomic: 56,
    decayType: 'γ de-excitation',
    halfLifeSeconds: 153.0,
    initialCountRateCps: 88,
    syllabusNote: 'Isomeric gamma emitter eluted from a Caesium-137 minigen (t₁/₂ = 2.55 min = 153 s).',
  },
  {
    id: 'mystery_hl',
    name: 'Mystery Isotope Q',
    symbol: 'Q',
    massNumber: 198,
    atomicNumber: 79,
    daughterSymbol: 'D',
    daughterMass: 198,
    daughterAtomic: 80,
    decayType: 'β⁻ decay',
    halfLifeSeconds: 84.0, // Overridden dynamically per run
    initialCountRateCps: 104,
    syllabusNote: 'Unknown half-life sample. Measure its decay curve and calculate t₁/₂ and λ.',
    isMystery: true,
  },
];

export const WORKED_EXAMPLES: WorkedExample[] = [
  {
    id: 'ex-alpha',
    title: 'Alpha (α) Decay of Uranium-238',
    level: 'GCSE',
    decayKind: 'Alpha Decay',
    reactants: [{ mass: 238, atomic: 92, symbol: 'U' }],
    products: [
      { mass: 234, atomic: 90, symbol: 'Th' },
      { mass: 4, atomic: 2, symbol: 'He', isParticle: true, subscriptNote: 'α particle' },
    ],
    summary:
      'In alpha decay, the nucleus emits 2 protons and 2 neutrons (a helium-4 nucleus). The mass number (A) decreases by 4 and the atomic number (Z) decreases by 2.',
    conservationCheck: 'Nucleons (A): 238 = 234 + 4  ·  Charge (Z): 92 = 90 + 2',
  },
  {
    id: 'ex-beta-gcse',
    title: 'Beta-Minus (β⁻) Decay of Carbon-14',
    level: 'GCSE',
    decayKind: 'Beta-Minus Decay',
    reactants: [{ mass: 14, atomic: 6, symbol: 'C' }],
    products: [
      { mass: 14, atomic: 7, symbol: 'N' },
      { mass: 0, atomic: -1, symbol: 'e', isParticle: true, subscriptNote: 'β⁻ particle' },
    ],
    summary:
      'A neutron inside the nucleus turns into a proton and emits a high-speed electron. The mass number (A) stays unchanged while the atomic number (Z) increases by 1.',
    conservationCheck: 'Nucleons (A): 14 = 14 + 0  ·  Charge (Z): 6 = 7 + (−1)',
  },
  {
    id: 'ex-beta-alevel',
    title: 'Beta-Minus (β⁻) with Antineutrino',
    level: 'A-Level',
    decayKind: 'Weak Interaction (β⁻)',
    reactants: [{ mass: 90, atomic: 38, symbol: 'Sr' }],
    products: [
      { mass: 90, atomic: 39, symbol: 'Y' },
      { mass: 0, atomic: -1, symbol: 'β⁻', isParticle: true },
      { mass: 0, atomic: 0, symbol: 'ν̄ₑ', isParticle: true, subscriptNote: 'electron antineutrino' },
    ],
    summary:
      'At A-Level, an electron antineutrino (ν̄ₑ) is included to conserve lepton number (L = 0 before; +1 for β⁻ and −1 for ν̄ₑ after) and explain the continuous beta energy spectrum.',
    conservationCheck: 'A: 90 = 90 + 0 + 0  ·  Z: 38 = 39 − 1 + 0  ·  Lepton (L): 0 = 0 + 1 + (−1)',
  },
  {
    id: 'ex-beta-plus',
    title: 'Beta-Plus (β⁺) Positron Emission',
    level: 'A-Level',
    decayKind: 'Weak Interaction (β⁺)',
    reactants: [{ mass: 22, atomic: 11, symbol: 'Na' }],
    products: [
      { mass: 22, atomic: 10, symbol: 'Ne' },
      { mass: 0, atomic: '+1', symbol: 'β⁺', isParticle: true },
      { mass: 0, atomic: 0, symbol: 'νₑ', isParticle: true, subscriptNote: 'electron neutrino' },
    ],
    summary:
      'In proton-rich nuclei, a proton converts into a neutron, emitting a positron (β⁺) and an electron neutrino (νₑ). Atomic number decreases by 1; mass number stays constant.',
    conservationCheck: 'A: 22 = 22 + 0 + 0  ·  Z: 11 = 10 + 1 + 0  ·  Lepton (L): 0 = 0 + (−1) + 1',
  },
  {
    id: 'ex-ec',
    title: 'Orbital Electron Capture',
    level: 'A-Level',
    decayKind: 'Electron Capture',
    reactants: [
      { mass: 40, atomic: 19, symbol: 'K' },
      { mass: 0, atomic: -1, symbol: 'e⁻', isParticle: true },
    ],
    products: [
      { mass: 40, atomic: 18, symbol: 'Ar' },
      { mass: 0, atomic: 0, symbol: 'νₑ', isParticle: true },
    ],
    summary:
      'A proton-rich nucleus captures an inner-shell orbital electron, turning a proton into a neutron and emitting an electron neutrino (plus characteristic X-rays as outer electrons drop down).',
    conservationCheck: 'A: 40 + 0 = 40 + 0  ·  Z: 19 + (−1) = 18 + 0  ·  Lepton (L): 0 + 1 = 0 + 1',
  },
  {
    id: 'ex-gamma',
    title: 'Gamma (γ) De-excitation of Technetium-99m',
    level: 'GCSE',
    decayKind: 'Gamma Emission',
    reactants: [{ mass: '99m', atomic: 43, symbol: 'Tc' }],
    products: [
      { mass: 99, atomic: 43, symbol: 'Tc' },
      { mass: 0, atomic: 0, symbol: 'γ', isParticle: true },
    ],
    summary:
      'Following alpha or beta decay, a nucleus may remain in a metastable excited state (marked m or *). Emitting a gamma photon releases excess energy without changing A or Z.',
    conservationCheck: 'Nucleons (A): 99 = 99 + 0  ·  Charge (Z): 43 = 43 + 0',
  },
  {
    id: 'ex-fission',
    title: 'Induced Nuclear Fission of Uranium-235',
    level: 'GCSE',
    decayKind: 'Nuclear Fission',
    reactants: [
      { mass: 235, atomic: 92, symbol: 'U' },
      { mass: 1, atomic: 0, symbol: 'n', isParticle: true },
    ],
    products: [
      { mass: 141, atomic: 56, symbol: 'Ba' },
      { mass: 92, atomic: 36, symbol: 'Kr' },
      { mass: 1, atomic: 0, symbol: 'n', coeff: 3, isParticle: true },
    ],
    summary:
      'Absorbing a slow (thermal) neutron makes U-235 unstable, splitting it into two daughter nuclei plus 2 or 3 fast neutrons that can sustain a chain reaction.',
    conservationCheck: 'A: 235 + 1 = 141 + 92 + 3(1) = 236  ·  Z: 92 + 0 = 56 + 36 + 0 = 92',
  },
];

export const EQUATION_QUESTIONS: EquationQuestion[] = [
  {
    id: 'q1',
    level: 'GCSE',
    decayKind: 'Alpha Decay',
    prompt: 'Radium-226 decays by alpha emission to form Radon (Rn). Find the missing mass and proton numbers.',
    reactants: [{ mass: 226, atomic: 88, symbol: 'Ra' }],
    products: [
      { mass: '?', atomic: '?', symbol: 'Rn' },
      { mass: 4, atomic: 2, symbol: 'He', isParticle: true },
    ],
    blanks: [
      { side: 'products', termIndex: 0, field: 'mass', answer: '222', placeholder: 'A', label: 'Rn mass number (A)' },
      { side: 'products', termIndex: 0, field: 'atomic', answer: '86', placeholder: 'Z', label: 'Rn atomic number (Z)' },
    ],
    hint: 'Subtract 4 from the mass number (226) and subtract 2 from the atomic number (88).',
    explanation: '226 − 4 = 222 and 88 − 2 = 86, giving Radon-222 (²²²₈₆Rn).',
  },
  {
    id: 'q2',
    level: 'GCSE',
    decayKind: 'Alpha Decay',
    prompt: 'Americium-241 (used in smoke detectors) undergoes alpha decay. Complete the daughter nucleus.',
    reactants: [{ mass: 241, atomic: 95, symbol: 'Am' }],
    products: [
      { mass: '?', atomic: '?', symbol: '?' },
      { mass: 4, atomic: 2, symbol: 'α', isParticle: true },
    ],
    blanks: [
      { side: 'products', termIndex: 0, field: 'mass', answer: '237', placeholder: 'A', label: 'Daughter mass number (A)' },
      { side: 'products', termIndex: 0, field: 'atomic', answer: '93', placeholder: 'Z', label: 'Daughter atomic number (Z)' },
      { side: 'products', termIndex: 0, field: 'symbol', answer: 'Np', placeholder: 'Sym', label: 'Element symbol (check table)' },
    ],
    hint: 'Use the Periodic Table lookup below to find the element with atomic number Z = 93.',
    explanation: '241 − 4 = 237, 95 − 2 = 93. Element 93 is Neptunium (Np).',
  },
  {
    id: 'q3',
    level: 'GCSE',
    decayKind: 'Beta-Minus Decay',
    prompt: 'Iodine-131 undergoes beta-minus decay to form Xenon (Xe). Complete the daughter numbers.',
    reactants: [{ mass: 131, atomic: 53, symbol: 'I' }],
    products: [
      { mass: '?', atomic: '?', symbol: 'Xe' },
      { mass: 0, atomic: -1, symbol: 'β⁻', isParticle: true },
    ],
    blanks: [
      { side: 'products', termIndex: 0, field: 'mass', answer: '131', placeholder: 'A', label: 'Xe mass number (A)' },
      { side: 'products', termIndex: 0, field: 'atomic', answer: '54', placeholder: 'Z', label: 'Xe atomic number (Z)' },
    ],
    hint: 'Remember: 53 = Z + (−1), so Z increases by 1 while mass number A stays constant.',
    explanation: 'In β⁻ decay, a neutron turns into a proton: A stays 131 and Z rises from 53 to 54.',
  },
  {
    id: 'q4',
    level: 'GCSE',
    decayKind: 'Identify Emission',
    prompt: 'Polonium-210 decays into Lead-206. Find the mass and proton numbers of the emitted particle.',
    reactants: [{ mass: 210, atomic: 84, symbol: 'Po' }],
    products: [
      { mass: 206, atomic: 82, symbol: 'Pb' },
      { mass: '?', atomic: '?', symbol: 'He', isParticle: true },
    ],
    blanks: [
      { side: 'products', termIndex: 1, field: 'mass', answer: '4', placeholder: 'A', label: 'Particle A' },
      { side: 'products', termIndex: 1, field: 'atomic', answer: '2', placeholder: 'Z', label: 'Particle Z' },
    ],
    hint: 'Balance 210 = 206 + A and 84 = 82 + Z.',
    explanation: 'A = 210 − 206 = 4 and Z = 84 − 82 = 2 — this is an alpha particle (⁴₂He).',
  },
  {
    id: 'q5',
    level: 'GCSE',
    decayKind: 'Neutron Emission',
    prompt: 'Beryllium-13 emits a neutron to become Beryllium-12. Complete the neutron numbers.',
    reactants: [{ mass: 13, atomic: 4, symbol: 'Be' }],
    products: [
      { mass: 12, atomic: 4, symbol: 'Be' },
      { mass: '?', atomic: '?', symbol: 'n', isParticle: true },
    ],
    blanks: [
      { side: 'products', termIndex: 1, field: 'mass', answer: '1', placeholder: 'A', label: 'Neutron A' },
      { side: 'products', termIndex: 1, field: 'atomic', answer: '0', placeholder: 'Z', label: 'Neutron Z' },
    ],
    hint: 'A neutron has nucleon number 1 and zero electrical charge.',
    explanation: 'Neutron emission reduces A by 1 (13 → 12) and leaves Z unchanged (4 → 4).',
  },
  {
    id: 'q6',
    level: 'GCSE',
    decayKind: 'Nuclear Fission',
    prompt: 'Balance this Uranium-235 fission equation by finding the missing mass and atomic numbers of Krypton (Kr).',
    reactants: [
      { mass: 235, atomic: 92, symbol: 'U' },
      { mass: 1, atomic: 0, symbol: 'n', isParticle: true },
    ],
    products: [
      { mass: 144, atomic: 56, symbol: 'Ba' },
      { mass: '?', atomic: '?', symbol: 'Kr' },
      { mass: 1, atomic: 0, symbol: 'n', coeff: 3, isParticle: true },
    ],
    blanks: [
      { side: 'products', termIndex: 1, field: 'mass', answer: '89', placeholder: 'A', label: 'Kr mass number (A)' },
      { side: 'products', termIndex: 1, field: 'atomic', answer: '36', placeholder: 'Z', label: 'Kr atomic number (Z)' },
    ],
    hint: 'Total A on left is 235 + 1 = 236. Remember to subtract 3 × 1 = 3 for the three emitted neutrons!',
    explanation: 'A = 236 − 144 − 3 = 89. Z = 92 − 56 − 0 = 36 (Krypton-89).',
  },
  {
    id: 'q7',
    level: 'GCSE',
    decayKind: 'Nuclear Fusion',
    prompt: 'Deuterium (²₁H) fuses with Tritium (³₁H) to form Helium-4 and one neutron. Complete the Helium nucleus.',
    reactants: [
      { mass: 2, atomic: 1, symbol: 'H' },
      { mass: 3, atomic: 1, symbol: 'H' },
    ],
    products: [
      { mass: '?', atomic: '?', symbol: 'He' },
      { mass: 1, atomic: 0, symbol: 'n', isParticle: true },
    ],
    blanks: [
      { side: 'products', termIndex: 0, field: 'mass', answer: '4', placeholder: 'A', label: 'He mass number (A)' },
      { side: 'products', termIndex: 0, field: 'atomic', answer: '2', placeholder: 'Z', label: 'He atomic number (Z)' },
    ],
    hint: 'Total nucleons = 2 + 3 = 5. One goes to the neutron, leaving the rest for Helium.',
    explanation: 'A = (2 + 3) − 1 = 4 and Z = (1 + 1) − 0 = 2, producing Helium-4 (⁴₂He).',
  },
  {
    id: 'q8',
    level: 'A-Level',
    decayKind: 'Beta-Plus Decay',
    prompt: 'Fluorine-18 (used in PET scans) decays by positron (β⁺) emission. Complete the daughter nucleus.',
    reactants: [{ mass: 18, atomic: 9, symbol: 'F' }],
    products: [
      { mass: '?', atomic: '?', symbol: '?' },
      { mass: 0, atomic: '+1', symbol: 'β⁺', isParticle: true },
      { mass: 0, atomic: 0, symbol: 'νₑ', isParticle: true },
    ],
    blanks: [
      { side: 'products', termIndex: 0, field: 'mass', answer: '18', placeholder: 'A', label: 'Daughter A' },
      { side: 'products', termIndex: 0, field: 'atomic', answer: '8', placeholder: 'Z', label: 'Daughter Z' },
      { side: 'products', termIndex: 0, field: 'symbol', answer: 'O', placeholder: 'Sym', label: 'Element symbol' },
    ],
    hint: 'In β⁺ decay, a proton converts into a neutron: Z decreases by 1 while A is unchanged.',
    explanation: 'A = 18, Z = 9 − 1 = 8 (Oxygen-18). Lepton number: 0 = 0 + (−1 for β⁺) + (+1 for νₑ).',
  },
  {
    id: 'q9',
    level: 'A-Level',
    decayKind: 'Electron Capture',
    prompt: 'Beryllium-7 decays via orbital electron capture. Identify the resulting daughter nucleus.',
    reactants: [
      { mass: 7, atomic: 4, symbol: 'Be' },
      { mass: 0, atomic: -1, symbol: 'e⁻', isParticle: true },
    ],
    products: [
      { mass: '?', atomic: '?', symbol: '?' },
      { mass: 0, atomic: 0, symbol: 'νₑ', isParticle: true },
    ],
    blanks: [
      { side: 'products', termIndex: 0, field: 'mass', answer: '7', placeholder: 'A', label: 'Daughter A' },
      { side: 'products', termIndex: 0, field: 'atomic', answer: '3', placeholder: 'Z', label: 'Daughter Z' },
      { side: 'products', termIndex: 0, field: 'symbol', answer: 'Li', placeholder: 'Sym', label: 'Element symbol' },
    ],
    hint: 'Add the reactant numbers: A = 7 + 0, Z = 4 + (−1). Look up Z = 3 in the Periodic Table.',
    explanation: 'A = 7, Z = 3 (Lithium-7). Capturing an electron turns a proton into a neutron and emits νₑ.',
  },
  {
    id: 'q10',
    level: 'A-Level',
    decayKind: 'Decay Chain',
    prompt: 'Thorium-232 undergoes 1 alpha decay followed by 1 beta-minus decay to produce a new nuclide X. Find X.',
    reactants: [{ mass: 232, atomic: 90, symbol: 'Th' }],
    products: [
      { mass: '?', atomic: '?', symbol: '?' },
      { mass: 4, atomic: 2, symbol: 'α', isParticle: true },
      { mass: 0, atomic: -1, symbol: 'β⁻', isParticle: true },
      { mass: 0, atomic: 0, symbol: 'ν̄ₑ', isParticle: true },
    ],
    blanks: [
      { side: 'products', termIndex: 0, field: 'mass', answer: '228', placeholder: 'A', label: 'Nuclide X mass (A)' },
      { side: 'products', termIndex: 0, field: 'atomic', answer: '89', placeholder: 'Z', label: 'Nuclide X atomic (Z)' },
      { side: 'products', termIndex: 0, field: 'symbol', answer: 'Ac', placeholder: 'Sym', label: 'Element symbol' },
    ],
    hint: 'Alpha reduces Z by 2 (90 → 88), then β⁻ increases Z by 1 (88 → 89). Check element 89.',
    explanation: 'A = 232 − 4 = 228; Z = 90 − 2 + 1 = 89, which is Actinium-228 (²²⁸₈₉Ac).',
  },
  {
    id: 'q11',
    level: 'A-Level',
    decayKind: 'Parent Reconstruction',
    prompt: 'An unknown parent nucleus undergoes β⁻ decay to form Protactinium-234 (²³⁴₉₁Pa). Find the parent nucleus.',
    reactants: [{ mass: '?', atomic: '?', symbol: '?' }],
    products: [
      { mass: 234, atomic: 91, symbol: 'Pa' },
      { mass: 0, atomic: -1, symbol: 'β⁻', isParticle: true },
      { mass: 0, atomic: 0, symbol: 'ν̄ₑ', isParticle: true },
    ],
    blanks: [
      { side: 'reactants', termIndex: 0, field: 'mass', answer: '234', placeholder: 'A', label: 'Parent A' },
      { side: 'reactants', termIndex: 0, field: 'atomic', answer: '90', placeholder: 'Z', label: 'Parent Z' },
      { side: 'reactants', termIndex: 0, field: 'symbol', answer: 'Th', placeholder: 'Sym', label: 'Element symbol' },
    ],
    hint: 'Sum the right-hand side: A = 234 + 0, Z = 91 + (−1) = 90.',
    explanation: 'The parent must have A = 234 and Z = 90, which is Thorium-234 (²³⁴₉₀Th).',
  },
];

export const ELEMENTS_BY_Z: Record<number, { symbol: string; name: string }> = {
  1: { symbol: 'H', name: 'Hydrogen' },
  2: { symbol: 'He', name: 'Helium' },
  3: { symbol: 'Li', name: 'Lithium' },
  4: { symbol: 'Be', name: 'Beryllium' },
  5: { symbol: 'B', name: 'Boron' },
  6: { symbol: 'C', name: 'Carbon' },
  7: { symbol: 'N', name: 'Nitrogen' },
  8: { symbol: 'O', name: 'Oxygen' },
  9: { symbol: 'F', name: 'Fluorine' },
  10: { symbol: 'Ne', name: 'Neon' },
  11: { symbol: 'Na', name: 'Sodium' },
  12: { symbol: 'Mg', name: 'Magnesium' },
  13: { symbol: 'Al', name: 'Aluminium' },
  14: { symbol: 'Si', name: 'Silicon' },
  15: { symbol: 'P', name: 'Phosphorus' },
  16: { symbol: 'S', name: 'Sulfur' },
  17: { symbol: 'Cl', name: 'Chlorine' },
  18: { symbol: 'Ar', name: 'Argon' },
  19: { symbol: 'K', name: 'Potassium' },
  20: { symbol: 'Ca', name: 'Calcium' },
  26: { symbol: 'Fe', name: 'Iron' },
  27: { symbol: 'Co', name: 'Cobalt' },
  28: { symbol: 'Ni', name: 'Nickel' },
  29: { symbol: 'Cu', name: 'Copper' },
  36: { symbol: 'Kr', name: 'Krypton' },
  37: { symbol: 'Rb', name: 'Rubidium' },
  38: { symbol: 'Sr', name: 'Strontium' },
  39: { symbol: 'Y', name: 'Yttrium' },
  40: { symbol: 'Zr', name: 'Zirconium' },
  43: { symbol: 'Tc', name: 'Technetium' },
  53: { symbol: 'I', name: 'Iodine' },
  54: { symbol: 'Xe', name: 'Xenon' },
  55: { symbol: 'Cs', name: 'Caesium' },
  56: { symbol: 'Ba', name: 'Barium' },
  79: { symbol: 'Au', name: 'Gold' },
  80: { symbol: 'Hg', name: 'Mercury' },
  81: { symbol: 'Tl', name: 'Thallium' },
  82: { symbol: 'Pb', name: 'Lead' },
  83: { symbol: 'Bi', name: 'Bismuth' },
  84: { symbol: 'Po', name: 'Polonium' },
  85: { symbol: 'At', name: 'Astatine' },
  86: { symbol: 'Rn', name: 'Radon' },
  87: { symbol: 'Fr', name: 'Francium' },
  88: { symbol: 'Ra', name: 'Radium' },
  89: { symbol: 'Ac', name: 'Actinium' },
  90: { symbol: 'Th', name: 'Thorium' },
  91: { symbol: 'Pa', name: 'Protactinium' },
  92: { symbol: 'U', name: 'Uranium' },
  93: { symbol: 'Np', name: 'Neptunium' },
  94: { symbol: 'Pu', name: 'Plutonium' },
  95: { symbol: 'Am', name: 'Americium' },
  96: { symbol: 'Cm', name: 'Curium' },
  98: { symbol: 'Cf', name: 'Californium' },
};

export const RADIATION_SUMMARY_TABLE = [
  {
    type: 'Alpha (α)',
    nature: 'Helium-4 nucleus (2p, 2n)',
    charge: '+2e',
    mass: '4 u',
    rangeAir: '3 – 6 cm',
    stoppedBy: 'Sheet of paper / skin',
    ionisation: 'Very strong (~10⁴ ion pairs/mm)',
    fieldDeflection: 'Slight, towards negative plate',
    syllabus: 'GCSE & A-Level',
  },
  {
    type: 'Beta-minus (β⁻)',
    nature: 'Fast-moving electron',
    charge: '-1e',
    mass: '1/1836 u',
    rangeAir: '~1 – 3 m',
    stoppedBy: '3 – 5 mm aluminium',
    ionisation: 'Moderate (~10² ion pairs/mm)',
    fieldDeflection: 'Large, towards positive plate',
    syllabus: 'GCSE & A-Level',
  },
  {
    type: 'Beta-plus (β⁺)',
    nature: 'Fast-moving positron',
    charge: '+1e',
    mass: '1/1836 u',
    rangeAir: '~1 m (annihilates with e⁻)',
    stoppedBy: 'Thin aluminium (emits 2× 511 keV γ)',
    ionisation: 'Moderate',
    fieldDeflection: 'Large, towards negative plate',
    syllabus: 'A-Level',
  },
  {
    type: 'Gamma (γ)',
    nature: 'High-frequency EM photon',
    charge: '0',
    mass: '0',
    rangeAir: 'Infinite (obeys 1/x²)',
    stoppedBy: 'Reduced exponentially by thick lead / concrete',
    ionisation: 'Weak',
    fieldDeflection: 'Undeflected',
    syllabus: 'GCSE & A-Level',
  },
  {
    type: 'Neutron (n)',
    nature: 'Uncharged nucleon',
    charge: '0',
    mass: '1 u',
    rangeAir: 'Long (tens of metres)',
    stoppedBy: 'Thick water, paraffin wax, or concrete',
    ionisation: 'Indirect (via recoil protons)',
    fieldDeflection: 'Undeflected',
    syllabus: 'GCSE & A-Level',
  },
];
