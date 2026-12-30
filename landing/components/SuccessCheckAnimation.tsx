"use client";

import React from "react";

interface SuccessCheckAnimationProps {
  size?: number;
  className?: string;
}

export default function SuccessCheckAnimation({
  size = 120,
  className = "",
}: SuccessCheckAnimationProps) {
  return (
    <div
      className={className}
      style={{
        width: size,
        height: size,
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <style>{`
        @keyframes scaleIn {
          0% { transform: scale(0); opacity: 0; }
          60% { transform: scale(1.15); }
          100% { transform: scale(1); opacity: 1; }
        }

        @keyframes circleStroke {
          0% { stroke-dashoffset: 300; }
          100% { stroke-dashoffset: 0; }
        }

        @keyframes checkStroke {
          0% { stroke-dashoffset: 80; }
          100% { stroke-dashoffset: 0; }
        }

        @keyframes fillGreen {
          0% { fill: transparent; }
          100% { fill: #4CAF50; }
        }

        @keyframes particleBurst {
          0% { transform: scale(0); opacity: 1; }
          50% { opacity: 0.8; }
          100% { transform: scale(1.8); opacity: 0; }
        }

        .success-animation-wrapper {
          animation: scaleIn 0.5s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards;
        }

        .success-circle {
          stroke-dasharray: 300;
          stroke-dashoffset: 300;
          animation: circleStroke 0.6s 0.3s cubic-bezier(0.65, 0, 0.35, 1) forwards,
                     fillGreen 0.4s 0.7s ease forwards;
          fill: transparent;
        }

        .success-check {
          stroke-dasharray: 80;
          stroke-dashoffset: 80;
          animation: checkStroke 0.4s 0.8s cubic-bezier(0.65, 0, 0.35, 1) forwards;
        }

        .success-particle-ring {
          animation: particleBurst 0.8s 0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards;
          opacity: 0;
          transform-origin: center;
        }
      `}</style>

      {/* Particle burst ring */}
      <svg
        className="success-particle-ring"
        width={size}
        height={size}
        viewBox="0 0 120 120"
        style={{ position: "absolute", top: 0, left: 0 }}
      >
        <circle
          cx="60"
          cy="60"
          r="54"
          fill="none"
          stroke="#4CAF50"
          strokeWidth="2"
          strokeOpacity="0.3"
        />
        {/* Small dots around the ring */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => {
          const rad = (angle * Math.PI) / 180;
          const cx = 60 + 54 * Math.cos(rad);
          const cy = 60 + 54 * Math.sin(rad);
          return <circle key={angle} cx={cx} cy={cy} r="2.5" fill="#4CAF50" opacity="0.5" />;
        })}
      </svg>

      {/* Main circle + check */}
      <svg
        className="success-animation-wrapper"
        width={size}
        height={size}
        viewBox="0 0 120 120"
        style={{ position: "relative", zIndex: 1 }}
      >
        {/* Circle */}
        <circle
          className="success-circle"
          cx="60"
          cy="60"
          r="50"
          stroke="#4CAF50"
          strokeWidth="4"
          strokeLinecap="round"
        />
        {/* Checkmark */}
        <polyline
          className="success-check"
          points="38,62 52,76 82,46"
          fill="none"
          stroke="#fff"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
