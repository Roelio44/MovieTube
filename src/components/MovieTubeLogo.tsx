import React from 'react';

interface MovieTubeLogoProps {
  className?: string;
  size?: number; // Size of the logo graphic
  showText?: boolean;
}

export const MovieTubeLogo: React.FC<MovieTubeLogoProps> = ({
  className = '',
  size = 120,
  showText = true,
}) => {
  return (
    <div className={`flex flex-col items-center justify-center select-none ${className}`}>
      {/* SVG Graphic */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 200 200"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="drop-shadow-[0_0_20px_rgba(239,68,68,0.35)]"
      >
        <defs>
          <linearGradient id="rdbGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="60%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#991b1b" />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Black Circular Background */}
        <circle cx="100" cy="100" r="95" fill="#000000" stroke="#1a1a1a" strokeWidth="2" />

        {/* Play Button Triangle with Film Strip Left Side */}
        <g transform="translate(15, 15)">
          {/* Main Red Triangle */}
          <path
            d="M 50,30 
               L 135,80 
               A 15,15 0 0,1 135,110 
               L 50,160 
               A 10,10 0 0,1 35,150 
               L 35,40 
               A 10,10 0 0,1 50,30 Z"
            fill="url(#rdbGradient)"
          />

          {/* Film Strip Notches on the Left edge */}
          {[48, 68, 88, 108, 128, 144].map((y) => (
            <rect
              key={y}
              x="42"
              y={y}
              width="8"
              height="8"
              rx="1.5"
              fill="#000000"
            />
          ))}

          {/* Inner Play Triangle */}
          <polygon
            points="75,75 110,95 75,115"
            fill="#FFFFFF"
          />
        </g>
      </svg>

      {/* Brand Text below */}
      {showText && (
        <div className="mt-4 text-center font-sans">
          <div className="flex items-center justify-center text-xl font-black tracking-tight">
            <span className="text-white">Code</span>
            <span className="text-red-500 ml-1.5">On The Go</span>
          </div>
          {/* Curved red accent underline */}
          <div className="mt-1 flex justify-center">
            <svg width="120" height="8" viewBox="0 0 120 8" fill="none">
              <path
                d="M 5,2 Q 60,7 115,2"
                stroke="#ef4444"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      )}
    </div>
  );
};
