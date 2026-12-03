export default function Logo({ className = 'h-9 w-9', glow = false }) {
  return (
    <svg
      viewBox="0 0 44 44"
      className={className}
      role="img"
      aria-label="ZhanX DentalCare logo"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="zhanx-neon-tooth" x1="6" y1="4" x2="38" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="50%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
        <filter id="zhanx-tooth-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {glow ? (
        <>
          <circle cx="22" cy="22" r="20" fill="rgba(37, 99, 235, 0.16)" stroke="rgba(56, 189, 248, 0.35)" strokeWidth="1" />
          <path
            d="M22 10.5c-2.6-1.9-6.6-2.2-9 .3-2.5 2.6-1.9 7.1.1 10.7 1.2 2.1 1.6 4.4 1.9 7 .2 1.6.7 4.2 2.2 4.2 1.7 0 1.8-3 2.2-5 .3-1.4.8-2.6 2.6-2.6s2.3 1.2 2.6 2.6c.4 2 .5 5 2.2 5 1.5 0 2-2.6 2.2-4.2.3-2.6.7-4.9 1.9-7 2-3.6 2.6-8.1.1-10.7-2.4-2.5-6.4-2.2-9-.3z"
            fill="rgba(14, 165, 233, 0.22)"
            stroke="#38bdf8"
            strokeWidth="2.1"
            filter="url(#zhanx-tooth-glow)"
          />
          <path d="M16.5 14c1.4-.9 3.1-1 4.5-.2" stroke="#bae6fd" strokeWidth="1.6" strokeLinecap="round" />
        </>
      ) : (
        <>
          <rect width="44" height="44" rx="13" fill="url(#zhanx-neon-tooth)" />
          <path
            d="M22 11.5c-2.4-1.7-6-2-8.2.2-2.3 2.4-1.8 6.4.1 9.7 1.1 1.9 1.4 4 1.7 6.3.2 1.5.7 3.9 2 3.9 1.6 0 1.6-2.7 2-4.5.3-1.3.7-2.4 2.4-2.4s2.1 1.1 2.4 2.4c.4 1.8.4 4.5 2 4.5 1.4 0 1.8-2.4 2-3.9.3-2.3.6-4.4 1.7-6.3 1.9-3.3 2.4-7.3.1-9.7-2.2-2.2-5.8-1.9-8.2-.2z"
            fill="#ffffff"
          />
          <path
            d="M31.5 9.5l.8 1.8 1.8.8-1.8.8-.8 1.8-.8-1.8-1.8-.8 1.8-.8z"
            fill="#bae6fd"
          />
        </>
      )}
    </svg>
  );
}
