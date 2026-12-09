import { useEffect, useState } from 'react';
import splashExactBg from '../../assets/backgrounds/splash-exact-hd.jpg';

/**
 * ZhaWaterLoader
 * Full-screen ZhanX DentalCare splash & loading experience using the exact
 * clean HD sapphire dental backdrop + live animated Tamil letter "ழ" water-fill,
 * ZhanX DentalCare branding, glowing progress bar, Tamil/English status, and 4 milestones.
 */
export default function ZhaWaterLoader({
  progress = 0,
  statusText = 'Verifying security & clinic license…',
  tamilStatusText = 'பாதுகாப்பை சரிபார்க்கிறது…',
  compact = false,
  showPercentage = true,
  autoAnimate = false
}) {
  const [internalProgress, setInternalProgress] = useState(progress);

  useEffect(() => {
    if (!autoAnimate) {
      setInternalProgress(progress);
      return;
    }
    let p = 15;
    const interval = setInterval(() => {
      p = (p + 2.5) % 100;
      setInternalProgress(p);
    }, 60);
    return () => clearInterval(interval);
  }, [autoAnimate, progress]);

  const effectiveProgress = autoAnimate ? internalProgress : progress;
  const clampedProgress = Math.min(100, Math.max(0, effectiveProgress));

  const emptyY = 198;
  const fullY = 34;
  const waveY = emptyY - (clampedProgress / 100) * (emptyY - fullY);

  return (
    <div className="relative flex w-full flex-col items-center justify-center select-none px-4">
      <style>{`
        @keyframes zhaWaveFront {
          0% { transform: translateX(0); }
          100% { transform: translateX(-120px); }
        }
        @keyframes zhaWaveBack {
          0% { transform: translateX(-120px); }
          100% { transform: translateX(0); }
        }
        @keyframes zhaFloatGlow {
          0%, 100% { transform: translateY(0px); filter: drop-shadow(0 0 12px rgba(56, 189, 248, 0.55)); }
          50% { transform: translateY(-4px); filter: drop-shadow(0 0 18px rgba(125, 211, 252, 0.75)); }
        }
        .animate-zha-wave-front { animation: zhaWaveFront 3.6s linear infinite; }
        .animate-zha-wave-back { animation: zhaWaveBack 5s linear infinite; }
        .animate-zha-float { animation: zhaFloatGlow 3.2s ease-in-out infinite; }
      `}</style>

      {/* Exact Clean Reference Splash Background */}
      {!compact && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden bg-[#020817]">
          <img
            src={splashExactBg}
            alt=""
            className="h-full w-full object-cover object-center"
          />
        </div>
      )}

      <div className="relative z-10 flex flex-col items-center justify-center">
        {/* Live Animated 3D Glowing Tamil Letter "ழ" with Liquid Wave Fill */}
        <div className={`relative flex items-center justify-center ${compact ? '' : 'mt-8 sm:mt-10'}`}>
          <svg
            viewBox="0 0 240 230"
            className={`${compact ? 'h-36 w-36' : 'h-44 w-48 sm:h-52 sm:w-56'} animate-zha-float`}
            aria-label="ZhanX Tamil letter ழ water loader"
          >
            <defs>
              <clipPath id="zha-water-clip">
                <text
                  x="120"
                  y="168"
                  textAnchor="middle"
                  fontSize="162"
                  fontWeight="900"
                  fontFamily="'Nirmala UI', 'Latha', 'Tamil Sangam MN', 'Mukta Malar', system-ui, sans-serif"
                >
                  ழ
                </text>
              </clipPath>

              <linearGradient id="zha-water-front-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#e0f2fe" stopOpacity="1" />
                <stop offset="30%" stopColor="#38bdf8" stopOpacity="1" />
                <stop offset="75%" stopColor="#2563eb" stopOpacity="1" />
                <stop offset="100%" stopColor="#1e3a8a" stopOpacity="1" />
              </linearGradient>

              <linearGradient id="zha-water-back-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.72" />
                <stop offset="65%" stopColor="#1d4ed8" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#0f172a" stopOpacity="0.95" />
              </linearGradient>

              <linearGradient id="zha-neon-rim" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="45%" stopColor="#7dd3fc" />
                <stop offset="100%" stopColor="#2563eb" />
              </linearGradient>

              <filter id="zha-glow-filter" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* 3D Extruded Depth Shadow */}
            <text
              x="122"
              y="171"
              textAnchor="middle"
              fontSize="162"
              fontWeight="900"
              fontFamily="'Nirmala UI', 'Latha', 'Tamil Sangam MN', 'Mukta Malar', system-ui, sans-serif"
              fill="#020c24"
              opacity="0.9"
            >
              ழ
            </text>

            {/* Crisp High-Contrast ழ Base */}
            <text
              x="120"
              y="168"
              textAnchor="middle"
              fontSize="162"
              fontWeight="900"
              fontFamily="'Nirmala UI', 'Latha', 'Tamil Sangam MN', 'Mukta Malar', system-ui, sans-serif"
              fill="rgba(8, 32, 74, 0.72)"
              stroke="#bae6fd"
              strokeWidth="2.2"
              strokeLinejoin="round"
            >
              ழ
            </text>

            {/* Clipped Liquid Water Wave Filling Inside ழ */}
            <g clipPath="url(#zha-water-clip)">
              <g
                style={{
                  transform: `translateY(${waveY}px)`,
                  transition: 'transform 0.45s cubic-bezier(0.2, 0.8, 0.25, 1)'
                }}
              >
                <path
                  d="M-120,0 C-60,11 0,-11 60,0 C120,11 180,-11 240,0 C300,11 360,-11 420,0 C480,11 540,-11 600,0 L600,280 L-120,280 Z"
                  fill="url(#zha-water-back-grad)"
                  className="animate-zha-wave-back"
                />
                <path
                  d="M-120,0 C-60,-9 0,9 60,0 C120,-9 180,9 240,0 C300,-9 360,9 420,0 C480,-9 540,9 600,0 L600,280 L-120,280 Z"
                  fill="url(#zha-water-front-grad)"
                  className="animate-zha-wave-front"
                />
                <path
                  d="M-120,0 C-60,-9 0,9 60,0 C120,-9 180,9 240,0 C300,-9 360,9 420,0 C480,-9 540,9 600,0"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="2"
                  className="animate-zha-wave-front"
                />
              </g>
            </g>

            {/* Razor-Sharp Icy Rim on ழ (No SVG blur so text stays crystal clear) */}
            <text
              x="120"
              y="168"
              textAnchor="middle"
              fontSize="162"
              fontWeight="900"
              fontFamily="'Nirmala UI', 'Latha', 'Tamil Sangam MN', 'Mukta Malar', system-ui, sans-serif"
              fill="none"
              stroke="url(#zha-neon-rim)"
              strokeWidth="2"
              strokeLinejoin="round"
            >
              ழ
            </text>
          </svg>
        </div>

        {/* Brand Heading */}
        {!compact && (
          <div className="mt-2 text-center">
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
              ZhanX <span className="text-sky-400 drop-shadow-[0_0_18px_rgba(56,189,248,0.75)]">DentalCare</span>
            </h1>
            <div className="mt-1.5 flex items-center justify-center gap-3">
              <span className="h-px w-12 bg-sky-300/45" />
              <p className="text-xs sm:text-sm font-semibold tracking-wide text-sky-100">
                Smart Dental Clinic Solution
              </p>
              <span className="h-px w-12 bg-sky-300/45" />
            </div>
          </div>
        )}

        {/* Compact Glowing Progress Bar with Leading Flare + % */}
        <div className="mt-4 flex items-center gap-2.5">
          <div className={`${compact ? 'w-36 h-2' : 'w-44 sm:w-56 h-2.5'} relative overflow-hidden rounded-full border border-sky-300/50 bg-[#051026]/85 p-0.5 shadow-[0_0_16px_rgba(56,189,248,0.28)]`}>
            <div
              className="relative h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-white shadow-[0_0_16px_rgba(56,189,248,0.95)] transition-all duration-300 ease-out"
              style={{ width: `${clampedProgress}%` }}
            >
              <span className="absolute right-0 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-white blur-[2px] shadow-[0_0_10px_#ffffff]" />
            </div>
          </div>
          {showPercentage && (
            <span className="font-mono text-base sm:text-lg font-black text-white drop-shadow-[0_0_12px_rgba(56,189,248,0.8)]">
              {Math.round(clampedProgress)}%
            </span>
          )}
        </div>

        {/* Tamil & English Status */}
        <div className="mt-2.5 text-center">
          <p className="text-sm sm:text-base font-bold text-white drop-shadow">{tamilStatusText}</p>
          <p className="mt-0.5 text-xs sm:text-sm font-medium text-sky-200">{statusText}</p>
        </div>
      </div>
    </div>
  );
}
