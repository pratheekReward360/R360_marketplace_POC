"use client";

import React, { ReactElement, useState, useEffect, useRef, useCallback } from "react";
import type { PinCode } from "@/apis/lms/entities";
import { useGetPinCodeInfo } from "@/apis/lms/productApi";
import { RiInformationLine } from "@remixicon/react";
import { useContent } from "@/Provider/ContentProvider";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface DeliverInfoProps {
  vendor: string;
  productDetails?: {
    isReturnable?: boolean | null;
    maxReturnDays?: number | null;
    isCODAvailable?: boolean | null;
    qualityAssured?: boolean | null;
    [key: string]: any;
  };
}

function DeliverInfo({ vendor, productDetails }: DeliverInfoProps): ReactElement {
  const { t } = useContent();
  const [pinCode, setPinCode] = useState("");
  const [pinCodeError, setPinCodeError] = useState("");
  const [deliveryServiceError, setDeliveryServiceError] = useState("");
  const [deliveryResult, setDeliveryResult] = useState<PinCode | null>(null);
  const [isChecked, setIsChecked] = useState(false);
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const lastCheckedPinCode = useRef<string>("");

  // Helper function to get field value, checking multiple possible field names
  const getFieldValue = (fieldNames: string[]): any => {
    if (!productDetails) return null;
    for (const fieldName of fieldNames) {
      if (productDetails[fieldName] !== undefined && productDetails[fieldName] !== null) {
        return productDetails[fieldName];
      }
    }
    return null;
  };

  const { refetch: fetchPinCodeInfo } = useGetPinCodeInfo({ pinCode, vendor }, { enabled: false });

  const handlePinCodeCheck = useCallback(async () => {
    const isValid = pinCode.length === 6 && /^\d+$/.test(pinCode);

    if (!isValid) {
      setPinCodeError(t("product", "deliveryInfo.invalidPincode"));
      setDeliveryResult(null);
      setDeliveryServiceError("");
      setIsChecked(false);
      return;
    }

    setPinCodeError("");
    setDeliveryServiceError("");
    setDeliveryResult(null);

    const result = await fetchPinCodeInfo();
    setIsChecked(true);
    lastCheckedPinCode.current = pinCode;

    const isServiceableResponse =
      !result.isError &&
      !!result.data &&
      result.data.deliveryInDays != null &&
      result.data.dbId !== "null:PINCODE:null" &&
      !!result.data.vendor;

    if (!isServiceableResponse) {
      setDeliveryResult(null);
      setDeliveryServiceError(t("product", "deliveryInfo.notServiceable"));
      return;
    }

    setDeliveryResult(result.data);
  }, [pinCode, fetchPinCodeInfo, t]);

  const handleEdit = () => {
    setPinCode("");
    setPinCodeError("");
    setDeliveryServiceError("");
    setDeliveryResult(null);
    setIsChecked(false);
    lastCheckedPinCode.current = "";
  };

  // Auto-check when pinCode reaches 6 digits or changes to a new 6-digit value
  useEffect(() => {
    if (pinCode.length === 6 && /^\d+$/.test(pinCode)) {
      // If it's a new value different from the last checked one, auto-check
      if (pinCode !== lastCheckedPinCode.current) {
        handlePinCodeCheck();
      }
    } else if (pinCode.length < 6) {
      // Reset checked state if pinCode is less than 6 digits
      setIsChecked(false);
      setDeliveryResult(null);
      setDeliveryServiceError("");
    }
  }, [pinCode, handlePinCodeCheck]);

  return (
    <div className="w-full flex flex-col pt-5 bg-white">
      {/* Mobile: label + input side-by-side | Desktop: stacked */}
      <div className="w-full flex flex-row items-center md:flex-col md:items-start gap-3">
        {/* Label — fixed width on mobile so input can flex-1 */}
        <div className="flex items-center gap-1 shrink-0">
          <p className="font-semibold text-sm md:text-lg text-[#2D2D2D] whitespace-nowrap">
            {t("product", "deliveryInfo.checkDelivery")}
          </p>
          <Popover open={isInfoOpen} onOpenChange={setIsInfoOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label="Pincode delivery info"
                className="inline-flex items-center justify-center"
                onMouseEnter={() => setIsInfoOpen(true)}
                onMouseLeave={() => setIsInfoOpen(false)}
                onFocus={() => setIsInfoOpen(true)}
                onBlur={() => setIsInfoOpen(false)}
              >
                <RiInformationLine className="w-5 h-5 text-[#2D2D2D]" />
              </button>
            </PopoverTrigger>
            <PopoverContent
              side="top"
              align="start"
              sideOffset={8}
              className="w-[280px] rounded-xl border-2 border-[#D6D6D6] bg-white p-4 text-sm leading-6 text-[#2D2D2D] shadow-lg"
              onMouseEnter={() => setIsInfoOpen(true)}
              onMouseLeave={() => setIsInfoOpen(false)}
            >
              <p className="font-medium">{t("product", "deliveryInfo.pincodeTooltip")}</p>
            </PopoverContent>
          </Popover>
        </div>

        {/* Input + CHECK button — fills remaining width on mobile, full width on desktop */}
        <div className="flex flex-col gap-1 flex-1 min-w-0 md:flex-none md:w-full md:max-w-[220px]">
          <div className="flex items-center border border-[#E0E0E0] rounded-lg overflow-hidden bg-white h-11 w-full">
            <input
              id="pin-code-textbox"
              type="number"
              placeholder={t("product", "deliveryInfo.enterPincode")}
              tabIndex={-1}
              onChange={(e) => {
                const value = e.target.value.slice(0, 6);
                if (/^\d*$/.test(value)) {
                  setPinCode(value);
                }
                setPinCodeError("");
              }}
              value={pinCode}
              className="flex-1 min-w-0 h-full px-3 text-sm text-[#2D2D2D] outline-none bg-transparent select-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none placeholder:text-[#ADADAD]"
            />
            <button
              onClick={handlePinCodeCheck}
              className="shrink-0 px-4 h-full text-xs md:text-sm font-bold tracking-wide text-[#ED1164] bg-transparent hover:bg-pink-50 transition-colors duration-150"
            >
              {t("product", "deliveryInfo.check")}
            </button>
          </div>
          {pinCodeError && <p className="text-red-500 text-xs">{pinCodeError}</p>}
        </div>
      </div>

      {/* Delivery result */}
      {isChecked && deliveryResult && (
        <div className="flex items-center gap-1 mt-2">
          <span className="text-[#008236] text-sm font-medium leading-5">
            {t("product", "deliveryInfo.standardDelivery", { days: deliveryResult.deliveryInDays })}
          </span>
        </div>
      )}
      {isChecked && !deliveryResult && deliveryServiceError && (
        <div className="flex items-center gap-1 mt-2">
          <span className="text-red-500 text-sm font-medium leading-5">{deliveryServiceError}</span>
        </div>
      )}
    </div>
  );
}

export default DeliverInfo;
