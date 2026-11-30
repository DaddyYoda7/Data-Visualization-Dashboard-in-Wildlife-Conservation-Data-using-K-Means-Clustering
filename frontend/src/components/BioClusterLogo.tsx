import React from "react";

export function BioClusterLogo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="BioCluster mark"
    >
      <path
        d="M6.5 20.5C6.5 11.5 12 7 20.5 7C20.5 15 16 20.5 6.5 20.5Z"
        stroke="#A3BD7A"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M6.5 20.5L15 12" stroke="#E9E9D7" strokeOpacity="0.6" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="19.5" cy="19.5" r="2.5" fill="#EA8C42" />
    </svg>
  );
}
