/**
 * T-pose mannequin silhouette used as a visual pose guide. Renders as an
 * inline SVG so it scales cleanly at any size and inherits currentColor.
 */
interface MannequinSilhouetteProps {
  className?: string;
  /** Stroke color; defaults to currentColor. */
  color?: string;
  /** SVG stroke width. */
  strokeWidth?: number;
}

export default function MannequinSilhouette({
  className,
  color = 'currentColor',
  strokeWidth = 2.5,
}: MannequinSilhouetteProps) {
  return (
    <svg
      viewBox="0 0 200 300"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Vertical center guide */}
      <line
        x1="100"
        y1="0"
        x2="100"
        y2="300"
        strokeDasharray="4 8"
        opacity="0.35"
      />
      {/* Horizontal shoulders guide */}
      <line
        x1="0"
        y1="70"
        x2="200"
        y2="70"
        strokeDasharray="4 8"
        opacity="0.35"
      />

      {/* Head */}
      <circle cx="100" cy="38" r="20" />
      {/* Neck */}
      <line x1="100" y1="58" x2="100" y2="72" />
      {/* Shoulders + arms (T-pose) */}
      <line x1="100" y1="72" x2="20" y2="72" />
      <line x1="100" y1="72" x2="180" y2="72" />
      {/* Hands */}
      <circle cx="20" cy="72" r="4" />
      <circle cx="180" cy="72" r="4" />
      {/* Torso */}
      <path d="M 72 72 L 76 180 L 124 180 L 128 72" />
      {/* Legs */}
      <line x1="88" y1="180" x2="82" y2="285" />
      <line x1="112" y1="180" x2="118" y2="285" />
      {/* Feet */}
      <line x1="72" y1="285" x2="92" y2="285" />
      <line x1="108" y1="285" x2="128" y2="285" />
    </svg>
  );
}
