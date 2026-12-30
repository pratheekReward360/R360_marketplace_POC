"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useContent } from "@/Provider/ContentProvider";

interface SwipeToRedeemProps {
  onRedeem: () => boolean | Promise<boolean>;
  disabled?: boolean;
  className?: string;
}

const SwipeToRedeem: React.FC<SwipeToRedeemProps> = ({ onRedeem, disabled = false, className }) => {
  const { t } = useContent();
  const [isDragging, setIsDragging] = useState(false);
  const [dragPosition, setDragPosition] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const isRedeemingRef = useRef(false);
  const thumbRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleStart = (clientX: number) => {
    if (disabled || isProcessing) return;
    setIsDragging(true);
  };

  const handleMove = async (clientX: number) => {
    if (!isDragging || disabled || isProcessing || !containerRef.current || !thumbRef.current)
      return;

    const container = containerRef.current;
    const thumb = thumbRef.current;
    const containerRect = container.getBoundingClientRect();
    const thumbWidth = thumb.offsetWidth;
    const maxPosition = containerRect.width - thumbWidth;

    const newPosition = Math.max(
      0,
      Math.min(maxPosition, clientX - containerRect.left - thumbWidth / 2)
    );
    setDragPosition(newPosition);

    // Check if slider is completed (85% of the way for better UX)
    if (newPosition >= maxPosition * 0.85 && !isRedeemingRef.current) {
      isRedeemingRef.current = true;
      setIsDragging(false);
      setDragPosition(maxPosition); // Snap to end
      setIsProcessing(true);

      try {
        await Promise.resolve(onRedeem());
      } catch {
        // ignore
      } finally {
        // Always reset to start so the user can retry if the popup didn't open
        isRedeemingRef.current = false;
        setIsProcessing(false);
        setDragPosition(0);
      }
    }
  };

  const handleEnd = () => {
    if (!isProcessing) {
      setDragPosition(0);
    }
    setIsDragging(false);
  };

  // Mouse events
  const handleMouseDown = (e: React.MouseEvent) => {
    handleStart(e.clientX);
  };

  const handleMouseMove = (e: MouseEvent) => {
    handleMove(e.clientX);
  };

  const handleMouseUp = () => {
    handleEnd();
  };

  // Touch events
  const handleTouchStart = (e: React.TouchEvent) => {
    handleStart(e.touches[0].clientX);
  };

  const handleTouchMove = (e: TouchEvent) => {
    e.preventDefault();
    handleMove(e.touches[0].clientX);
  };

  const handleTouchEnd = () => {
    handleEnd();
  };

  useEffect(() => {
    if (isDragging) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.addEventListener("touchmove", handleTouchMove, { passive: false });
      document.addEventListener("touchend", handleTouchEnd);
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.removeEventListener("touchmove", handleTouchMove);
      document.removeEventListener("touchend", handleTouchEnd);
    };
  }, [isDragging]);

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative w-full h-16 bg-gradient-to-r from-[#AD1F5B] to-[#8a1647] rounded-lg overflow-hidden cursor-pointer select-none",
        disabled && "opacity-70 cursor-default",
        className
      )}
    >
      {/* Background track */}
      <div className="absolute inset-0 flex items-center justify-center">
        <span
          className={cn(
            "text-white font-medium text-lg transition-opacity duration-300",
            isDragging && "opacity-50"
          )}
        >
          {isProcessing
            ? t("payment", "swipeToRedeem.swipeToRedeem")
            : t("payment", "swipeToRedeem.swipeToRedeem")}
        </span>
      </div>

      {/* Draggable thumb */}
      <div
        id="swipe-to-redeem-thumb"
        ref={thumbRef}
        className={cn(
          "absolute left-1 top-1 bottom-1 w-14 bg-white rounded-md flex items-center justify-center shadow-lg transition-all duration-200 ease-out",
          isDragging && "scale-110 shadow-xl"
        )}
        style={{
          transform: `translateX(${dragPosition}px)`,
          transition: isDragging ? "none" : "transform 0.2s ease-out",
        }}
        onMouseDown={handleMouseDown}
        onTouchStart={handleTouchStart}
      >
        <div className="flex items-center">
          <ChevronRight className="h-7 w-7 text-[#AD1F5B] transition-colors duration-200" />
          <ChevronRight className="h-7 w-7 -ml-4 text-[#AD1F5B] transition-colors duration-200" />
        </div>
      </div>

      {/* Progress indicator */}
      <div
        className="absolute inset-y-0 left-0 bg-white/20 transition-all duration-200 ease-out"
        style={{
          width: `${Math.min(100, (dragPosition / (containerRef.current?.offsetWidth || 1)) * 100)}%`,
        }}
      />
    </div>
  );
};

export default SwipeToRedeem;
