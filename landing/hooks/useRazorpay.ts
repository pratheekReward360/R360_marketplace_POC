import type { CurrencyType } from "@/apis/lms/entities";
import { trackPaymentModalDismissed, trackPaymentModalOpened } from "@/lib/analytics/events";

export interface RazorpayPaymentParams {
  options: Record<string, any>;
  successCallbackHandler: (response: any) => void;
  onDismiss: () => void;
  /** Analytics: order reference and currency for payment modal events */
  trackingParams?: {
    order_reference?: string;
    currencyType?: CurrencyType;
  };
}

export function useRazorpay() {
  const loadRazorpayScript = () => {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => reject(new Error("Failed to load Razorpay script"));
      document.body.appendChild(script);
    });
  };

  const handlePayment = async ({
    options,
    successCallbackHandler,
    onDismiss,
    trackingParams,
  }: RazorpayPaymentParams) => {
    try {
      await loadRazorpayScript();

      options.handler = successCallbackHandler;
      options.modal = {
        confirm_close: true,
        ondismiss: () => {
          trackPaymentModalDismissed({
            order_reference: trackingParams?.order_reference,
            currencyType: trackingParams?.currencyType,
            dismiss_reason: "closed",
          });
          onDismiss();
        },
      };

      const razorpay = new (window as any).Razorpay(options);
      razorpay.open();

      trackPaymentModalOpened({
        order_reference: trackingParams?.order_reference,
        currencyType: trackingParams?.currencyType,
        payment_gateway: "razorpay",
      });
    } catch (error) {}
  };

  return { handlePayment };
}
