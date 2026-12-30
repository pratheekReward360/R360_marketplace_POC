"use client";

import React, { useEffect, useRef } from "react";
import Image from "@/components/ImageWithFallback";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import RedeemTypePills from "@/components/RedeemTypePills";

export type StatusModalVariant = "success" | "error" | "warning" | "info";

export interface StatusModalButton {
  label: string;
  onClick: () => void;
  variant?: "primary" | "outline";
}

export type StatusModalDisplay = "modal" | "toast";

export interface StatusModalConfig {
  variant: StatusModalVariant;
  message: string;
  description?: string;
  productImage?: string | null;
  redeemType?: string | null;
  buttons?: StatusModalButton[];
  autoCloseMs?: number;
  disableClose?: boolean;
  display?: StatusModalDisplay;
}

interface StatusModalProps {
  config: StatusModalConfig | null;
  onClose: () => void;
}

const variantConfig: Record<
  StatusModalVariant,
  { icon: React.ReactNode; color: string; bgColor: string; borderColor: string }
> = {
  success: {
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="12" fill="#16A34A" />
        <path
          d="M7 12.5L10.5 16L17 9"
          stroke="white"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
    color: "#16A34A",
    bgColor: "#F0FDF4",
    borderColor: "#BBF7D0",
  },
  error: {
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="12" fill="#DC2626" />
        <path d="M8 8L16 16M16 8L8 16" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
    color: "#DC2626",
    bgColor: "#FEF2F2",
    borderColor: "#FECACA",
  },
  warning: {
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="12" fill="#F59E0B" />
        <path d="M12 7V13" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="12" cy="16.5" r="1.5" fill="white" />
      </svg>
    ),
    color: "#F59E0B",
    bgColor: "#FFFBEB",
    borderColor: "#FDE68A",
  },
  info: {
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="12" fill="#2563EB" />
        <circle cx="12" cy="7.5" r="1.5" fill="white" />
        <path d="M12 11V17" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
    color: "#2563EB",
    bgColor: "#EFF6FF",
    borderColor: "#BFDBFE",
  },
};

const StatusModal: React.FC<StatusModalProps> = ({ config, onClose }) => {
  const isMobile = useIsMobile();
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (!config?.disableClose && config?.autoCloseMs && config.autoCloseMs > 0) {
      timerRef.current = setTimeout(() => {
        onClose();
      }, config.autoCloseMs);
    }

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [config, onClose]);

  useEffect(() => {
    if (!config || config.disableClose) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [config, onClose]);

  if (!config) return null;

  const {
    variant,
    message,
    description,
    productImage,
    redeemType,
    buttons,
    display = "modal",
  } = config;
  const vConfig = variantConfig[variant];
  const displayImage = productImage || null;
  const isToast = display === "toast";
  const actionButtons = buttons && buttons.length > 0 ? buttons : undefined;
  const showVoucherLayout = !!displayImage && !!redeemType;

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (isToast) return;
    if (e.target === e.currentTarget) {
      if (config.disableClose) return;
      onClose();
    }
  };

  const renderButtons = () =>
    actionButtons ? (
      <div className="status-modal__buttons">
        {actionButtons.map((btn, index) => (
          <Button
            key={index}
            variant={btn.variant === "primary" ? "default" : "outline"}
            className={`status-modal__button ${
              btn.variant === "primary"
                ? "status-modal__button--primary"
                : "status-modal__button--outline"
            }`}
            onClick={() => {
              btn.onClick();
              if (!config.disableClose) {
                onClose();
              }
            }}
          >
            {btn.label}
          </Button>
        ))}
      </div>
    ) : null;

  const content = showVoucherLayout ? (
    <>
      <div className="status-modal__header">
        <span className="status-modal__icon">{vConfig.icon}</span>
        <span className="status-modal__message" style={{ color: vConfig.color }}>
          {message}
        </span>
      </div>

      <div className="status-modal__product-row">
        <div className="status-modal__image-container status-modal__image-container--bordered">
          <Image
            src={displayImage}
            alt="Product"
            width={64}
            height={64}
            className="status-modal__product-image"
          />
        </div>

        <div className="status-modal__text-section">
          {description && <p className="status-modal__product-title">{description}</p>}
          <RedeemTypePills redeemType={redeemType} className="mt-1.5" />
        </div>
      </div>

      {renderButtons()}
    </>
  ) : (
    <>
      <div className="status-modal__body">
        <div className="status-modal__image-container">
          {displayImage ? (
            <Image
              src={displayImage}
              alt="Product"
              width={64}
              height={64}
              className="status-modal__product-image"
            />
          ) : (
            <div
              className="status-modal__general-image"
              style={{ backgroundColor: vConfig.bgColor }}
            >
              {vConfig.icon}
            </div>
          )}
        </div>

        <div className="status-modal__text-section">
          <div className="status-modal__message-row">
            {displayImage && <span className="status-modal__icon">{vConfig.icon}</span>}
            <span className="status-modal__message" style={{ color: vConfig.color }}>
              {message}
            </span>
          </div>
          {description && <p className="status-modal__description">{description}</p>}
        </div>
      </div>

      {renderButtons()}
    </>
  );

  if (isToast) {
    return (
      <div className="status-toast__container" role="status" aria-live="polite">
        <div className="status-toast__card" ref={modalRef}>
          <button
            className="status-toast__close"
            onClick={!config.disableClose ? onClose : undefined}
            aria-label="Close"
            type="button"
          >
            <X className="w-4 h-4" />
          </button>
          {content}
        </div>
      </div>
    );
  }

  if (isMobile) {
    return (
      <div
        className="status-modal__overlay status-modal__overlay--mobile"
        onClick={handleOverlayClick}
      >
        <button
          className="status-modal__close-floating"
          onClick={!config.disableClose ? onClose : undefined}
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>
        <div className="status-modal__sheet" ref={modalRef}>
          {content}
        </div>
      </div>
    );
  }

  return (
    <div
      className="status-modal__overlay status-modal__overlay--desktop"
      onClick={handleOverlayClick}
    >
      <div className="status-modal__dialog" ref={modalRef}>
        <button
          className="status-modal__close"
          onClick={!config.disableClose ? onClose : undefined}
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
        {content}
      </div>
    </div>
  );
};

export default StatusModal;
