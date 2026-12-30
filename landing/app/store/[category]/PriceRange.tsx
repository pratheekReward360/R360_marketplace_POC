"use client";

import { ReactElement, useEffect, useState } from "react";
import { DsSlider } from "@am92/react-design-system";
import useDebounce from "@/hooks/useDebounce";
import { X } from "lucide-react";

interface PriceRangeProps {
  min: number;
  max: number;
  value?: [number, number];
  onChange: (value: [number, number]) => void;
  currencyLabel?: string;
}

function formatNumber(n: number): string {
  return n.toLocaleString("en-IN");
}

export function PriceRange({
  min,
  max,
  value,
  onChange,
  currencyLabel = "Points",
}: PriceRangeProps): ReactElement {
  const [range, setRange] = useState<[number, number]>(value ?? [min, max]);

  const debouncedRange = useDebounce(range, 1000);

  useEffect(() => {
    if (debouncedRange === undefined) return;
    if (value && value[0] === debouncedRange[0] && value[1] === debouncedRange[1]) return;
    onChange(debouncedRange);
  }, [debouncedRange, onChange, value]);

  const handleChange = (_: Event, newValue: number | number[]) => {
    if (Array.isArray(newValue)) {
      setRange(newValue as [number, number]);
    }
  };

  const handleReset = () => {
    const defaultRange: [number, number] = [min, max];
    setRange(defaultRange);
    onChange(defaultRange);
  };

  const isModified = range[0] !== min || range[1] !== max;

  return (
    <div className="w-full">
      {/* Min / Max bound labels */}
      <div className="flex justify-between items-center mb-4">
        <span className="text-sm text-gray-500 font-medium">
          {formatNumber(min)} {currencyLabel}
        </span>
        <span className="text-sm text-gray-500 font-medium">
          {formatNumber(max)} {currencyLabel}
        </span>
      </div>

      <div className="w-full px-1">
        <DsSlider
          min={min}
          max={max}
          step={1000}
          value={range}
          onChange={handleChange}
          sx={{
            color: "#1a1a1a",
            height: 4,
            padding: "13px 0",
            width: "100%",
            "& .MuiSlider-rail": {
              backgroundColor: "#f0f0f0",
              opacity: 1,
              height: 4,
            },
            "& .MuiSlider-track": {
              backgroundColor: "#1a1a1a",
              border: "none",
              height: 4,
            },
            "& .MuiSlider-thumb": {
              width: 18,
              height: 18,
              backgroundColor: "#1a1a1a",
              border: "2px solid #fff",
              boxShadow: "0 2px 5px rgba(0,0,0,0.2)",
              "&:hover, &.Mui-focusVisible, &.Mui-active": {
                boxShadow: "0 0 0 8px rgba(26,26,26,0.1)",
              },
            },
          }}
        />
      </div>

      <div className="flex justify-center">
        <div className="relative">
          <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-neutral-900 rotate-45" />

          <div className="relative flex items-center gap-2 px-4 py-2 bg-neutral-900 rounded-lg shadow-md">
            <span className="text-xs font-semibold text-white whitespace-nowrap">
              {formatNumber(range[0])} - {formatNumber(range[1])} {currencyLabel}
            </span>

            {isModified && (
              <button
                onClick={handleReset}
                className="ml-1 p-0.5 hover:bg-white/20 rounded-full transition-colors"
                aria-label="Reset price filter"
              >
                <X size={14} className="text-white" strokeWidth={2.5} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
