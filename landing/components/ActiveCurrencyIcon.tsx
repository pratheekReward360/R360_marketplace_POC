import { CurrencyType } from "@/apis/lms/entities";
import { ReactElement } from "react";
import Image from "@/components/ImageWithFallback";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { getCurrencyIconPath } from "@/lib/currencyIcons";

interface ActiveCurrencyIconProps {
  currency?: CurrencyType;
  size?: number;
  className?: string;
}

function ActiveCurrencyIcon({
  currency,
  size = 28,
  className,
}: ActiveCurrencyIconProps): ReactElement {
  const { activeCurrency } = useActiveCurrency();

  const coinIcon = getCurrencyIconPath(currency || activeCurrency);

  return (
    <Image src={coinIcon} alt={""} width={size} height={size} priority className={className} />
  );
}

export default ActiveCurrencyIcon;
