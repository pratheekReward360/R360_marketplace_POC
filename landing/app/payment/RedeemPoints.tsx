"use client";

import { ChangeEvent, ReactElement, useEffect, useRef, useState } from "react";
import { toast } from "@/lib/toast";
import PointsRedemptionSlider from "@/app/payment/PointsRedemptionSlider";
import SwipeToRedeem from "@/components/swipe-to-redeem";
import { ExternalLink } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { formatAmount, formatPoints } from "@/lib/utils";
import { CartPointsInfo, CurrencyType } from "@/apis/lms/entities";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { useContent } from "@/Provider/ContentProvider";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { useGetCart } from "@/apis/lms/cartApis";
import {
  useGetProductsByIds,
  useGetTermsAndConditionsContent,
  useGetPrivacyPolicyContent,
} from "@/apis/cms/cmsApis";
import {
  DialogRoot,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Drawer } from "@/components/ui/drawer";
import { ProseContentSkeleton } from "@/components/ProseContentSkeleton";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

interface RedeemPointsProps {
  pointsInfo: CartPointsInfo;
  pointsToRedeem: number;
  onPointsChange: (points: number) => void;
  onSwipeToRedeem: (pointsToRedeem: number) => boolean | Promise<boolean>;
}

function RedeemPoints({
  pointsInfo,
  pointsToRedeem,
  onPointsChange,
  onSwipeToRedeem,
}: RedeemPointsProps): ReactElement {
  const { t } = useContent();
  const isMobile = useIsMobile();
  const { activeCurrency } = useActiveCurrency();
  const [inputValue, setInputValue] = useState(pointsToRedeem.toString());
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  const { data: cart } = useGetCart({
    currencyType: activeCurrency,
  });
  const { data: cartProducts } = useGetProductsByIds(cart ? Array.from(cart.keys()) : []);

  const currencyLabel =
    pointsInfo.currencyType === CurrencyType.EDGEMiles
      ? t("common", "labels.miles")
      : t("common", "labels.points");

  const {
    data: termsData,
    isLoading: isLoadingTerms,
    isError: isErrorTerms,
  } = useGetTermsAndConditionsContent();
  const {
    data: privacyData,
    isLoading: isLoadingPrivacy,
    isError: isErrorPrivacy,
  } = useGetPrivacyPolicyContent();

  const minPoints = pointsInfo.minRequiredPoints;
  const maxPoints = pointsInfo.maxRedeemablePoints;
  const deliveryCharge = pointsInfo.deliveryCharge ?? 0;
  const redemptionFee = pointsInfo.redemptionFee ?? 0;
  const items = cartProducts ?? [];
  const balancePayable = pointsInfo.totalPayableAmount ?? 0;

  // Update input value when pointsToRedeem changes externally
  useEffect(() => {
    setInputValue(pointsToRedeem.toString());
  }, [pointsToRedeem]);

  const handleSwipeToRedeem = (): boolean | Promise<boolean> => {
    if (!agreedToTerms) {
      toast.error(t("payment", "redeemPoints.agreementRequired"), {
        display: "toast",
        description: t("payment", "redeemPoints.agreementRequiredDescription"),
        autoCloseMs: 4000,
      });
      return false;
    }

    // Validate points before redeeming
    if (pointsToRedeem < minPoints) {
      toast.error(t("payment", "redeemPoints.minAmountRequired"), {
        display: "toast",
        description: t("payment", "redeemPoints.minAmountRequiredDescription", {
          min: formatPoints(minPoints),
          currency: currencyLabel,
        }),
        autoCloseMs: 4000,
      });
      return false;
    }

    if (pointsToRedeem > maxPoints) {
      toast.error(t("payment", "redeemPoints.maxAmountExceeded"), {
        display: "toast",
        description: t("payment", "redeemPoints.maxAmountExceededDescription", {
          max: formatPoints(maxPoints),
          currency: currencyLabel,
        }),
        autoCloseMs: 4000,
      });
      return false;
    }

    if (isNaN(pointsToRedeem) || pointsToRedeem <= 0) {
      toast.error(t("payment", "redeemPoints.invalidAmount"), {
        display: "toast",
        description: t("payment", "redeemPoints.invalidAmountDescription"),
        autoCloseMs: 4000,
      });
      return false;
    }

    return onSwipeToRedeem(pointsToRedeem);
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value.replace(/,/g, "").replace(/[^0-9]/g, "");
    setInputValue(value);

    // Update pointsToRedeem in real-time for slider synchronization
    if (value) {
      const numericValue = Number(value);
      if (numericValue >= minPoints && numericValue <= maxPoints) {
        onPointsChange(numericValue);
      } else if (numericValue > maxPoints) {
        setInputValue(value);
      } else {
        setInputValue(value);
      }
    } else {
      setInputValue("");
    }
  };

  const handleInputBlur = () => {
    const numericValue = Number(inputValue);

    if (!inputValue || isNaN(numericValue) || numericValue < minPoints) {
      const newValue = minPoints;
      onPointsChange(newValue);
      setInputValue(newValue.toString());
      toast.error(t("payment", "redeemPoints.minAmountRequired"), {
        display: "toast",
        description: t("payment", "redeemPoints.minAmountRequiredDescription", {
          min: formatPoints(minPoints),
          currency: currencyLabel,
        }),
        autoCloseMs: 4000,
      });
    } else if (numericValue > maxPoints) {
      const newValue = maxPoints;
      onPointsChange(newValue);
      setInputValue(newValue.toString());
      toast.error(t("payment", "redeemPoints.maxAmountExceeded"), {
        display: "toast",
        description: t("payment", "redeemPoints.maxAmountExceededDescription", {
          max: formatPoints(maxPoints),
          currency: currencyLabel,
        }),
        autoCloseMs: 4000,
      });
    } else {
      onPointsChange(numericValue);
      setInputValue(numericValue.toString());
    }
  };

  const isFullRedemption = balancePayable === 0;

  const [isCountdownActive, setIsCountdownActive] = useState(false);
  const [countdown, setCountdown] = useState(5);
  const countdownTimerRef = useRef<number | null>(null);
  const countdownRedeemTriggeredRef = useRef(false);

  const formattedInputValue =
    inputValue && !isNaN(Number(inputValue)) ? Number(inputValue).toLocaleString("en-IN") : "";

  const startCountdown = () => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
    }

    countdownRedeemTriggeredRef.current = false;
    setIsCountdownActive(true);
    setCountdown(5);

    const intervalId = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          if (countdownTimerRef.current !== null) {
            window.clearInterval(countdownTimerRef.current);
            countdownTimerRef.current = null;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    countdownTimerRef.current = intervalId;
  };

  useEffect(() => {
    if (!isCountdownActive) return;
    if (countdown !== 0) return;
    if (countdownRedeemTriggeredRef.current) return;
    countdownRedeemTriggeredRef.current = true;
    setIsCountdownActive(false);
    handleSwipeToRedeem();
  }, [countdown, handleSwipeToRedeem, isCountdownActive]);

  const cancelCountdown = () => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    countdownRedeemTriggeredRef.current = false;
    setIsCountdownActive(false);
    setCountdown(5);
  };

  const handlePrimaryClick = () => {
    if (!isFullRedemption) {
      handleSwipeToRedeem();
      return;
    }
    if (isCountdownActive) {
      cancelCountdown();
      return;
    }
    startCountdown();
  };

  return (
    <div className="flex flex-col gap-5 w-full md:w-[400px]">
      {isMobile && (
        <div className="-mx-4 border-b border-[#E2E2E2] bg-white px-4">
          <Accordion type="single" collapsible className="w-full bg-white">
            <AccordionItem
              value="total-payable"
              className="border-b-0 border-[#E5E5E5] last:border-b-0"
            >
              <AccordionTrigger className="flex flex-1 items-center justify-between gap-4 rounded-none px-4 py-4 text-left font-medium hover:no-underline [&[data-state=open]>svg]:rotate-180">
                <span className="text-[14px] font-normal leading-5 tracking-[0.24px] text-[#282828]">
                  {t("payment", "orderSummary.totalPayableTitle")}:
                </span>
                <div className="flex items-center gap-2">
                  <ActiveCurrencyIcon size={20} currency={pointsInfo.currencyType} />
                  <span className="text-base font-semibold text-[#282828]">
                    {formatPoints(pointsInfo.cartTotalPoints)}
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="overflow-hidden">
                <div className="space-y-3 border-t border-[#E5E5E5] px-4 pb-4 pt-3">
                  <div className="flex items-center justify-between text-[14px]">
                    <span className="text-[#6E6E6E]">
                      {t("payment", "orderSummary.deliveryCharge")}
                    </span>
                    <span
                      className={
                        deliveryCharge === 0
                          ? "font-medium text-green-600"
                          : "font-medium text-[#282828]"
                      }
                    >
                      {deliveryCharge === 0
                        ? t("payment", "orderSummary.free")
                        : formatAmount(deliveryCharge)}
                    </span>
                  </div>
                  {redemptionFee > 0 && (
                    <div className="flex items-center justify-between text-[14px]">
                      <span className="text-[#6E6E6E]">
                        {t("payment", "orderSummary.redemptionFee")}
                      </span>
                      <span className="font-medium text-[#282828]">
                        {formatAmount(redemptionFee)}
                      </span>
                    </div>
                  )}
                  <div className="my-3 border-b border-dashed border-[#E5E5E5]" />
                  <h3 className="text-[14px] font-semibold text-[#282828]">
                    {t("payment", "orderSummary.itemSummaryTitle")}
                  </h3>
                  <div className="space-y-2">
                    {items.length > 0 ? (
                      items.map((product) => {
                        const cartItem = cart?.get(product.productId);
                        const quantity = cartItem?.quantity ?? 1;
                        return (
                          <div key={product.productId} className="w-full text-[14px]">
                            <span className="block text-[#282828]">
                              {product.name}
                              {quantity > 1 ? ` x${quantity}` : ""}
                            </span>
                          </div>
                        );
                      })
                    ) : (
                      <p className="text-[14px] text-[#6E6E6E]">
                        {t("payment", "orderSummary.itemSummaryFallback", {
                          amount: formatAmount(pointsInfo.cartTotalAmountFormatted),
                        })}
                      </p>
                    )}
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      )}

      {/* Points card */}
      <div className="flex flex-col rounded-2xl border border-[#E2E2E2] bg-[#F9F9F9] shadow-sm overflow-hidden">
        <div className="flex flex-col gap-5 px-6 pt-6 pb-4">
          <div className="flex flex-col items-center gap-4 text-center">
            <h2 className="text-[14px] font-normal leading-5 tracking-[0.24px] text-[#6E6E6E]">
              {t("payment", "redeemPoints.title", {
                currency: currencyLabel,
              })}
            </h2>

            <div className="inline-flex items-center gap-3 rounded-[4px] bg-white px-4 py-2 shadow-[0_4px_12px_rgba(15,23,42,0.08)]">
              <ActiveCurrencyIcon size={28} currency={pointsInfo.currencyType} />
              <Input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={formattedInputValue}
                onChange={handleInputChange}
                onBlur={handleInputBlur}
                className="h-[58px] w-[146px] border-0 border-b border-[#9E9E9E] bg-white px-0 pb-1 text-center font-bold tracking-[0px] text-[#282828] focus-visible:ring-0 focus-visible:ring-offset-0"
                style={{ fontSize: "32px", lineHeight: "42px", boxShadow: "none" }}
              />
            </div>
          </div>

          <div className="mt-2">
            <PointsRedemptionSlider
              minPoints={minPoints}
              maxPoints={maxPoints}
              redeemPoints={pointsToRedeem}
              setRedeemPoints={(value) => {
                onPointsChange(value);
                setInputValue(value.toString());
              }}
            />
          </div>
        </div>

        {/* Footer strip - full width */}
        <div
          className="flex h-[44px] w-full items-center justify-center gap-2 bg-[#EBF9F8] px-4 text-center"
          aria-live="polite"
        >
          {isFullRedemption ? (
            <span className="text-[14px] font-normal leading-5 tracking-[0.24px] text-[#165964]">
              {t("payment", "redeemPoints.noBalancePayable")}
            </span>
          ) : (
            <span className="text-[14px] font-normal leading-5 tracking-[0.24px] text-[#165964]">
              {t("payment", "redeemPoints.balanceAmountToPay")}{" "}
              <span className="font-bold text-[#165964]">
                {formatAmount(pointsInfo.totalPayableAmountFormatted)}
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Agreement */}
      <div className="flex items-start gap-3">
        <Checkbox
          id="payment-i-agree-checkbox"
          checked={agreedToTerms}
          onCheckedChange={(checked) => setAgreedToTerms(checked as boolean)}
        />

        <label htmlFor="payment-i-agree-checkbox" className="text-sm text-gray-700 leading-relaxed">
          {t("payment", "redeemPoints.agreementPrefix", {
            currency: currencyLabel,
          })}{" "}
          {isMobile ? (
            <Drawer
              title={t("payment", "redeemPoints.termsAndConditions")}
              trigger={
                <button type="button" className="text-primary underline underline-offset-2 text-sm">
                  {t("payment", "redeemPoints.termsAndConditions")}
                </button>
              }
            >
              <div className="overflow-y-auto p-5 flex-1 min-h-0">
                {isLoadingTerms && <ProseContentSkeleton />}
                {isErrorTerms && (
                  <p className="text-sm text-destructive">
                    {t("payment", "redeemPoints.failedToLoadContent") || "Failed to load content."}
                  </p>
                )}
                {termsData?.html && (
                  <div
                    className="prose prose-foreground max-w-none"
                    dangerouslySetInnerHTML={{ __html: termsData.html }}
                  />
                )}
              </div>
            </Drawer>
          ) : (
            <DialogRoot>
              <DialogTrigger asChild>
                <button type="button" className="text-primary underline underline-offset-2 text-sm">
                  {t("payment", "redeemPoints.termsAndConditions")}
                </button>
              </DialogTrigger>
              <DialogContent className="bg-white pt-4 pb-0 max-w-[60%] sm:max-w-[60%] max-h-[85vh] overflow-hidden flex flex-col gap-0">
                <DialogHeader className="pb-4 border-b border-gray-200">
                  <DialogTitle>{t("payment", "redeemPoints.termsAndConditions")}</DialogTitle>
                </DialogHeader>
                <div className="overflow-y-auto flex-1 mt-4">
                  {isLoadingTerms && <ProseContentSkeleton />}
                  {isErrorTerms && (
                    <p className="text-sm text-destructive">
                      {t("payment", "redeemPoints.failedToLoadContent") ||
                        "Failed to load content."}
                    </p>
                  )}
                  {termsData?.html && (
                    <div
                      className="prose prose-foreground max-w-none"
                      dangerouslySetInnerHTML={{ __html: termsData.html }}
                    />
                  )}
                </div>
              </DialogContent>
            </DialogRoot>
          )}{" "}
          {t("payment", "redeemPoints.agreementConjunction")}{" "}
          {isMobile ? (
            <Drawer
              title={t("payment", "redeemPoints.privacyPolicy")}
              trigger={
                <button type="button" className="text-primary underline underline-offset-2 text-sm">
                  {t("payment", "redeemPoints.privacyPolicy")}
                </button>
              }
            >
              <div className="overflow-y-auto p-5 flex-1 min-h-0">
                {isLoadingPrivacy && <ProseContentSkeleton />}
                {isErrorPrivacy && (
                  <p className="text-sm text-destructive">
                    {t("payment", "redeemPoints.failedToLoadContent") || "Failed to load content."}
                  </p>
                )}
                {privacyData?.html && (
                  <div
                    className="prose prose-foreground max-w-none"
                    dangerouslySetInnerHTML={{ __html: privacyData.html }}
                  />
                )}
              </div>
            </Drawer>
          ) : (
            <DialogRoot>
              <DialogTrigger asChild>
                <button type="button" className="text-primary underline underline-offset-2 text-sm">
                  {t("payment", "redeemPoints.privacyPolicy")}
                </button>
              </DialogTrigger>
              <DialogContent className="bg-white pt-4 pb-0 max-w-[60%] sm:max-w-[60%] max-h-[85vh] overflow-hidden flex flex-col gap-0">
                <DialogHeader className="pb-4 border-b border-gray-200">
                  <DialogTitle>{t("payment", "redeemPoints.privacyPolicy")}</DialogTitle>
                </DialogHeader>
                <div className="overflow-y-auto flex-1 mt-4">
                  {isLoadingPrivacy && <ProseContentSkeleton />}
                  {isErrorPrivacy && (
                    <p className="text-sm text-destructive">
                      {t("payment", "redeemPoints.failedToLoadContent") ||
                        "Failed to load content."}
                    </p>
                  )}
                  {privacyData?.html && (
                    <div
                      className="prose prose-foreground max-w-none"
                      dangerouslySetInnerHTML={{ __html: privacyData.html }}
                    />
                  )}
                </div>
              </DialogContent>
            </DialogRoot>
          )}
        </label>
      </div>

      {/* Primary action */}
      <div className="w-full">
        <div className="hidden md:flex md:justify-start">
          <Button
            type="button"
            onClick={handlePrimaryClick}
            disabled={!agreedToTerms}
            className={`h-14 w-full rounded-[8px] px-8 py-4 text-[14px] font-semibold leading-5 tracking-[0.24px] text-white disabled:opacity-70 disabled:cursor-not-allowed countdown-button ${
              isFullRedemption && isCountdownActive ? "countdown-button--animating" : ""
            }`}
            size="lg"
          >
            <span className="relative z-10">
              {balancePayable > 0
                ? t("payment", "redeemPoints.confirmAndProceed")
                : t("payment", "redeemPoints.confirmAndPlaceOrder")}
            </span>
          </Button>
        </div>

        <div id="swipe-to-redeem-slider" className="md:hidden mt-2">
          <SwipeToRedeem
            onRedeem={handleSwipeToRedeem}
            disabled={!agreedToTerms}
            className="w-full"
          />
        </div>
      </div>

      {/* Helper text */}
      <div className="flex flex-col gap-3 text-[14px] font-normal leading-5 tracking-[0.24px] text-[#737373]">
        {balancePayable > 0 && (
          <div className="flex items-start gap-2">
            <ExternalLink strokeWidth={2.5} className="mt-0.5 size-4 flex-shrink-0" />
            <p>{t("payment", "messages.redirectToPaymentDescription")}</p>
          </div>
        )}

        {isFullRedemption && isCountdownActive && (
          <div className="mt-3 text-center">
            <p className="text-[16px] font-normal leading-6 tracking-[0.16px] text-[#282828]">
              {t("payment", "redeemPoints.placingOrderCountdown", { countdown })}
            </p>
            <p className="mt-3 text-[14px] font-normal leading-5 tracking-[0.24px] text-[#282828]">
              {t("payment", "redeemPoints.didntIntendToRedeem")}{" "}
              <button
                type="button"
                onClick={cancelCountdown}
                className="inline-block text-[12px] font-bold leading-[12px] tracking-[1px] uppercase text-[#ED1164]"
              >
                {t("payment", "redeemPoints.cancelRedemption")}
              </button>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default RedeemPoints;
