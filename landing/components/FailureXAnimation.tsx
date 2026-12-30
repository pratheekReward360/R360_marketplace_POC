"use client";

import React from "react";

interface FailureXAnimationProps {
  size?: number;
  className?: string;
}

export default function FailureXAnimation({ size = 120, className = "" }: FailureXAnimationProps) {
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
        @keyframes failureScaleIn {
          0% { transform: scale(0); opacity: 0; }
          60% { transform: scale(1.15); }
          100% { transform: scale(1); opacity: 1; }
        }

        @keyframes failureCircleStroke {
          0% { stroke-dashoffset: 300; }
          100% { stroke-dashoffset: 0; }
        }

        @keyframes failureXStroke {
          0% { stroke-dashoffset: 80; }
          100% { stroke-dashoffset: 0; }
        }

        @keyframes fillRed {
          0% { fill: transparent; }
          100% { fill: #F44336; }
        }

        @keyframes failureParticleBurst {
          0% { transform: scale(0); opacity: 1; }
          50% { opacity: 0.8; }
          100% { transform: scale(1.8); opacity: 0; }
        }

        .failure-animation-wrapper {
          animation: failureScaleIn 0.5s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards;
        }

        .failure-circle {
          stroke-dasharray: 300;
          stroke-dashoffset: 300;
          animation: failureCircleStroke 0.6s 0.3s cubic-bezier(0.65, 0, 0.35, 1) forwards,
                     fillRed 0.4s 0.7s ease forwards;
          fill: transparent;
        }

        .failure-x-line1 {
          stroke-dasharray: 80;
          stroke-dashoffset: 80;
          animation: failureXStroke 0.3s 0.8s cubic-bezier(0.65, 0, 0.35, 1) forwards;
        }

        .failure-x-line2 {
          stroke-dasharray: 80;
          stroke-dashoffset: 80;
          animation: failureXStroke 0.3s 0.95s cubic-bezier(0.65, 0, 0.35, 1) forwards;
        }

        .failure-particle-ring {
          animation: failureParticleBurst 0.8s 0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards;
          opacity: 0;
          transform-origin: center;
        }
      `}</style>

      {/* Particle burst ring */}
      <svg
        className="failure-particle-ring"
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
          stroke="#F44336"
          strokeWidth="2"
          strokeOpacity="0.3"
        />
        {/* Small dots around the ring */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => {
          const rad = (angle * Math.PI) / 180;
          const cx = 60 + 54 * Math.cos(rad);
          const cy = 60 + 54 * Math.sin(rad);
          return <circle key={angle} cx={cx} cy={cy} r="2.5" fill="#F44336" opacity="0.5" />;
        })}
      </svg>

      {/* Main circle + X */}
      <svg
        className="failure-animation-wrapper"
        width={size}
        height={size}
        viewBox="0 0 120 120"
        style={{ position: "relative", zIndex: 1 }}
      >
        {/* Circle */}
        <circle
          className="failure-circle"
          cx="60"
          cy="60"
          r="50"
          stroke="#F44336"
          strokeWidth="4"
          strokeLinecap="round"
        />
        {/* X mark — line 1 (top-left to bottom-right) */}
        <line
          className="failure-x-line1"
          x1="40"
          y1="40"
          x2="80"
          y2="80"
          stroke="#fff"
          strokeWidth="6"
          strokeLinecap="round"
        />
        {/* X mark — line 2 (top-right to bottom-left) */}
        <line
          className="failure-x-line2"
          x1="80"
          y1="40"
          x2="40"
          y2="80"
          stroke="#fff"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
