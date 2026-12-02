/**
 * The horizon: a planet's edge lit from behind, drawn in SVG rather than shipped as
 * a photograph. It is resolution-independent, a few KB, animatable, and ours outright
 * (the reference image's source and licence are unknown).
 *
 * Geometry is per breakpoint. On a landscape screen the rim crosses ~17% down the
 * centre column and exits bottom-right, so the headline sits on the dark disc; on a
 * portrait screen the same arc would cut diagonally through the copy, so the phone
 * scene is a shallow arc across the top instead.
 *
 * 🔴 NOTHING INSIDE AN SVG HERE IS ANIMATED BUT THE RIM'S ONE-TIME DRAW. Each scene is six stacked SVGs (the night, the
 * back glow, the disc, the front glow, the rim, the grain), and the two glows rise and breathe on their plain wrapper
 * elements (`.hz-glow` divs), which every browser fades as a layer without redrawing what is in it. Until 02-12-2026 the
 * glows were `<g>` groups animated inside one SVG with two Gaussian blurs and a full-size grain; WebKit draws SVG filters
 * on the CPU, so Safari redrew the whole blurred scene on every frame (pulse.ciphera.net's copy of this horizon measured
 * 0–1 fps at rest in WebKit). Keep it that way.
 */
import type { ReactNode } from 'react'

export type Scene = {
  id: string
  w: number
  h: number
  cx: number
  cy: number
  r: number
  /** Arc start / end, degrees, SVG convention (y down, clockwise positive). */
  t0: number
  t1: number
  /** Haze spread beyond the rim, in viewBox units. */
  spread: number
  flare: { x: number; y: number; rx: number; ry: number }
  /** Light direction for the haze mask: dark at (x1,y1), full at (x2,y2). */
  light: [number, number, number, number]
  className: string
  align: string
}

export const DESKTOP: Scene = {
  id: 'hzd',
  w: 1600,
  h: 1000,
  cx: -174,
  cy: 1780,
  r: 1900,
  t0: -86.3,
  t1: -8,
  spread: 720,
  flare: { x: 1540, y: 990, rx: 420, ry: 300 },
  light: [200, 0, 1600, 1000],
  className: 'hidden md:block',
  align: 'xMidYMin slice',
}

export const MOBILE: Scene = {
  id: 'hzm',
  w: 400,
  h: 860,
  cx: 520,
  cy: 1500,
  r: 1350,
  t0: -114,
  t1: -93.8,
  spread: 420,
  flare: { x: 420, y: 150, rx: 200, ry: 150 },
  light: [0, 300, 400, 100],
  className: 'md:hidden',
  align: 'xMidYMin slice',
}

function pt(s: Scene, deg: number) {
  const t = (deg * Math.PI) / 180
  return [s.cx + s.r * Math.cos(t), s.cy + s.r * Math.sin(t)] as const
}

