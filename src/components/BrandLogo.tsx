import { useId } from "react";

interface BrandMarkProps {
  /** Height in px; width scales smoothly to the mark's ~1.28:1 proportion. */
  height?: number;
  className?: string;
}

/**
 * QwikTicket vector emblem: forward-angled golden cinema ticket with scalloped
 * corners, perforated tear-line stub punch, inset border, and high-speed arrow
 * trailing kinetic speed streaks. Uses per-instance useId() for mask/gradient IDs.
 */
export function BrandMark({ height = 34, className }: BrandMarkProps) {
  const uid = useId().replace(/:/g, "");
  const ids = {
    gold: `${uid}-gold`,
    topBevel: `${uid}-top`,
    arrowTop: `${uid}-at`,
    arrowBot: `${uid}-ab`,
    maskBody: `${uid}-mb`,
  };

  // Aspect ratio of trimmed viewBox (310 x 242 -> ~1.28:1)
  const width = Math.round((height * 310) / 242);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 310 242"
      width={width}
      height={height}
      className={className ? `brand-icon ${className}` : "brand-icon"}
      aria-hidden="true"
    >
      <defs>
        {/* Light rose-pink -> BookMyShow pink gradient diagonally across the flying ticket */}
        <linearGradient id={ids.gold} x1="0%" y1="90%" x2="95%" y2="8%">
          <stop offset="0%" stopColor="#e63759" />
          <stop offset="38%" stopColor="#f84464" />
          <stop offset="72%" stopColor="#ff758f" />
          <stop offset="100%" stopColor="#ffb3c1" />
        </linearGradient>

        {/* Subtle bright upper highlight rim */}
        <linearGradient id={ids.topBevel} x1="0%" y1="50%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ff8fa3" stopOpacity="0.45" />
          <stop offset="55%" stopColor="#ffc2cd" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ffe0e6" stopOpacity="0.96" />
        </linearGradient>

        {/* Two-tone beveled arrow shading */}
        <linearGradient id={ids.arrowTop} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ff5c7c" />
          <stop offset="55%" stopColor="#ff859d" />
          <stop offset="100%" stopColor="#ffbac7" />
        </linearGradient>
        <linearGradient id={ids.arrowBot} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#d92b4c" />
          <stop offset="65%" stopColor="#f84464" />
          <stop offset="100%" stopColor="#ff6b88" />
        </linearGradient>

        {/* Cutouts in horizontal ticket space (center 0,0 before -33.2deg rotation) */}
        <mask id={ids.maskBody}>
          <rect x="-280" y="-160" width="520" height="320" fill="white" />

          {/* Four scalloped corner bites & leading semicircular punch */}
          <circle cx="-112" cy="-52" r="12.5" fill="black" />
          <circle cx="-112" cy="52" r="12.5" fill="black" />
          <circle cx="100" cy="-52" r="12.5" fill="black" />
          <circle cx="100" cy="52" r="12.5" fill="black" />
          <circle cx="102" cy="0" r="20.5" fill="black" />

          {/* Perforated tear line between main body and right stub */}
          <circle cx="44" cy="-52.5" r="4.5" fill="black" />
          <rect x="41.5" y="-42.5" width="5" height="9" rx="2.5" fill="black" />
          <rect x="41.5" y="-28" width="5" height="9" rx="2.5" fill="black" />
          <rect x="41.5" y="-13.5" width="5" height="9" rx="2.5" fill="black" />
          <rect x="41.5" y="1" width="5" height="9" rx="2.5" fill="black" />
          <rect x="41.5" y="15.5" width="5" height="9" rx="2.5" fill="black" />
          <rect x="41.5" y="30" width="5" height="9" rx="2.5" fill="black" />
          <circle cx="44" cy="52.5" r="4.5" fill="black" />

          {/* Inset inner border stroke (broken on the rear/left side by arrow & speed streaks) */}
          <rect
            x="-97"
            y="-37"
            width="124"
            height="74"
            rx="10"
            fill="none"
            stroke="black"
            strokeWidth="4.2"
          />
          {/* Re-open left inner border only over the upper & lower speed-streak entry zone */}
          <rect x="-112" y="-26" width="24" height="52" fill="white" />

          {/* Negative-space gap carving the arrow shaft, triangular head, and speed streaks */}
          <path
            fill="black"
            d="M -215,-22 L -94,-22 L -94,-13 L -215,-13 Z"
          />
          <path
            fill="black"
            d="M -220,-8.5 L -1,-10.5 L -1,-30 L 47,0 L -1,30 L -1,10.5 L -220,12.5 Z"
          />
          <path
            fill="black"
            d="M -230,15 L -95,12 L -95,25 L -230,27 Z"
          />
          <path
            fill="black"
            d="M -220,30 L -102,27 L -102,38 L -220,40 Z"
          />
        </mask>
      </defs>

      {/* Rotated -33.2deg ticket ensemble centered cleanly in 310x242 viewBox */}
      <g transform="translate(178, 126) rotate(-33.2)">
        {/* Ticket base body with cutouts, perforation dashes, inset frame, and streak channels */}
        <g mask={`url(#${ids.maskBody})`}>
          <rect x="-112" y="-52" width="212" height="104" rx="4" fill={`url(#${ids.gold})`} />
          {/* Top-edge warm light catch */}
          <rect x="-112" y="-52" width="212" height="3.5" fill={`url(#${ids.topBevel})`} />
          {/* Leading stub bright face edge */}
          <rect x="96" y="-52" width="4" height="104" fill={`url(#${ids.topBevel})`} opacity="0.5" />
          {/* Bottom subtle deep rose depth edge */}
          <rect x="-112" y="48.5" width="212" height="3.5" fill="#9e1934" opacity="0.35" />
        </g>

        {/* Speed streak 1 (upper thin kinetic trail behind top left corner) */}
        <path
          fill={`url(#${ids.gold})`}
          d="M -182,-18.5 L -96,-21 L -96,-15.5 Z"
        />

        {/* Main forward speed arrow (2-tone bevel split down center) */}
        <path
          fill={`url(#${ids.arrowTop})`}
          d="M -212,-1 L 4.5,-5.5 L 4.5,-22.5 L 38.5,0 L -212,0 Z"
        />
        <path
          fill={`url(#${ids.arrowBot})`}
          d="M -212,0 L 38.5,0 L 4.5,22.5 L 4.5,5.5 Z"
        />

        {/* Speed streak 2 (thick bold lower trail hugging underneath the arrow shaft) */}
        <path
          fill={`url(#${ids.gold})`}
          d="M -204,17 L -88,12.5 L -88,20.5 Z"
        />

        {/* Speed streak 3 (lowest fine speed trail) */}
        <path
          fill={`url(#${ids.gold})`}
          d="M -188,33 L -100,28.5 L -100,34.5 Z"
        />
      </g>
    </svg>
  );
}

interface BrandLockupProps {
  /** Horizontal (navbar) or stacked (auth card hero mark). */
  layout?: "horizontal" | "stacked";
  markHeight?: number;
  className?: string;
}

/**
 * Full QwikTicket brand lockup pairing the speed-ticket emblem with QwikTicket wordmark.
 */
export function BrandLockup({
  layout = "horizontal",
  markHeight,
  className,
}: BrandLockupProps) {
  const height = markHeight ?? (layout === "stacked" ? 60 : 34);
  return (
    <span
      className={[
        "brand-lockup",
        layout === "stacked" ? "brand-lockup-stacked" : "brand-lockup-horizontal",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <BrandMark height={height} />
      <span className="brand-wordmark">
        <strong>Qwik</strong>
        <span>Ticket</span>
      </span>
    </span>
  );
}
