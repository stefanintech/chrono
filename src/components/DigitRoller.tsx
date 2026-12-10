import React from 'react';

interface DigitRollerProps {
  minutes: string;
  seconds: string;
}

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

const RollingDigit: React.FC<{ char: string }> = ({ char }) => {
  const numericValue = Number.parseInt(char, 10);
  const index = Number.isNaN(numericValue) ? 0 : Math.max(0, Math.min(9, numericValue));

  return (
    <span className="digit-slot" aria-hidden="true">
      <span
        className="digit-reel"
        style={{ transform: `translateY(-${index * 10}%)` }}
      >
        {DIGITS.map((d) => (
          <span key={d} className="digit-glyph">
            {d}
          </span>
        ))}
      </span>
    </span>
  );
};

export const DigitRoller: React.FC<DigitRollerProps> = ({ minutes, seconds }) => {
  const m0 = minutes[0] ?? '0';
  const m1 = minutes[1] ?? '0';
  const s0 = seconds[0] ?? '0';
  const s1 = seconds[1] ?? '0';

  return (
    <div
      className="digits-roller tabular-nums"
      role="timer"
      aria-live="off"
      aria-label={`${minutes} minutes ${seconds} seconds remaining`}
    >
      <RollingDigit char={m0} />
      <RollingDigit char={m1} />
      <span className="roller-colon" aria-hidden="true">
        :
      </span>
      <RollingDigit char={s0} />
      <RollingDigit char={s1} />
    </div>
  );
};