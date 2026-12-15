import React from "react";

export interface YozaWordmarkProps {
  className?: string;
  wordmarkColor?: string;
  taglineColor?: string;
  showTagline?: boolean;
}

export const YozaWordmark = ({
  className,
  wordmarkColor = "#7A1230",
  taglineColor = "#1a1a1a",
  showTagline = true,
}: YozaWordmarkProps) => (
  <svg
    aria-label="Yoza, Beyond Imagination"
    className={className}
    role="img"
    viewBox="0 0 519 180"
    width="100%"
    style={{ height: "auto" }}
    xmlns="http://www.w3.org/2000/svg"
  >
    <g fill={wordmarkColor}>
      {/* Y */}
      <path d="M0 0h10v50h96V0h10v60H63v45H53V60H0z" />

      {/* O */}
      <path d="M134 2h116v104H134z M144 12v84h96V12z" fillRule="evenodd" />

      {/* Z: top bar, bottom bar, split diagonal (two parallel stripes) */}
      <path d="M279 0h100v10H279z" />
      <path d="M279 95h100v10H279z" />
      <path d="M349 9h12L291 96h-12z" />
      <path d="M366 9h13L309 96h-13z" />

      {/* A */}
      <path d="M402 0h116v105h-10V10h-96v95h-10z" />
      <path d="M412 46h96v10h-96z" />
    </g>
    {showTagline && (
      <text
        fill={taglineColor}
        fontFamily="Arial, Helvetica Neue, Inter, sans-serif"
        fontSize="48"
        letterSpacing="0.5"
        textLength="519"
        lengthAdjust="spacing"
        x="0"
        y="176"
      >
        BEYOND IMAGINATION
      </text>
    )}
  </svg>
);
