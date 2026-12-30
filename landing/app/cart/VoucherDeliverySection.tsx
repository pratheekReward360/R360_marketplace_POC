"use client";

import React, { ReactElement, useEffect } from "react";
import { useGetCustomerContacts } from "@/apis/lms/profileApis";
import { useContent } from "@/Provider/ContentProvider";
import { DsSkeleton } from "@am92/react-design-system";
import { useOrderStore } from "@/app/cart/orderStore";
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CheckIcon, ChevronDown, CircleIcon } from "lucide-react";

function VoucherDeliverySection(): ReactElement {
  const { t } = useContent();
  const { data: customerContacts, isFetching } = useGetCustomerContacts();

  const { shippingPhoneId, shippingEmailId, setShippingEmailId, setShippingPhoneId } =
    useOrderStore();

  useEffect(() => {
    if (isFetching || !customerContacts) return;

    const emails = customerContacts.emails || [];
    const mobiles = customerContacts.mobiles || [];

    if (emails.length > 0) {
      const isValidEmail = emails.some((e) => e.value === shippingEmailId);
      if (!shippingEmailId || !isValidEmail) {
        setShippingEmailId(emails[0].value);
      }
    } else if (shippingEmailId) {
      setShippingEmailId(undefined);
    }

    if (mobiles.length > 0) {
      const isValidPhone = mobiles.some((m) => m.value === shippingPhoneId);
      if (!shippingPhoneId || !isValidPhone) {
        setShippingPhoneId(mobiles[0].value);
      }
    } else if (shippingPhoneId) {
      setShippingPhoneId(undefined);
    }
  }, [
    customerContacts,
    isFetching,
    shippingEmailId,
    shippingPhoneId,
    setShippingEmailId,
    setShippingPhoneId,
  ]);

  if (isFetching) {
    return (
      <div className="pb-4 md:pb-7">
        <DsSkeleton variant="text" animation="wave" sx={{ width: 180, height: 22, mb: 3 }} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <DsSkeleton variant="text" animation="wave" sx={{ width: 100, height: 16, mb: 1 }} />
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{ width: "100%", height: 44, borderRadius: 1.5 }}
            />
          </div>
          <div>
            <DsSkeleton variant="text" animation="wave" sx={{ width: 100, height: 16, mb: 1 }} />
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{ width: "100%", height: 44, borderRadius: 1.5 }}
            />
          </div>
        </div>
      </div>
    );
  }

  const emails = customerContacts?.emails || [];
  const mobiles = customerContacts?.mobiles || [];

  const renderDropdown = (
    label: string,
    value: string | undefined,
    items: { label: string; value: string }[],
    onChange: (value: string) => void
  ) => {
    const selectedItem = items.find((item) => item.value === value);

    return (
      <div className="relative group">
        {/* Floating Label */}
        <label className="absolute -top-2.5 left-3 bg-white px-1 text-sm text-gray-500 z-10 whitespace-nowrap">
          {label}
        </label>

        <DropdownMenuRoot modal={false}>
          <DropdownMenuTrigger asChild>
            <div className="w-full flex items-center justify-between border border-gray-300 rounded-lg p-3 pt-3.5 pb-2.5 cursor-pointer bg-white group-hover:border-gray-400 transition-colors">
              <span className="text-[#282828] font-medium text-base truncate pr-2">
                {selectedItem?.label || "Select"}
              </span>
              <ChevronDown className="h-5 w-5 text-gray-500 flex-shrink-0" />
            </div>
          </DropdownMenuTrigger>

          <DropdownMenuContent className="w-[var(--radix-dropdown-menu-trigger-width)] bg-white max-h-60 overflow-y-auto divide-y divide-gray-200 p-0">
            {items.map((item) => {
              const isSelected = item.value === value;
              return (
                <DropdownMenuItem
                  key={item.value}
                  onSelect={() => onChange(item.value)}
                  className="flex items-center justify-between py-2.5 px-3 cursor-pointer hover:bg-gray-50 text-[#282828]"
                >
                  <span className="font-medium">{item.label}</span>
                  {isSelected ? (
                    <div className="flex items-center justify-center bg-primary rounded-full size-5">
                      <CheckIcon strokeWidth={3} className="size-3 text-white" />
                    </div>
                  ) : (
                    <CircleIcon className="size-5 text-gray-300" />
                  )}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenuRoot>
      </div>
    );
  };

  return (
    <div>
      <h3 className="text-base text-style-normal font-semibold py-3 text-[#282828]">
        {t("cart", "voucherDeliverySection.title")}
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
        {/* Email Address Field */}
        <div>
          {renderDropdown(
            t("cart", "voucherDeliverySection.emailAddress"),
            shippingEmailId,
            emails,
            setShippingEmailId
          )}
          {!shippingEmailId && (
            <p className="text-red-600 text-xs font-medium mt-1">
              {t("cart", "voucherDeliverySection.selectEmailError")}
            </p>
          )}
        </div>

        {/* Phone Number Field */}
        <div>
          {renderDropdown(
            t("cart", "voucherDeliverySection.phoneNumber"),
            shippingPhoneId,
            mobiles,
            setShippingPhoneId
          )}
          {!shippingPhoneId && (
            <p className="text-red-600 text-xs font-medium mt-1">
              {t("cart", "voucherDeliverySection.selectPhoneError")}
            </p>
          )}
        </div>
      </div>

      {/* Full-width separator line for mobile only */}
      <div className="lg:hidden -mx-5 border-b border-gray-200 mt-6"></div>
    </div>
  );
}

export default VoucherDeliverySection;
