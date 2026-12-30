"use client";

import * as React from "react";
import { DsSlider } from "@am92/react-design-system";
import { cn } from "@/lib/utils";

interface SliderProps {
  classNames?: { root?: string; track?: string; range?: string; thumb?: string };
  defaultValue?: number | number[];
  value?: number | number[];
  min?: number;
  max?: number;
  step?: number | null;
  onValueChange?: (value: number[]) => void;
  onChangeCommitted?: (value: number | number[]) => void;
  disabled?: boolean;
  orientation?: "horizontal" | "vertical";
  id?: string;
  [key: string]: any;
}

function Slider({
  classNames,
  defaultValue,
  value,
  min = 0,
  max = 100,
  step,
  onValueChange,
  onChangeCommitted,
  disabled,
  orientation = "horizontal",
  id,
  ...props
}: SliderProps) {
  const sliderValue = React.useMemo(() => {
    if (value !== undefined) {
      if (Array.isArray(value)) {
        return value.length === 1 ? value[0] : value;
      }
      return value;
    }
    return undefined;
  }, [value]);

  const sliderDefaultValue = React.useMemo(() => {
    if (defaultValue !== undefined) {
      if (Array.isArray(defaultValue)) {
        return defaultValue.length === 1 ? defaultValue[0] : defaultValue;
      }
      return defaultValue;
    }
    return undefined;
  }, [defaultValue]);

  const handleChange = React.useCallback(
    (event: Event, newValue: number | number[], activeThumb?: number) => {
      if (onValueChange) {
        const valueArray = Array.isArray(newValue) ? newValue : [newValue];
        onValueChange(valueArray);
      }
    },
    [onValueChange]
  );

  const handleChangeCommitted = React.useCallback(
    (event: Event | React.SyntheticEvent, newValue: number | number[]) => {
      if (onChangeCommitted) {
        onChangeCommitted(newValue);
      }
    },
    [onChangeCommitted]
  );

  const slotProps = React.useMemo(() => {
    const slots: any = {};

    if (classNames?.root) {
      slots.root = {
        className: cn(classNames.root),
      };
    }

    if (classNames?.track) {
      slots.rail = {
        className: cn(classNames.track),
      };
    }

    if (classNames?.range) {
      slots.track = {
        className: cn(classNames.range),
      };
    }

    if (classNames?.thumb) {
      slots.thumb = {
        className: cn(classNames.thumb),
      };
    }

    return Object.keys(slots).length > 0 ? slots : undefined;
  }, [classNames]);

  return (
    <DsSlider
      id={id}
      min={min}
      max={max}
      step={step}
      value={sliderValue}
      defaultValue={sliderDefaultValue}
      onChange={handleChange}
      onChangeCommitted={handleChangeCommitted}
      disabled={disabled}
      orientation={orientation}
      slotProps={slotProps}
      {...props}
    />
  );
}

export { Slider };
