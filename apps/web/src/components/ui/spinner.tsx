import type { CSSProperties } from "react";

type SpinnerVariant = "default" | "accent" | "warning" | "fault";
type SpinnerSize = "sm" | "md" | "lg";

const VARIANTS: Record<SpinnerVariant, string> = {
  default: "text-ink/70",
  accent: "text-moss",
  warning: "text-amber-500",
  fault: "text-[#b42318]",
};

/** Pixel size of one cell in the 3x3 grid. */
const CELLS: Record<SpinnerSize, number> = {
  sm: 2,
  md: 3,
  lg: 4,
};

interface SpinnerProps {
  variant?: SpinnerVariant;
  size?: SpinnerSize;
  label?: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * 3x3 pixel grid with a snake-game trail cycling through one CSS keyframe.
 * The animation is compositor-friendly (opacity only).
 */
export function Spinner({
  variant = "default",
  size = "md",
  label = "Loading",
  className,
  style,
}: SpinnerProps) {
  const cell = CELLS[size];

  return (
    <span
      role="status"
      aria-label={label}
      className={`inline-grid shrink-0 grid-cols-3 ${VARIANTS[variant]} ${className ?? ""}`}
      style={{ gap: Math.max(1, cell - 1), ...style }}
    >
      {Array.from({ length: 9 }, (_, index) => (
        <span
          key={index}
          aria-hidden="true"
          className="spinner-cell rounded-[1px] bg-current"
          style={{ width: cell, height: cell, "--spinner-index": index } as CSSProperties}
        />
      ))}
    </span>
  );
}
