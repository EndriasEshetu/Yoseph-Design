import React from 'react';

export interface YozaWordmarkProps {
  className?: string;
  wordmarkColor?: string;
  taglineColor?: string;
  showTagline?: boolean;
}

/**
 * YOZA wordmark + "BEYOND IMAGINATION" tagline.
 *
 * Letter geometry was measured from the original artwork (sub-pixel fit),
 * so the shapes match the logo, including the double-diagonal Z.
 * All letters are filled paths (not strokes) so corners stay sharp at any size.
 */
export const YozaWordmark = ({
  className,
  wordmarkColor = '#881635',
  taglineColor = '#0b0f14',
  showTagline = true,
}: YozaWordmarkProps) => (
  <svg
    aria-label="Yoza, Beyond Imagination"
    className={className}
    role="img"
    viewBox={showTagline ? '0 0 518 178' : '0 0 518 106'}
    width="100%"
    style={{ height: 'auto' }}
    xmlns="http://www.w3.org/2000/svg"
  >
    <g fill={wordmarkColor}>
      {/* Y */}
      <path d="M0 4H10V49.5H106.8V4H116.2V59H63.4V106.5H53.4V59H0Z" />

      {/* O */}
      <path
        fillRule="evenodd"
        d="M134.7 3.5H250.4V105.5H134.7Z M144 12.6V95.4H240.6V12.6Z"
      />

      {/* Z: top bar + first diagonal */}
      <path d="M279.17 3.51H376.18V5.63L283.87 87.84V74.98L353.85 12.65H279.17Z" />
      {/* Z: second diagonal + bottom bar */}
      <path d="M374.05 21.28V33.97L304.8 95.64H377.65V105.47H279.51Z" />

      {/* A */}
      <path
        fillRule="evenodd"
        d="M402.9 0H517.9V105H508.9V56H411.9V105H402.9Z M411.9 10H508.9V46.5H411.9Z"
      />
    </g>

    {showTagline && (
      <text
        fill={taglineColor}
        fontFamily="Arial, 'Helvetica Neue', Helvetica, Inter, sans-serif"
        fontSize="47.5"
        textLength="518"
        lengthAdjust="spacing"
        x="0.4"
        y="175.6"
      >
        BEYOND IMAGINATION
      </text>
    )}
  </svg>
);

export default YozaWordmark;
