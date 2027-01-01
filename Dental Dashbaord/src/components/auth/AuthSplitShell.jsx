import { Cloud, Headphones, ShieldCheck, Zap } from 'lucide-react';

const DEFAULT_BADGES = [
  { icon: ShieldCheck, line1: 'Secure', line2: '& Reliable' },
  { icon: Zap, line1: 'Fast', line2: '& Efficient' },
  { icon: Headphones, line1: 'Dedicated', line2: 'Support' },
];

export function AuthSplitShell({
  image,
  imageAlt = 'ZhanX DentalCare',
  topPill = 'ZhanX DentalCare · Multi-Branch Cloud',
  versionPill = 'SaaS Edition 2.4',
  accentTagline = 'Healthy Smiles...\nHappier Lives...',
  headline,
  headlineHighlight,
  subtitle,
  children,
}) {
  return (
    <div className="flex min-h-screen w-full flex-col bg-[#F5F9FF] lg:h-screen lg:flex-row lg:overflow-hidden">
      {/* LEFT VIBRANT HD PHOTO PANEL WITH SWEEPING C-ARC */}
      <div className="relative hidden h-full shrink-0 overflow-hidden bg-[#0F2A4D] lg:block lg:w-[49%] xl:w-[51%]">
        <img
          src={image}
          alt={imageAlt}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
          style={{
            filter: 'brightness(0.96) contrast(1.08) saturate(1.06)',
          }}
        />

        {/* Crisp deep-to-clear gradient only where text sits (keeps photo vibrant!) */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(11,32,64,0.34) 0%, rgba(11,32,64,0.04) 28%, rgba(11,32,64,0.08) 54%, rgba(6,28,61,0.78) 82%, rgba(5,22,49,0.94) 100%)',
          }}
        />

        {/* Subtle gentle curve divider */}
        <svg
          viewBox="0 0 80 900"
          preserveAspectRatio="none"
          className="pointer-events-none absolute -right-[2px] top-0 z-10 h-full w-[44px] xl:w-[56px]"
          aria-hidden="true"
        >
          <path
            d="M56,0 Q8,450 56,900 L80,900 L80,0 Z"
            fill="#F5F9FF"
          />
          <path
            d="M56,0 Q8,450 56,900"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.5"
            strokeOpacity="0.55"
          />
        </svg>

        {/* Top Floating Pills */}
        <div className="relative z-20 flex items-center justify-between pl-8 pt-6 pr-[105px] xl:pl-12 xl:pr-[130px]">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/95 px-4 py-1.5 text-[11.5px] font-bold text-[#0B1930] shadow-md backdrop-blur-md">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0EA5E9]" />
            {topPill}
          </div>
          <div className="hidden items-center gap-1.5 rounded-full border border-sky-200 bg-[#0B2D59]/80 px-3.5 py-1.5 text-[11.5px] font-bold text-white shadow-md backdrop-blur-md xl:inline-flex">
            <Cloud className="h-3.5 w-3.5 text-[#38BDF8]" />
            {versionPill}
          </div>
        </div>

        {/* Handwritten Tagline Accent */}
        <div className="pointer-events-none absolute right-[112px] top-[16%] z-20 hidden -rotate-3 text-center xl:block">
          <p className="whitespace-pre-line font-serif text-[23px] italic font-semibold leading-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
            {accentTagline}
          </p>
          <div className="mx-auto mt-1 h-0.5 w-24 rounded-full bg-[#38BDF8]" />
        </div>

        {/* Bottom-Left Bold Headline, Subtitle & Trust Badges */}
        <div className="absolute bottom-9 left-8 right-[110px] z-20 max-w-[520px] xl:left-12 xl:right-[130px]">
          <h1 className="text-[32px] xl:text-[38px] font-extrabold leading-[1.12] tracking-[-0.025em] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.35)]">
            {headline}{' '}
            {headlineHighlight && <span className="text-[#38BDF8]">{headlineHighlight}</span>}
          </h1>
          <p className="mt-3 max-w-[440px] text-[13.5px] font-medium leading-relaxed text-sky-50/95">
            {subtitle}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-5">
            {DEFAULT_BADGES.map((b) => (
              <div key={b.line1} className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-white/15 text-[#7DD3FC] backdrop-blur-md shadow-sm">
                  <b.icon className="h-[18px] w-[18px]" />
                </span>
                <div className="leading-tight">
                  <span className="block text-[11.5px] font-bold text-white">{b.line1}</span>
                  <span className="block text-[10.5px] font-medium text-sky-100/85">{b.line2}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* RIGHT CRISP SCROLLABLE FORM AREA */}
      <div className="relative flex w-full flex-1 flex-col bg-[#F5F9FF] lg:h-full lg:overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[680px] flex-1 flex-col justify-center px-5 py-6 sm:px-8 lg:px-9">
          {children}
        </div>
      </div>
    </div>
  );
}
