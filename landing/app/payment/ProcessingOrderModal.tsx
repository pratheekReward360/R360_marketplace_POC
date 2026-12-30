"use client";

import React from "react";
import { DialogRoot, DialogPortal, DialogOverlay } from "@/components/ui/dialog";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import Image from "@/components/ImageWithFallback";
import { cn } from "@/lib/utils";
import { useContent } from "@/Provider/ContentProvider";
import { properPath } from "@/lib/pathUtils";
import { useIsMobile } from "@/hooks/use-mobile";

interface ProcessingOrderModalProps {
  open: boolean;
}

const ProcessingOrderModal: React.FC<ProcessingOrderModalProps> = ({ open }) => {
  const { t } = useContent();
  const isMobile = useIsMobile();

  const handleOpenChange = () => {
    // Prevent closing from outside
  };

  return (
    <DialogRoot open={open} onOpenChange={handleOpenChange}>
      <DialogPortal>
        <DialogOverlay className="bg-black/70" />

        <DialogPrimitive.Content
          className={cn(
            "z-[60] flex min-h-[320px] flex-col items-center justify-between border bg-white p-8 shadow-lg duration-200",
            "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            isMobile
              ? "fixed bottom-0 left-0 right-0 w-full max-w-none translate-x-0 translate-y-0 rounded-t-2xl data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom"
              : "fixed top-[50%] left-[50%] mx-4 w-full max-w-md translate-x-[-50%] translate-y-[-50%] rounded-lg data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
          )}
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <DialogPrimitive.Title className="sr-only">
            {t("payment", "processingModal.title")}
          </DialogPrimitive.Title>
          <div className="flex flex-col items-center gap-4">
            <div className="w-full flex justify-center mb-2">
              <Image
                src={properPath("/assets/payment-processing-illustration.png")}
                alt={t("payment", "processingModal.title")}
                width={220}
                height={160}
                className="object-contain hourglass-spin"
              />
            </div>

            <h2 className="text-xl font-bold text-black text-center">
              {t("payment", "processingModal.title")}
            </h2>

            <p className="text-base text-[#6E6E6E] text-center">
              {t("payment", "processingModal.description")}
            </p>
          </div>

          <div className="mt-6 w-full flex justify-center" />
        </DialogPrimitive.Content>
      </DialogPortal>
    </DialogRoot>
  );
};

export default ProcessingOrderModal;
