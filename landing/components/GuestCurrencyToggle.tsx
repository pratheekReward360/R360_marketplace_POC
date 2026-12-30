"use client";

import { CurrencyType } from "@/apis/lms/entities";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { useContent } from "@/Provider/ContentProvider";
import { cn } from "@/lib/utils";

type GuestCurrencyToggleProps = {
  size?: "icon" | "sm" | "md";
  className?: string;
};

const GuestCurrencyToggle = ({ size = "md", className }: GuestCurrencyToggleProps) => {
  const { t } = useContent();
  const { activeCurrency, setActiveCurrency, setCustomerCanSee } = useActiveCurrency();

  const isIconOnly = size === "icon";
  const isCompact = size === "sm" || isIconOnly;
  const options = [
    {
      type: CurrencyType.Points,
      label: t("landing-page", "pointsCategoryTriard.postLogin.points"),
      id: "guest-points-toggle",
    },
    {
      type: CurrencyType.EDGEMiles,
      label: t("landing-page", "pointsCategoryTriard.postLogin.miles"),
      id: "guest-miles-toggle",
    },
  ] as const;

  const selectCurrency = (currency: CurrencyType) => {
    setCustomerCanSee(true, true);
    setActiveCurrency(currency);
  };

  return (
    <div
      id="guest-points-miles-toggle"
      role="group"
      aria-label={t("header", "currency.toggleLabel")}
      className={cn(
        "relative flex shrink-0 rounded-full border border-[#D6A5B9] bg-[#FFF3F8] p-0.5 shadow-sm",
        isIconOnly && "h-8 w-[68px]",
        size === "sm" && "h-8 w-[132px]",
        size === "md" && "h-10 w-[200px]",
        className
      )}
    >
      <div
        className="absolute top-0.5 bottom-0.5 rounded-full bg-[#A11450] transition-all duration-300 ease-in-out"
        style={{
          width: "calc(50% - 2px)",
          left: activeCurrency === CurrencyType.Points ? "2px" : "50%",
        }}
        aria-hidden="true"
      />

      {options.map((currency) => {
        const isActive = activeCurrency === currency.type;

        return (
          <button
            key={currency.type}
            id={currency.id}
            type="button"
            onClick={() => selectCurrency(currency.type)}
            aria-pressed={isActive}
            aria-label={currency.label}
            className={cn(
              "relative z-10 flex flex-1 items-center justify-center rounded-full font-semibold transition-colors duration-300",
              isCompact
                ? "gap-0.5 px-0.5 text-[10px] leading-none tracking-wide"
                : "gap-1.5 px-2 text-xs",
              isActive ? "text-white" : "text-[#710840]"
            )}
          >
            <ActiveCurrencyIcon
              currency={currency.type}
              size={isIconOnly ? 16 : isCompact ? 14 : 18}
              className="shrink-0"
            />
            {!isIconOnly && <span className={cn(isCompact && "truncate")}>{currency.label}</span>}
          </button>
        );
      })}
    </div>
  );
};

export default GuestCurrencyToggle;
