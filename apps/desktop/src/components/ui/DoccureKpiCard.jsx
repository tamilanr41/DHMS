import React from 'react';
import heroTooth from '../../assets/dental/hero-tooth.svg';
import receivedTodayTooth from '../../assets/dental/received-today-tooth.svg';
import cleaningTooth from '../../assets/dental/cleaning-tooth.svg';
import implantTooth from '../../assets/dental/implant-tooth.svg';
import revenueCoinsTooth from '../../assets/dental/revenue-coins-tooth.svg';
import whiteningTooth from '../../assets/dental/whitening-tooth.svg';

/**
 * DoccureKpiCard
 * Signature Doccure Dental KPI stat card with 3D tooth mascot illustrations:
 * - Upper-case label at top left (gray, bold, tracking-widest)
 * - Solid round circle icon button at top right (teal, amber, purple, emerald, rose, blue)
 * - 3D Dental Mascot Illustration (heroTooth, cleaningTooth, revenueCoinsTooth, etc.)
 * - Large bold number at bottom left
 * - Status / descriptor text right next to the number on the horizontal baseline
 * - Optional colored pulse / active dot
 */
export default function DoccureKpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  image,
  variant = 'teal',
  hasDot = false,
  onClick,
  className = ''
}) {
  const variants = {
    teal: {
      iconBg: 'bg-gradient-to-br from-[#0c2b63] to-[#2563eb] text-white shadow-[0_8px_22px_-4px_rgba(37,99,235,0.55)]',
      valueColor: 'text-[#061229] dark:text-white',
      subColor: 'text-[#1d4ed8] dark:text-sky-300',
      dotColor: 'bg-[#0ea5e9]',
      glow: 'from-blue-500/20 to-sky-400/5',
      accentBar: 'from-[#2563eb] to-[#38bdf8]',
      defaultMascot: heroTooth
    },
    amber: {
      iconBg: 'bg-gradient-to-br from-[#1d4ed8] to-[#0ea5e9] text-white shadow-[0_8px_22px_-4px_rgba(14,165,233,0.5)]',
      valueColor: 'text-[#061229] dark:text-white',
      subColor: 'text-[#0369a1] dark:text-sky-300',
      dotColor: 'bg-[#38bdf8]',
      glow: 'from-sky-500/20 to-blue-500/5',
      accentBar: 'from-[#0ea5e9] to-[#38bdf8]',
      defaultMascot: receivedTodayTooth
    },
    purple: {
      iconBg: 'bg-gradient-to-br from-[#061229] to-[#1d4ed8] text-white shadow-[0_8px_22px_-4px_rgba(6,18,41,0.55)]',
      valueColor: 'text-[#061229] dark:text-white',
      subColor: 'text-[#1e40af] dark:text-blue-300',
      dotColor: 'bg-[#2563eb]',
      glow: 'from-blue-600/20 to-indigo-500/5',
      accentBar: 'from-[#061229] to-[#2563eb]',
      defaultMascot: implantTooth
    },
    emerald: {
      iconBg: 'bg-gradient-to-br from-[#0284c7] to-[#06b6d4] text-white shadow-[0_8px_22px_-4px_rgba(6,182,212,0.5)]',
      valueColor: 'text-[#061229] dark:text-white',
      subColor: 'text-[#0369a1] dark:text-cyan-300',
      dotColor: 'bg-[#06b6d4]',
      glow: 'from-cyan-500/20 to-sky-400/5',
      accentBar: 'from-[#0284c7] to-[#22d3ee]',
      defaultMascot: revenueCoinsTooth
    },
    rose: {
      iconBg: 'bg-gradient-to-br from-[#1e3a8a] to-[#38bdf8] text-white shadow-[0_8px_22px_-4px_rgba(37,99,235,0.5)]',
      valueColor: 'text-[#061229] dark:text-white',
      subColor: 'text-[#1d4ed8] dark:text-sky-300',
      dotColor: 'bg-[#38bdf8]',
      glow: 'from-sky-500/20 to-blue-600/5',
      accentBar: 'from-[#1e3a8a] to-[#38bdf8]',
      defaultMascot: whiteningTooth
    },
    blue: {
      iconBg: 'bg-gradient-to-br from-[#2563eb] to-[#0ea5e9] text-white shadow-[0_8px_22px_-4px_rgba(37,99,235,0.55)]',
      valueColor: 'text-[#061229] dark:text-white',
      subColor: 'text-[#1d4ed8] dark:text-sky-300',
      dotColor: 'bg-[#0ea5e9]',
      glow: 'from-blue-500/20 to-cyan-400/5',
      accentBar: 'from-[#2563eb] to-[#0ea5e9]',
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
      className={`group relative overflow-hidden rounded-[24px] border border-blue-200/80 bg-gradient-to-br from-white via-[#f7faff] to-[#ebf3ff] p-5 shadow-[0_10px_28px_-12px_rgba(37,99,235,0.22)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_40px_-12px_rgba(37,99,235,0.34)] dark:border-blue-900/50 dark:bg-slate-900 ${onClick ? 'cursor-pointer hover:border-blue-400' : ''} ${className}`}
    >
      {/* Top Sapphire Glow Accent Bar */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${style.accentBar || 'from-[#2563eb] to-[#38bdf8]'}`}
      />
      {/* Decorative background ambient glow */}
      <div
        className={`pointer-events-none absolute -right-6 -bottom-6 h-28 w-28 rounded-full bg-gradient-to-br ${style.glow} blur-2xl transition-opacity duration-300 group-hover:scale-125 group-hover:opacity-100 opacity-60`}
        aria-hidden="true"
      />

      {/* Decorative 3D Tooth Mascot Watermark in card background */}
      {mascotImg && (
        <div className="pointer-events-none absolute right-3 bottom-2 select-none opacity-20 transition-all duration-300 group-hover:opacity-35 group-hover:scale-110 dark:opacity-15 dark:group-hover:opacity-30">
          <img
            src={mascotImg}
            alt=""
            className="h-16 w-16 object-contain drop-shadow"
            loading="lazy"
          />
        </div>
      )}

      {/* Top Header: Title and Icon Badge + Mascot */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <p className="text-[11px] font-black uppercase tracking-widest text-[#1e3a8a] dark:text-sky-200">
          {title}
        </p>

        <div className="flex items-center gap-2">
          {/* 3D Mascot thumbnail alongside icon */}
          {mascotImg && (
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-white p-1 shadow-xs transition-transform duration-300 group-hover:scale-110 dark:border-slate-700 dark:bg-slate-800/80">
              <img
                src={mascotImg}
                alt=""
                className="h-full w-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.12)]"
                loading="lazy"
              />
            </div>
          )}

          {/* Solid circular action/status icon */}
          {Icon && (
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-transform duration-300 group-hover:scale-105 ${style.iconBg}`}>
              <Icon size={20} strokeWidth={2.2} />
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Large Value & Baseline Subtitle */}
      <div className="relative z-10 mt-5 flex items-baseline gap-2.5">
        <span className={`text-3xl font-black tracking-tight ${style.valueColor}`}>
          {value ?? 0}
        </span>
        {subtitle && (
          <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${style.subColor}`}>
            {hasDot && (
              <span className={`h-2 w-2 rounded-full ${style.dotColor}`} />
            )}
            {subtitle}
          </span>
        )}
      </div>
    </article>
  );
}
