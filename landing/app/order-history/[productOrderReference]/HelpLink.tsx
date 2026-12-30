"use client";

import React, { ReactElement, useState, useEffect } from "react";
import { ChevronRight, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useContent } from "@/Provider/ContentProvider";
import { VoucherFAQ } from "@/components/frequentlyAskedQuestions";
import { lockBodyScroll, unlockBodyScroll } from "@/lib/bodyScrollLock";

interface HelpLinkProps {
  className?: string;
}

function HelpLink({ className }: HelpLinkProps): ReactElement {
  const { t } = useContent();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const scrollY = lockBodyScroll();
    return () => unlockBodyScroll(scrollY);
  }, [isOpen]);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={cn(
          "w-full text-left p-5 lg:px-0 flex items-center justify-between transition-colors gap-3 py-6 mt-2",
          className
        )}
      >
        <div className="flex items-center font-bold text-gray-900 gap-3 text-[15px]">
          <Info strokeWidth={2} className="size-[22px]" />
          <span>{t("order-history", "helpLink.text") || "Need help with this order?"}</span>
        </div>

        <ChevronRight className="size-5 text-gray-900" />
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-end md:justify-center p-0 md:p-5"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="bg-white w-full md:w-[60vw] md:max-h-[85vh] rounded-t-2xl md:rounded-2xl overflow-hidden flex flex-col shadow-xl animate-in slide-in-from-bottom-full md:slide-in-from-bottom-4 duration-300 relative z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center p-5 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">
                {t("order-history", "helpLink.modalTitle") || "Need Help?"}
              </h2>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 transition-colors"
                title={t("common", "buttons.close") || "Close"}
                aria-label={t("common", "buttons.close") || "Close"}
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="px-5 overflow-y-auto max-h-[70vh] md:max-h-[60vh] custom-scrollbar bg-white">
              <VoucherFAQ slug="faq-order-details" showCategories={false} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default HelpLink;
