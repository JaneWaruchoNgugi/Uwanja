import type { LiveryStyle } from "@uwanja/economy";

/** Side-profile matatu illustration painted with a livery. Pure SVG, no assets. */
export function LiveryPreview({ style, className }: { style: LiveryStyle; className?: string }) {
  const [a, b, c] = style.accents;
  const id = style.sideText.replace(/\W/g, "");
  return (
    <svg viewBox="0 0 320 150" className={className} role="img" aria-label={`Matatu in ${style.sideText} livery`}>
      <defs>
        <clipPath id={`body-${id}`}>
          <path d="M22 50q2-22 26-24h196q22 0 34 18l20 24q6 8 6 18v18q0 10-10 10H26q-10 0-10-10z" />
        </clipPath>
        <radialGradient id={`glow-${id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={style.glow} stopOpacity=".8" />
          <stop offset="1" stopColor={style.glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="160" cy="128" rx="150" ry="10" fill={`url(#glow-${id})`} />
      <g clipPath={`url(#body-${id})`}>
        <rect x="0" y="0" width="320" height="150" fill={style.base} />
        {style.pattern === "stripes" && (
          <>
            <path d="M0 84h330v8H0z" fill={a} />
            <path d="M0 96h330v4H0z" fill={b} />
            <path d="M0 104h330v3H0z" fill={c} />
          </>
        )}
        {style.pattern === "graffiti" && (
          <>
            <path d="M10 110c40-40 70 10 110-30s60 20 100-10 60 0 100-20v60H10z" fill={a} opacity=".85" />
            <path d="M0 96c50-18 80 12 130-6s90 14 190-10" stroke={b} strokeWidth="5" fill="none" />
          </>
        )}
        {style.pattern === "waves" && (
          <>
            <path d="M0 92c40-14 80 14 120 0s80 14 120 0 80 14 120 0v60H0z" fill={a} />
            <path d="M50 92l6-22 6 22m-12-14h12M230 92l6-26 6 26m-12-16h12" stroke={a} strokeWidth="3" />
            <circle cx="270" cy="60" r="10" fill={b} opacity=".9" />
          </>
        )}
        {style.pattern === "shuka" &&
          Array.from({ length: 22 }, (_, i) => <rect key={i} x={i * 16} y="0" width="6" height="150" fill={i % 2 ? a : b} opacity=".55" />)}
        {style.pattern === "shuka" && Array.from({ length: 9 }, (_, i) => <rect key={`h${i}`} x="0" y={i * 18} width="320" height="5" fill={a} opacity=".45" />)}
        {style.pattern === "kitenge" &&
          Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={`translate(${i * 30 + 6} ${i % 2 ? 92 : 104})`}>
              <circle r="9" fill={a} />
              <circle r="4" fill={c} />
              <path d="M-12 14h24" stroke={b} strokeWidth="3" />
            </g>
          ))}
        {style.pattern === "gold" && (
          <>
            <path d="M0 80h330v26H0z" fill={a} />
            <path d="M0 80h330v3H0zM0 103h330v3H0z" fill={b} />
          </>
        )}
      </g>
      {/* windows */}
      <path d="M58 34h44v26H52q0-20 6-26zM110 34h44v26h-44zM162 34h44v26h-44zM214 34h30q14 0 22 10l12 16h-64z" fill="#0d141f" opacity=".92" />
      <path d="M60 37h38v4H58z" fill="#ffffff" opacity=".15" />
      {/* side text */}
      <text x="160" y="78" textAnchor="middle" fontFamily="var(--font-display), sans-serif" fontWeight="900" fontSize="17" letterSpacing="3" fill={style.pattern === "gold" ? b : c} stroke="#000" strokeOpacity=".35" strokeWidth=".6">
        {style.sideText}
      </text>
      {/* lights */}
      <rect x="296" y="78" width="10" height="7" rx="2" fill="#fff7d6" />
      <rect x="16" y="78" width="6" height="10" rx="2" fill="#ff3050" />
      {/* roof rack */}
      <path d="M60 26h190" stroke="#9aa4b5" strokeWidth="3" strokeLinecap="round" />
      {/* wheels */}
      {[78, 250].map((x) => (
        <g key={x}>
          <circle cx={x} cy="114" r="17" fill="#0b0d12" />
          <circle cx={x} cy="114" r="9" fill="#c9ced8" />
          <circle cx={x} cy="114" r="3" fill="#0b0d12" />
        </g>
      ))}
    </svg>
  );
}
