import { ReactElement } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import * as React from "react";
import { cn } from "@/lib/utils";

interface CheckboxRowProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string | React.ReactNode;
  className?: string;
}

function CheckboxRow({ checked, onChange, label, className }: CheckboxRowProps): ReactElement {
  return (
    <label className={cn("text-sm flex items-center gap-2 cursor-pointer", className)}>
      <Checkbox checked={checked} onCheckedChange={onChange} />
      <span>{label}</span>
    </label>
  );
}

export default CheckboxRow;
