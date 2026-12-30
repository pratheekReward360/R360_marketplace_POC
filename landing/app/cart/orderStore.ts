import { create } from "zustand";

interface OrderStore {
  shippingAddressId?: string;
  shippingEmailId?: string;
  shippingPhoneId?: string;

  canAccessPayment: boolean;

  paymentResponseData?: any;

  setShippingAddressId: (shippingId: string) => void;
  setShippingEmailId: (emailId?: string) => void;
  setShippingPhoneId: (phoneId?: string) => void;

  setCanAccessPayment: (canAccess: boolean) => void;

  setPaymentResponseData: (data: any) => void;
}

export const useOrderStore = create<OrderStore>((set) => ({
  shippingAddressId: undefined,
  canAccessPayment: false,
  paymentResponseData: undefined,

  setShippingAddressId: (shippingId: string) => set({ shippingAddressId: shippingId }),

  setShippingEmailId: (emailId?: string) => set({ shippingEmailId: emailId }),

  setShippingPhoneId: (phoneId?: string) => set({ shippingPhoneId: phoneId }),

  setCanAccessPayment: (canAccess: boolean) => set({ canAccessPayment: canAccess }),

  setPaymentResponseData: (data: any) => set({ paymentResponseData: data }),
}));
