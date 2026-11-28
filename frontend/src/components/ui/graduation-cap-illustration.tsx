import React from 'react';

interface GraduationCapIllustrationProps {
  className?: string;
  size?: number;
}

/**
 * GraduationCapIllustration renders a modern, academic vector illustration
 * of a graduation mortarboard cap, golden tassel, and diploma certificate scroll.
 * Styled to match the clean educational reference aesthetic (Image 2).
 */
export function GraduationCapIllustration({
  className = '',
  size = 140,
}: GraduationCapIllustrationProps) {
  return (
    <div
      className={`relative flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* Soft warm radial halo */}
      <div
        className="absolute inset-0 rounded-full blur-xl opacity-60 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(254, 243, 199, 0.9) 0%, rgba(253, 230, 138, 0.4) 60%, transparent 100%)',
        }}
      />

      <svg
        width={size}
        height={size}
        viewBox="0 0 240 240"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative drop-shadow-md"
      >
        <defs>
          {/* Cap Cap Gradients */}
          <linearGradient
            id="capTopGrad"
            x1="20"
            y1="50"
            x2="220"
            y2="100"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="50%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#020617" />
          </linearGradient>

          <linearGradient
            id="capBaseGrad"
            x1="60"
            y1="90"
            x2="180"
            y2="135"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#090d16" />
          </linearGradient>

          {/* Gold Tassel Gradients */}
          <linearGradient
            id="goldGrad"
            x1="120"
            y1="75"
            x2="195"
            y2="145"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="35%" stopColor="#eab308" />
            <stop offset="100%" stopColor="#ca8a04" />
          </linearGradient>

          {/* Diploma Scroll Gradients */}
          <linearGradient
            id="diplomaGrad"
            x1="40"
            y1="110"
            x2="170"
            y2="145"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#fdfbf7" />
            <stop offset="50%" stopColor="#f8f4eb" />
            <stop offset="100%" stopColor="#ece4d4" />
          </linearGradient>

          {/* Red Ribbon Seal Gradients */}
          <linearGradient
            id="sealGrad"
            x1="85"
            y1="120"
            x2="105"
            y2="145"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#f87171" />
            <stop offset="50%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#991b1b" />
          </linearGradient>

          <filter
            id="subtleShadow"
            x="-10%"
            y="-10%"
            width="120%"
            height="130%"
            filterUnits="userSpaceOnUse"
          >
            <feDropShadow dx="0" dy="4" stdDeviation="6" floodOpacity="0.12" floodColor="#0f172a" />
          </filter>
        </defs>

        {/* 1. Diploma Scroll (Behind Cap) */}
        <g filter="url(#subtleShadow)">
          {/* Main rolled parchment cylinder */}
          <rect
            x="48"
            y="112"
            width="128"
            height="34"
            rx="17"
            transform="rotate(-14 112 129)"
            fill="url(#diplomaGrad)"
            stroke="#e2d8c3"
            strokeWidth="1.5"
          />

          {/* Rolled spiral edge on the left/lower tip */}
          <ellipse
            cx="49"
            cy="143"
            rx="10"
            ry="16"
            transform="rotate(-14 49 143)"
            fill="#e8ded0"
            stroke="#d4c6b1"
            strokeWidth="1.2"
          />
          <ellipse cx="49" cy="143" rx="5" ry="8" transform="rotate(-14 49 143)" fill="#d8cbba" />

          {/* Red Ribbon Tails */}
          <path d="M86 138L78 165L87 159L96 165L92 137Z" fill="url(#sealGrad)" />
          <path d="M96 136L102 166L93 160L85 164L93 135Z" fill="#b91c1c" opacity="0.85" />

          {/* Ribbon Tie Band */}
          <rect
            x="90"
            y="110"
            width="10"
            height="36"
            transform="rotate(-14 95 128)"
            fill="#ef4444"
          />

          {/* Gold / Red Scalloped Medallion Seal */}
          <circle cx="95" cy="133" r="14" fill="#f59e0b" />
          <circle cx="95" cy="133" r="12" fill="#ef4444" stroke="#fbbf24" strokeWidth="1.5" />
          <circle cx="95" cy="133" r="7" fill="#f59e0b" opacity="0.9" />
        </g>

        {/* 2. Mortarboard Cap Skull / Headband */}
        <g filter="url(#subtleShadow)">
          <path
            d="M80 84C80 84 80 126 120 134C160 126 160 84 160 84L120 98L80 84Z"
            fill="url(#capBaseGrad)"
          />
          {/* Inner rim shade */}
          <path d="M88 88C95 116 145 116 152 88L120 98L88 88Z" fill="#090d16" opacity="0.4" />
        </g>

        {/* 3. Mortarboard Diamond Top */}
        <g filter="url(#subtleShadow)">
          <polygon
            points="120,44 218,78 120,110 22,78"
            fill="url(#capTopGrad)"
            stroke="#334155"
            strokeWidth="1"
          />
          {/* Top highlight facet */}
          <polygon points="120,45 215,78 120,77 26,78" fill="#ffffff" fillOpacity="0.06" />
        </g>

        {/* 4. Golden Center Button & Silky Tassel */}
        {/* Tassel cord running from center button */}
        <path
          d="M120 74 C 138 74, 155 82, 172 96 C 182 104, 186 116, 186 126"
          stroke="url(#goldGrad)"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />

        {/* Center button */}
        <circle cx="120" cy="74" r="5" fill="#facc15" stroke="#ca8a04" strokeWidth="1" />
        <circle cx="119" cy="73" r="2" fill="#fef08a" />

        {/* Tassel Band / Ring */}
        <rect x="183" y="124" width="7" height="4" rx="1.5" fill="#ca8a04" />

        {/* Hanging Tassel Head & Brush */}
        <path
          d="M184 128 C 182 134, 180 148, 182 158 C 184 160, 189 160, 191 158 C 193 148, 191 134, 189 128 Z"
          fill="url(#goldGrad)"
          stroke="#ca8a04"
          strokeWidth="0.8"
        />

        {/* Tassel fine brush lines */}
        <path d="M184.5 140L184.5 156" stroke="#fef08a" strokeWidth="0.7" opacity="0.8" />
        <path d="M186.5 138L186.5 157" stroke="#fef08a" strokeWidth="0.7" opacity="0.9" />
        <path d="M188.5 140L188.5 156" stroke="#fef08a" strokeWidth="0.7" opacity="0.8" />
      </svg>
    </div>
  );
}
