"use client";

import * as React from "react";
import { ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { ArrowUpDown, CheckIcon, CircleIcon } from "lucide-react";
import { Drawer } from "@/components/ui/drawer";
import { cn } from "@/lib/utils";
import { useContent } from "@/Provider/ContentProvider";

interface SortOption {
  label: string;
  value: string;
}

interface SortDrawerProps {
  sortOptions: SortOption[];
  value?: string;
  onChange: (value: string) => void;
}

function SortDrawer({ sortOptions, value, onChange }: SortDrawerProps): ReactElement {
  const { t } = useContent();
  const [open, setOpen] = React.useState(false);

  return (
    <Drawer
      open={open}
      onOpenChange={setOpen}
      title={t("category", "sort.title")}
      trigger={
        <Button size="lg" variant="ghost" className="min-w-auto flex-1 rounded-none">
          <ArrowUpDown size={18} />
          <span>{t("category", "sort.button")}</span>
        </Button>
      }
    >
      <div className="hide-scrollbar flex flex-col divide-y divide-gray-300">
        {sortOptions.map((item) => {
          const isSelected = item.value === value;

          return (
            <div
              className={cn("flex cursor-pointer p-6 hover:bg-primary/5 justify-between")}
              key={item.value}
              onClick={() => {
                onChange(item.value);
                setOpen(false);
              }}
            >
              <span>{item.label}</span>
              {isSelected ? (
                <span className="flex items-center justify-center bg-primary rounded-full size-5">
                  <CheckIcon strokeWidth={3} className="size-3 text-white" />
                </span>
              ) : (
                <CircleIcon className="size-5 text-gray-500" />
              )}
            </div>
          );
        })}
      </div>
    </Drawer>
  );
}

export default SortDrawer;
