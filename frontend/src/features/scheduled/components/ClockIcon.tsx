import React from "react";

interface ClockIconProps {
  size?: number;
  className?: string;
}

export const ClockIcon: React.FC<ClockIconProps> = ({ size = 48, className = "" }) => {
  return (
    <div
      style={{ width: size, height: size }}
      className={`relative flex items-center justify-center shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-[0_4px_12px_rgba(0,0,0,0.08)]"
      >
        <circle cx="24" cy="24" r="22" className="fill-neutral-900" />
        <circle cx="24" cy="24" r="20" className="fill-white" />
        <circle cx="24" cy="24" r="19.5" className="stroke-neutral-100" strokeWidth="1" />

        {/* Hour markers */}
        <line
          x1="24"
          y1="7"
          x2="24"
          y2="10"
          stroke="#737373"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <line
          x1="24"
          y1="38"
          x2="24"
          y2="41"
          stroke="#737373"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <line
          x1="7"
          y1="24"
          x2="10"
          y2="24"
          stroke="#737373"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <line
          x1="38"
          y1="24"
          x2="41"
          y2="24"
          stroke="#737373"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* Subtle diagonal ticks */}
        <line
          x1="12"
          y1="12"
          x2="14"
          y2="14"
          stroke="#D4D4D4"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <line
          x1="36"
          y1="12"
          x2="34"
          y2="14"
          stroke="#D4D4D4"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <line
          x1="12"
          y1="36"
          x2="14"
          y2="34"
          stroke="#D4D4D4"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <line
          x1="36"
          y1="36"
          x2="34"
          y2="34"
          stroke="#D4D4D4"
          strokeWidth="1"
          strokeLinecap="round"
        />

        {/* Hour hand (pointing towards 10 o'clock) */}
        <line
          x1="24"
          y1="24"
          x2="16"
          y2="17"
          stroke="#171717"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Minute hand (pointing towards 2 o'clock) */}
        <line
          x1="24"
          y1="24"
          x2="32"
          y2="15"
          stroke="#171717"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Emerald accent second hand */}
        <line
          x1="24"
          y1="26"
          x2="24"
          y2="11"
          stroke="#10B981"
          strokeWidth="1"
          strokeLinecap="round"
        />

        {/* Center pivot */}
        <circle cx="24" cy="24" r="2.5" fill="#171717" />
        <circle cx="24" cy="24" r="1" fill="#10B981" />
      </svg>
    </div>
  );
};

export default ClockIcon;
