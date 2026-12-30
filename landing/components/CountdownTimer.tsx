"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useContent } from "@/Provider/ContentProvider";

interface CountdownTimerProps {
  endDate: string;
  onEnd?: () => void;
  className?: string;
}

const CountdownTimer = ({ endDate, onEnd, className = "" }: CountdownTimerProps) => {
  const { t } = useContent();
  const [timeLeft, setTimeLeft] = useState<{
    days: string;
    hours: string;
    minutes: string;
    seconds: string;
  } | null>(null);

  const calculateTimeLeft = useCallback(() => {
    const now = new Date().getTime();
    const end = new Date(endDate).getTime();
    const distance = end - now;

    if (isNaN(distance) || distance <= 0) {
      return null;
    }

    const days = Math.floor(distance / (1000 * 60 * 60 * 24));
    const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((distance % (1000 * 60)) / 1000);

    return {
      days: String(days),
      hours: String(hours).padStart(2, "0"),
      minutes: String(minutes).padStart(2, "0"),
      seconds: String(seconds).padStart(2, "0"),
    };
  }, [endDate]);

  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;

  useEffect(() => {
    const tick = () => {
      const updated = calculateTimeLeft();

      if (!updated) {
        setTimeLeft((prev) => {
          if (prev !== null) {
            onEndRef.current?.();
          }
          return null;
        });
        return false;
      }

      setTimeLeft((prev) => {
        if (
          prev &&
          prev.days === updated.days &&
          prev.hours === updated.hours &&
          prev.minutes === updated.minutes &&
          prev.seconds === updated.seconds
        ) {
          return prev;
        }
        return updated;
      });
      return true;
    };

    const initial = calculateTimeLeft();
    if (!initial) {
      setTimeLeft((prev) => {
        if (prev !== null) {
          onEndRef.current?.();
        }
        return null;
      });
      return;
    }

    setTimeLeft(initial);

    const timer = setInterval(() => {
      if (!tick()) {
        clearInterval(timer);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [calculateTimeLeft]);

  if (!timeLeft) return null;

  const timerItems = [
    { label: t("store", "dealsOfTheDay.days") || "Days", value: timeLeft.days },
    { label: t("store", "dealsOfTheDay.hours") || "Hours", value: timeLeft.hours },
    { label: t("store", "dealsOfTheDay.minutes") || "Minutes", value: timeLeft.minutes },
    { label: t("store", "dealsOfTheDay.seconds") || "Seconds", value: timeLeft.seconds },
  ];

  return (
    <div className={`mt-4 flex items-start justify-center gap-0 ${className}`}>
      {timerItems.map((item, index) => (
        <div key={item.label} className="flex items-start">
          <div className="flex flex-col items-center min-w-[60px] sm:min-w-[85px]">
            {/* Number: Inter 500, size 24px (doubled), color #97144D, line-height 100% */}
            <span
              className="font-medium text-center leading-none tracking-normal text-[16px] sm:text-[24px]"
              style={{
                fontFamily: "'Inter', sans-serif",
                fontWeight: 500,
                color: "#97144D",
              }}
            >
              {item.value}
            </span>
            {/* Label: Lato 400, size 20px (doubled), color #ED1164, line-height 100% */}
            <span
              className="font-normal text-center leading-none tracking-normal mt-1 text-[10px] sm:text-[20px]"
              style={{
                fontFamily: "'Lato', sans-serif",
                fontWeight: 400,
                color: "#ED1164",
              }}
            >
              {item.label}
            </span>
          </div>
          {index < timerItems.length - 1 && (
            <div className="h-12 border-r border-[#D9D9D9] mx-0.5 opacity-50" />
          )}
        </div>
      ))}
    </div>
  );
};

export default CountdownTimer;
