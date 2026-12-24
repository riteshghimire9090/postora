'use client';

export const Logo = () => (
  <div className="mt-[6px] flex items-center gap-[10px] wide:w-full wide:px-[8px]">
    <svg width="44" height="44" viewBox="0 0 64 64" role="img" aria-label="Postora" className="shrink-0">
      <rect width="64" height="64" rx="14" fill="#0D1B2A"/><rect x="16" y="13" width="8" height="38" rx="4" fill="#EEF1F0"/><circle cx="36" cy="27" r="11" fill="none" stroke="#EEF1F0" strokeWidth="6"/><path d="M36 21v6l4 3" fill="none" stroke="#D7A55C" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="0.5" y="0.5" width="63" height="63" rx="13.5" fill="none" stroke="#EEF1F0" strokeOpacity="0.25" />
    </svg>
    <span className="hidden wide:block text-[21px] font-[700] -tracking-[0.4px]" aria-hidden="true">
      Postora
    </span>
  </div>
);
