import React from 'react';
import { ChevronRight } from 'lucide-react';
import heroTooth from '../../assets/dental/hero-tooth.svg';
import receivedTodayTooth from '../../assets/dental/received-today-tooth.svg';
import cleaningTooth from '../../assets/dental/cleaning-tooth.svg';
import implantTooth from '../../assets/dental/implant-tooth.svg';
import revenueCoinsTooth from '../../assets/dental/revenue-coins-tooth.svg';
import whiteningTooth from '../../assets/dental/whitening-tooth.svg';

/**
 * DoccureKpiCard
 * Unique ZhanX Sapphire Wavy Glass KPI Card:
 * - True organic wavy glass SVG body (no straight rectangular box)
 * - Glossy 3D sapphire icon square at top-left (with optional badge count)
 * - Full untruncated Title & Caption + '>' pill at top-right
 * - Large dark value + single-line status/action link on bottom-left
 * - Seamlessly blended 3D illustration on bottom-right (zero white square box)
 */
export default function DoccureKpiCard({
  title,
  caption,
  value,
  subtitle,
  icon: Icon,
  image,
  badgeCount,
  variant = 'teal',
  hasDot = false,
  onClick,
  className = ''
}) {
  const variants = {
    teal: {
      iconBg: 'bg-gradient-to-br from-[#38bdf8] via-[#2563eb] to-[#1e40af]',
      subColor: 'text-[#059669] dark:text-emerald-400',
      dotColor: 'bg-[#10b981]',
      defaultMascot: heroTooth
    },
    amber: {
      iconBg: 'bg-gradient-to-br from-[#38bdf8] via-[#0ea5e9] to-[#1d4ed8]',
      subColor: 'text-[#059669] dark:text-emerald-400',
      dotColor: 'bg-[#10b981]',
      defaultMascot: receivedTodayTooth
    },
    purple: {
      iconBg: 'bg-gradient-to-br from-[#2563eb] via-[#1d4ed8] to-[#0f4ec6]',
      subColor: 'text-[#059669] dark:text-emerald-400',
      dotColor: 'bg-[#10b981]',
      defaultMascot: implantTooth
    },
    emerald: {
      iconBg: 'bg-gradient-to-br from-[#38bdf8] via-[#2563eb] to-[#1e3a8a]',
      subColor: 'text-[#059669] dark:text-emerald-400',
      dotColor: 'bg-[#10b981]',
      defaultMascot: revenueCoinsTooth
    },
    rose: {
      iconBg: 'bg-gradient-to-br from-[#38bdf8] via-[#2563eb] to-[#1e40af]',
      subColor: 'text-[#1d4ed8] dark:text-sky-300',
      dotColor: 'bg-[#2563eb]',
      defaultMascot: whiteningTooth
    },
    blue: {
      iconBg: 'bg-gradient-to-br from-[#38bdf8] via-[#2563eb] to-[#1e40af]',
      subColor: 'text-[#1d4ed8] dark:text-sky-300',
      dotColor: 'bg-[#2563eb]',
      defaultMascot: cleaningTooth
    }
  };

  const style = variants[variant] || variants.teal;
  const mascotImg = image !== undefined ? image : style.defaultMascot;

  return (
    <article
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick(e);
              }
            }
          : undefined
      }
      className={`group relative p-4 sm:p-5 transition-all duration-300 hover:-translate-y-1.5 drop-shadow-[0_12px_24px_rgba(37,99,235,0.16)] hover:drop-shadow-[0_20px_32px_rgba(14,165,233,0.28)] ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {/* True Organic Wavy Icy-Blue Glass Card Shape */}
      <svg
        aria-hidden="true"
        viewBox="0 0 340 200"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="kpi-body-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="55%" stopColor="#f3f9ff" />
            <stop offset="100%" stopColor="#dceeff" />
          </linearGradient>
          <linearGradient id="kpi-wave-stroke" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#7dd3fc" />
            <stop offset="50%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#0ea5e9" />
          </linearGradient>
          <linearGradient id="kpi-corner-accent" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.92" />
          </linearGradient>
          <clipPath id="kpi-wave-clip">
            <path d="M0,26 C0,10 14,4 32,8 C95,22 175,2 245,8 C288,12 318,0 332,12 C338,17 340,24 340,34 L340,168 C340,186 326,198 308,194 C240,180 155,198 85,192 C38,188 12,198 4,186 C0,180 0,170 0,160 Z" />
          </clipPath>
        </defs>

        <g clipPath="url(#kpi-wave-clip)">
          <rect x="0" y="0" width="340" height="200" fill="url(#kpi-body-grad)" />
          {/* Bottom-right glossy sapphire corner wave */}
          <path d="M180,200 C245,190 292,162 340,118 L340,200 Z" fill="url(#kpi-corner-accent)" />
          {/* Subtle top-left icy sheen */}
          <path d="M0,0 L190,0 C125,22 55,16 0,34 Z" fill="#bae6fd" fillOpacity="0.22" />
        </g>

        {/* Glossy outer wavy border */}
        <path
          d="M0,26 C0,10 14,4 32,8 C95,22 175,2 245,8 C288,12 318,0 332,12 C338,17 340,24 340,34 L340,168 C340,186 326,198 308,194 C240,180 155,198 85,192 C38,188 12,198 4,186 C0,180 0,170 0,160 Z"
          fill="none"
          stroke="url(#kpi-wave-stroke)"
          strokeWidth="2.4"
        />
      </svg>

      {/* Top Row: Compact Glossy Icon Box + Full Untruncated Title/Caption + '>' Pill */}
      <div className="relative z-10 flex items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2.5 min-w-0">
          {Icon && (
            <div className="relative shrink-0">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/70 text-white shadow-[0_6px_16px_-3px_rgba(37,99,235,0.55),inset_0_2px_4px_rgba(255,255,255,0.45)] transition-transform duration-300 group-hover:scale-105 ${style.iconBg}`}
              >
                <Icon size={19} strokeWidth={2.2} />
              </div>
              {badgeCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-rose-500 px-1 text-[9.5px] font-black text-white ring-2 ring-white shadow">
                  {badgeCount}
                </span>
              )}
            </div>
          )}

          <div className="min-w-0">
            <h3 className="text-[13.5px] font-black leading-tight tracking-tight text-[#061229] whitespace-nowrap">
              {title}
            </h3>
            {caption && (
              <p className="mt-0.5 text-[11px] font-semibold leading-tight text-slate-600 whitespace-nowrap">
                {caption}
              </p>
            )}
          </div>
        </div>

        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-sky-200 bg-white text-[#2563eb] shadow-xs transition-transform duration-200 group-hover:translate-x-0.5 group-hover:border-[#2563eb]">
          <ChevronRight size={14} strokeWidth={2.6} />
        </span>
      </div>

      {/* Bottom Row: Large Value & 1-Line Action Left + Seamless 3D Illustration Right */}
      <div className="relative z-10 mt-3.5 flex items-end justify-between gap-1.5 min-h-[76px] pb-1">
        <div className="min-w-0 pb-1">
          <p className="text-2xl sm:text-[27px] font-black leading-none tracking-tight text-[#061229]">
            {value ?? 0}
          </p>
          {subtitle && (
            <p className={`mt-2 inline-flex items-center gap-1.5 text-[11.5px] font-extrabold whitespace-nowrap ${style.subColor}`}>
              {hasDot && <span className={`h-2 w-2 shrink-0 rounded-full ${style.dotColor}`} />}
              <span>{subtitle}</span>
            </p>
          )}
        </div>

        {mascotImg && (
          <div className="relative -mb-1 -mr-1 flex h-20 w-24 shrink-0 items-end justify-end">
            <img
              src={mascotImg}
              alt=""
              className="h-full w-full object-contain object-bottom brightness-[1.06] contrast-[1.08] mix-blend-multiply transition-transform duration-300 group-hover:scale-110 select-none"
              style={{
                maskImage: 'radial-gradient(ellipse at center, black 54%, transparent 80%)',
                WebkitMaskImage: 'radial-gradient(ellipse at center, black 54%, transparent 80%)'
              }}
              loading="lazy"
            />
          </div>
        )}
      </div>
    </article>
  );
}
