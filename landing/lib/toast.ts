"use client";

import { getGlobalStatusModal } from "@/Provider/StatusModalProvider";
import type { StatusModalVariant, StatusModalButton } from "@/Provider/StatusModalProvider";

type ToastVariant = "default" | "success" | "error" | "info" | "warning";

type ToastDisplay = "modal" | "toast";

interface ToastOptions {
  description?: string;
  id?: string | number;
  duration?: number;
  productImage?: string | null;
  redeemType?: string | null;
  buttons?: StatusModalButton[];
  autoCloseMs?: number;
  disableClose?: boolean;
  display?: ToastDisplay;
}

interface Toast {
  (message: string, options?: ToastOptions): string | number;
  success: (message: string, options?: ToastOptions) => string | number;
  error: (message: string, options?: ToastOptions) => string | number;
  info: (message: string, options?: ToastOptions) => string | number;
  warning: (message: string, options?: ToastOptions) => string | number;
  loading: (message: string, options?: ToastOptions) => string | number;
  dismiss: (id?: string | number) => void;
}

const variantMap: Record<ToastVariant, StatusModalVariant> = {
  default: "info",
  success: "success",
  error: "error",
  info: "info",
  warning: "warning",
};

let toastCounter = 0;

const defaultModalButtons: StatusModalButton[] = [
  {
    label: "OK",
    onClick: () => {},
    variant: "primary",
  },
];

/** Top-right toasts never show action buttons; centered modals may. */
function resolveToastButtons(
  display: ToastDisplay,
  options?: ToastOptions
): StatusModalButton[] | undefined {
  if (display === "toast") {
    return undefined;
  }

  if (options?.buttons !== undefined) {
    return options.buttons;
  }

  return display === "modal" ? defaultModalButtons : undefined;
}

const createToast = (variant: ToastVariant) => {
  return (message: string, options?: ToastOptions): string | number => {
    const { show } = getGlobalStatusModal();
    if (!show) {
      return "";
    }

    toastCounter++;
    const id = options?.id ?? `status-modal-${toastCounter}`;

    const modalVariant = variantMap[variant] || "info";

    const display = options?.display ?? "modal";
    const buttons = resolveToastButtons(display, options);

    show({
      variant: modalVariant,
      message,
      description: options?.description,
      productImage: options?.productImage,
      redeemType: options?.redeemType,
      buttons,
      display,
      autoCloseMs: options?.autoCloseMs ?? options?.duration ?? (display === "toast" ? 4000 : 5000),
      disableClose: options?.disableClose,
    });

    return id;
  };
};

const toast: Toast = Object.assign(createToast("default"), {
  success: createToast("success"),
  error: createToast("error"),
  info: createToast("info"),
  warning: createToast("warning"),
  loading: (message: string, options?: ToastOptions): string | number => {
    const { show } = getGlobalStatusModal();
    if (!show) {
      return "";
    }

    toastCounter++;
    const id = options?.id ?? `status-modal-${toastCounter}`;

    const display = options?.display ?? "modal";

    show({
      variant: "info",
      message,
      description: options?.description,
      productImage: options?.productImage,
      redeemType: options?.redeemType,
      buttons: resolveToastButtons(display, options),
      display,
      autoCloseMs: 0, // loading doesn't auto-close
    });

    return id;
  },
  dismiss: (_id?: string | number) => {
    const { close } = getGlobalStatusModal();
    if (close) close();
  },
}) as Toast;

export { toast };
export type { ToastOptions, ToastDisplay };
