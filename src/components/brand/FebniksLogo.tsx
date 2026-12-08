"use client";

import { useId } from "react";
import {
  LOGO_EMBLEM_PATH,
  LOGO_FULL_VIEWBOX,
  LOGO_MARK_VIEWBOX,
  LOGO_WORD_VIEWBOX,
  LOGO_WORDMARK_PATH,
} from "./logoPaths";

interface FebniksLogoProps {
  variant?: "full" | "horizontal" | "mark";
  tone?: "light" | "dark";
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function FebniksLogo({
  variant = "horizontal",
  tone = "light",
  size = "md",
  className = "",
}: FebniksLogoProps) {
  const uid = useId().replace(/:/g, "");
  const emblemGradId = `febniks-emblem-${uid}`;
  const wordGradId = `febniks-word-${uid}`;

  // Light background: warm amber highlight blending into signature FEBNIKS crimson (#E63946 -> #9B2226)
  // Dark background: luminous gold (#FFD166 -> #FFB703) blending into crimson (#E63946)
  const emblemStops =
    tone === "dark"
      ? [
          { offset: "0%", color: "#FFD166" },
          { offset: "55%", color: "#FFB703" },
          { offset: "100%", color: "#E63946" },
        ]
      : [
          { offset: "0%", color: "#FFB703" },
          { offset: "52%", color: "#E63946" },
          { offset: "100%", color: "#9B2226" },
        ];

  const wordStops =
    tone === "dark"
      ? [
          { offset: "0%", color: "#FFE082" },
          { offset: "50%", color: "#FFB703" },
          { offset: "100%", color: "#E63946" },
        ]
      : [
          { offset: "0%", color: "#E63946" },
          { offset: "55%", color: "#9B2226" },
          { offset: "100%", color: "#E63946" },
        ];

  if (variant === "mark") {
    const sizeClass =
      size === "sm"
        ? "h-7 w-auto"
        : size === "lg"
          ? "h-12 w-auto"
          : "h-9 w-auto";
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={LOGO_MARK_VIEWBOX}
        fill="none"
        role="img"
        aria-label="Febniks emblem"
        className={`${sizeClass} shrink-0 ${className}`.trim()}
      >
        <defs>
          <linearGradient id={emblemGradId} x1="10%" y1="0%" x2="90%" y2="100%">
            {emblemStops.map((s) => (
              <stop key={s.offset} offset={s.offset} stopColor={s.color} />
            ))}
          </linearGradient>
        </defs>
        <path
          fill={`url(#${emblemGradId})`}
          fillRule="evenodd"
          d={LOGO_EMBLEM_PATH}
        />
      </svg>
    );
  }

  if (variant === "full") {
    const sizeClass =
      size === "sm"
        ? "w-24 h-auto"
        : size === "lg"
          ? "w-44 h-auto"
          : "w-32 sm:w-36 h-auto";
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={LOGO_FULL_VIEWBOX}
        fill="none"
        role="img"
        aria-label="Febniks Fish Cuisine FFC"
        className={`${sizeClass} shrink-0 ${className}`.trim()}
      >
        <defs>
          <linearGradient id={emblemGradId} x1="15%" y1="0%" x2="85%" y2="100%">
            {emblemStops.map((s) => (
              <stop key={s.offset} offset={s.offset} stopColor={s.color} />
            ))}
          </linearGradient>
          <linearGradient id={wordGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            {wordStops.map((s) => (
              <stop key={s.offset} offset={s.offset} stopColor={s.color} />
            ))}
          </linearGradient>
        </defs>
        <path
          fill={`url(#${emblemGradId})`}
          fillRule="evenodd"
          d={LOGO_EMBLEM_PATH}
        />
        <path
          fill={`url(#${wordGradId})`}
          fillRule="evenodd"
          d={LOGO_WORDMARK_PATH}
        />
      </svg>
    );
  }

  // Horizontal lockup: emblem + wordmark SVG side-by-side for Header & Footer
  const markSize =
    size === "sm"
      ? "h-7 sm:h-8 w-auto"
      : size === "lg"
        ? "h-11 sm:h-12 w-auto"
        : "h-8 sm:h-10 w-auto";
  const wordSize =
    size === "sm"
      ? "h-7 sm:h-8 w-auto"
      : size === "lg"
        ? "h-11 sm:h-12 w-auto"
        : "h-8 sm:h-10 w-auto";

  return (
    <span
      className={`inline-flex items-center gap-1.5 sm:gap-2 select-none ${className}`.trim()}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={LOGO_MARK_VIEWBOX}
        fill="none"
        aria-hidden="true"
        className={`${markSize} shrink-0`}
      >
        <defs>
          <linearGradient id={emblemGradId} x1="10%" y1="0%" x2="90%" y2="100%">
            {emblemStops.map((s) => (
              <stop key={s.offset} offset={s.offset} stopColor={s.color} />
            ))}
          </linearGradient>
        </defs>
        <path
          fill={`url(#${emblemGradId})`}
          fillRule="evenodd"
          d={LOGO_EMBLEM_PATH}
        />
      </svg>

      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={LOGO_WORD_VIEWBOX}
        fill="none"
        role="img"
        aria-label="Febniks Fish Cuisine FFC"
        className={`${wordSize} shrink-0`}
      >
        <defs>
          <linearGradient id={wordGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            {wordStops.map((s) => (
              <stop key={s.offset} offset={s.offset} stopColor={s.color} />
            ))}
          </linearGradient>
        </defs>
        <path
          fill={`url(#${wordGradId})`}
          fillRule="evenodd"
          d={LOGO_WORDMARK_PATH}
        />
      </svg>
    </span>
  );
}
