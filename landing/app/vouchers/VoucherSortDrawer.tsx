"use client";

import * as React from "react";
import { ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { ArrowUpDown } from "lucide-react";
import { Drawer } from "@/components/ui/drawer";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import { SortBy } from "@/common/cmsEntities/productEntities";
import { useContent } from "@/Provider/ContentProvider";

interface VoucherSortOption {
  label: string;
  value: string | SortBy;
}

interface VoucherSortDrawerProps {
  sortOptions: VoucherSortOption[];
  value?: string | SortBy;
  onChange: (value?: string | SortBy) => void;
}

function VoucherSortDrawer({ sortOptions, value, onChange }: VoucherSortDrawerProps): ReactElement {
  const { t } = useContent();
  const [open, setOpen] = React.useState(false);

  return (
    <Drawer
      open={open}
      onOpenChange={setOpen}
      title={t("voucher-redemption", "voucherSort.title")}
      trigger={
        <Button size="lg" variant="ghost" className="min-w-auto flex-1 rounded-none">
          <ArrowUpDown size={18} />
          <span>{t("voucher-redemption", "voucherSort.button")}</span>
        </Button>
      }
    >
      <div className="hide-scrollbar flex flex-col">
        <RadioGroup
          value={value as string}
          onValueChange={onChange}
          className="gap-0 divide-y divide-gray-300"
        >
          {sortOptions.map((item) => {
            const id = `mobile-sort-${item.value}`;
            return (
              <div
                className={cn(
                  "flex cursor-pointer p-5 hover:bg-primary/5 justify-between items-center"
                )}
                key={item.value}
                role="option"
                aria-selected={value === item.value}
                onClick={() => {
                  if (value === item.value) {
                    onChange(undefined);
                  } else {
                    onChange(item.value);
                    setTimeout(() => setOpen(false), 150);
                  }
                }}
              >
                <span className="text-sm font-medium text-gray-900">{item.label}</span>
                <RadioGroupItem
                  value={item.value as string}
                  id={id}
                  className="pointer-events-none"
                />
              </div>
            );
          })}
        </RadioGroup>
      </div>
    </Drawer>
  );
}

export default VoucherSortDrawer;
