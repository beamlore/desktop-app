interface LogoProps {
  size?: number;
  className?: string;
}

export function Logo({ size = 24, className }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <path
        d="M8 6h10c3.314 0 6 2.686 6 6 0 2.21-1.194 4.14-2.973 5.18C22.82 18.074 24 19.95 24 22c0 3.314-2.686 6-6 6H8V6z"
        fill="currentColor"
        opacity="0.9"
      />
      <path
        d="M12 10h5c1.105 0 2 .895 2 2s-.895 2-2 2h-5v-4z"
        fill="#18181b"
      />
      <path
        d="M12 18h6c1.105 0 2 .895 2 2s-.895 2-2 2h-6v-4z"
        fill="#18181b"
      />
      <path
        d="M2 10h4M2 16h3M2 22h4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.6"
      />
    </svg>
  );
}