function HorizonScene({ s }: { s: Scene }) {
  const [x0, y0] = pt(s, s.t0)
  const [x1, y1] = pt(s, s.t1)
  const arc = `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${s.r} ${s.r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`
  const k = s.r / (s.r + s.spread)
  const id = (n: string) => `${s.id}-${n}`
  const region = { x: -200, y: -200, width: s.w + 400, height: s.h + 400 }
  // Every layer is the same box, sliced the same way, stacked in the scene's wrapper.
  const layer = (children: ReactNode) => (
    <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${s.w} ${s.h}`} preserveAspectRatio={s.align}>
      {children}
    </svg>
  )
  // The light both glows are masked by. Each glow's SVG carries its own copy under its own ids (ids are document-wide).
  const mask = (n: string) => (
    <>
      <linearGradient id={id(`${n}-light`)} gradientUnits="userSpaceOnUse" x1={s.light[0]} y1={s.light[1]} x2={s.light[2]} y2={s.light[3]}>
        <stop offset="0" stopColor="#fff" stopOpacity="0.06" />
        <stop offset="0.45" stopColor="#fff" stopOpacity="0.28" />
        <stop offset="0.75" stopColor="#fff" stopOpacity="0.72" />
        <stop offset="1" stopColor="#fff" stopOpacity="1" />
      </linearGradient>
      {/* User-space region: the default (path bbox ±10%) clips a short arc's blurred glow into a hard band. */}
      <mask id={id(n)} maskUnits="userSpaceOnUse" {...region}>
        <rect width={s.w} height={s.h} fill={`url(#${id(`${n}-light`)})`} />
      </mask>
    </>
  )

  return (
    <div aria-hidden="true" data-horizon-scene={s.id} className={`absolute inset-0 ${s.className}`}>
      {/* The night behind everything. */}
      {layer(<rect width={s.w} height={s.h} fill="#0a0a0a" />)}

      {/* The back glow: the haze and the flare. Rises and breathes as one layer. */}
      <div className="hz-glow absolute inset-0">
        {layer(
          <>
            <defs>
              <radialGradient id={id('haze')} gradientUnits="userSpaceOnUse" cx={s.cx} cy={s.cy} r={s.r + s.spread}>
                <stop offset={k} stopColor="#FD5E0F" stopOpacity="0.62" />
                <stop offset={k + (1 - k) * 0.12} stopColor="#E54E00" stopOpacity="0.34" />
                <stop offset={k + (1 - k) * 0.45} stopColor="#7A2300" stopOpacity="0.1" />
                <stop offset="1" stopColor="#3A1000" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={id('flare')} cx="50%" cy="50%" r="50%">
                <stop offset="0" stopColor="#FFC58F" stopOpacity="0.55" />
                <stop offset="0.5" stopColor="#FD5E0F" stopOpacity="0.18" />
                <stop offset="1" stopColor="#FD5E0F" stopOpacity="0" />
              </radialGradient>
              {mask('mask-back')}
            </defs>
            <circle cx={s.cx} cy={s.cy} r={s.r + s.spread} fill={`url(#${id('haze')})`} mask={`url(#${id('mask-back')})`} />
            <ellipse cx={s.flare.x} cy={s.flare.y} rx={s.flare.rx} ry={s.flare.ry} fill={`url(#${id('flare')})`} />
          </>,
        )}
      </div>

      {/* The planet's dark disc. Still. */}
      {layer(
        <>
          <defs>
            <radialGradient id={id('disc')} gradientUnits="userSpaceOnUse" cx={s.cx} cy={s.cy} r={s.r}>
              <stop offset="0" stopColor="#040404" />
              <stop offset="0.9" stopColor="#060606" />
              <stop offset="0.975" stopColor="#0B0806" />
              <stop offset="1" stopColor="#1C0D05" />
            </radialGradient>
          </defs>
          <circle cx={s.cx} cy={s.cy} r={s.r} fill={`url(#${id('disc')})`} />
        </>,
      )}

      {/* The front glow: the blurred light along the rim. Rises and breathes as one layer. */}
      <div className="hz-glow absolute inset-0">
        {layer(
          <>
            <defs>
              {mask('mask-front')}
              <clipPath id={id('inside')}>
                <circle cx={s.cx} cy={s.cy} r={s.r} />
              </clipPath>
              <filter id={id('b1')} filterUnits="userSpaceOnUse" {...region}>
                <feGaussianBlur stdDeviation="9" />
              </filter>
              <filter id={id('b2')} filterUnits="userSpaceOnUse" {...region}>
                <feGaussianBlur stdDeviation="36" />
              </filter>
            </defs>
            <path d={arc} fill="none" stroke="#FD7A2F" strokeOpacity="0.32" strokeWidth="70" filter={`url(#${id('b2')})`} mask={`url(#${id('mask-front')})`} />
            <path d={arc} fill="none" stroke="#FD7A2F" strokeOpacity="0.55" strokeWidth="14" filter={`url(#${id('b1')})`} mask={`url(#${id('mask-front')})`} />
            <g clipPath={`url(#${id('inside')})`}>
              <path d={arc} fill="none" stroke="#FD5E0F" strokeOpacity="0.2" strokeWidth="46" filter={`url(#${id('b1')})`} mask={`url(#${id('mask-front')})`} />
            </g>
          </>,
        )}
      </div>

      {/* The rim: drawn once, in an SVG of its own so its draw repaints nothing blurred. */}
      {layer(
        <>
          <defs>
            <linearGradient id={id('rim')} gradientUnits="userSpaceOnUse" x1={x0} y1={y0} x2={x1} y2={y1}>
              <stop offset="0" stopColor="#8A2A00" stopOpacity="0.2" />
              <stop offset="0.5" stopColor="#C2410C" stopOpacity="0.5" />
              <stop offset="0.72" stopColor="#FD5E0F" stopOpacity="0.9" />
              <stop offset="0.88" stopColor="#FFB36B" />
              <stop offset="1" stopColor="#FFF1E0" />
            </linearGradient>
          </defs>
          <path className="hz-rim" d={arc} pathLength={1} fill="none" stroke={`url(#${id('rim')})`} strokeWidth="2.2" strokeLinecap="round" />
        </>,
      )}

      {/* The grain over everything. Still. */}
      {layer(
        <>
          <defs>
            <filter id={id('grain')}>
              <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
              <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.9 0" />
            </filter>
          </defs>
          <rect width={s.w} height={s.h} filter={`url(#${id('grain')})`} opacity="0.045" />
        </>,
      )}
    </div>
  )
}

export function Horizon() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      <HorizonScene s={DESKTOP} />
      <HorizonScene s={MOBILE} />
    </div>
  )
}
