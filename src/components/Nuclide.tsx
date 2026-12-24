import React from 'react';

interface NuclideProps {
  mass: number | string;
  atomic: number | string;
  symbol: string;
  coeff?: number;
  size?: 'sm' | 'md' | 'lg';
  highlight?: boolean;
}

export const Nuclide: React.FC<NuclideProps> = ({
  mass,
  atomic,
  symbol,
  coeff,
  size = 'md',
  highlight = false,
}) => {
  const symbolClass =
    size === 'lg'
      ? 'text-2xl font-semibold'
      : size === 'sm'
      ? 'text-base font-semibold'
      : 'text-xl font-semibold';

  const numClass =
    size === 'lg'
      ? 'text-xs leading-[1.05]'
      : size === 'sm'
      ? 'text-[10px] leading-[1.05]'
      : 'text-[11px] leading-[1.05]';

  return (
    <span
      className={`inline-flex items-center font-mono tabular-nums select-none ${
        highlight ? 'text-blue-700' : 'text-slate-900'
      }`}
    >
      {coeff && coeff > 1 && (
        <span className={`${symbolClass} mr-1 text-slate-500`}>{coeff}</span>
      )}
      <span className="inline-flex flex-col items-end justify-center mr-0.5 text-right font-medium text-slate-600">
        <span className={numClass}>{mass}</span>
        <span className={numClass}>{atomic}</span>
      </span>
      <span className={symbolClass}>{symbol}</span>
    </span>
  );
};
