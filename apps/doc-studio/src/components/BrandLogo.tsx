interface BrandLogoProps {
  size?: number;
}

export function BrandLogo({ size = 24 }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ flexShrink: 0, display: "block" }}
    >
      <defs>
        <linearGradient id="mro-grad" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2563eb" />
          <stop offset="55%" stopColor="#4f46e5" />
          <stop offset="100%" stopColor="#0ea5e9" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="29" height="29" rx="8" fill="url(#mro-grad)" />
      <path
        d="M8.5 22.5V9.5H11.8L16 16.4L20.2 9.5H23.5V22.5H20.4V14.6L16.7 20.6H15.3L11.6 14.6V22.5H8.5Z"
        fill="#ffffff"
      />
      <circle cx="25.5" cy="7.5" r="2.2" fill="#38bdf8" />
    </svg>
  );
}
