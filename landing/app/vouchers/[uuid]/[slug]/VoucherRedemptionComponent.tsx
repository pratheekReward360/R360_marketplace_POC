"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { useContent } from "@/Provider/ContentProvider";

interface VoucherRedemptionComponentProps {
  voucherProduct?: any;
  variant?: "default" | "modal";
}

export default function VoucherRedemptionComponent({
  voucherProduct,
  variant = "default",
}: VoucherRedemptionComponentProps) {
  const { t } = useContent();
  const isModal = variant === "modal";
  const howToUseRef = useRef<HTMLDivElement>(null);
  const termsRef = useRef<HTMLDivElement>(null);
  const helplineRef = useRef<HTMLDivElement>(null);

  // Determine which tabs have CMS data
  const hasHowToUse = !!voucherProduct?.howToUse;
  const hasTerms = !!voucherProduct?.terms;
  const hasHelpline = !!voucherProduct?.helpline;

  // Determine initial active tab - use first available tab
  const getInitialTab = (): "redeem" | "terms" | "helpline" | null => {
    if (hasHowToUse) return "redeem";
    if (hasTerms) return "terms";
    if (hasHelpline) return "helpline";
    return null;
  };

  const [activeTab, setActiveTab] = useState<"redeem" | "terms" | "helpline" | null>(
    getInitialTab()
  );

  // Update active tab when voucherProduct changes
  useEffect(() => {
    setActiveTab(getInitialTab());
  }, [voucherProduct?.howToUse, voucherProduct?.terms, voucherProduct?.helpline]);

  // Extract scripts from HTML and return cleaned HTML
  const extractScriptsAndCleanHtml = (html: string) => {
    if (!html) return { cleanedHtml: html, scripts: [] };
    const scriptRegex = /<script[^>]*>([\s\S]*?)<\/script>/gi;
    const scripts: string[] = [];
    let match;
    let cleanedHtml = html;

    while ((match = scriptRegex.exec(html)) !== null) {
      scripts.push(match[1]);
      cleanedHtml = cleanedHtml.replace(match[0], "");
    }

    return { cleanedHtml, scripts };
  };

  const runSafeOnclick = (code: string, button: Element) => {
    const trimmed = code.trim().replace(/;+\s*$/, "");
    if (!trimmed) return;

    const clipboardMatch = trimmed.match(
      /^navigator\.clipboard\.writeText\(\s*(['"])([\s\S]*?)\1\s*\)$/
    );
    if (clipboardMatch) {
      void navigator.clipboard.writeText(clipboardMatch[2]);
      return;
    }

    const callMatch = trimmed.match(/^([a-zA-Z_$][\w$]*)\(\s*([\s\S]*?)\s*\)$/);
    if (!callMatch) return;

    const fnName = callMatch[1];
    const argsRaw = callMatch[2].trim();
    const fn = (window as unknown as Record<string, unknown>)[fnName];
    if (typeof fn !== "function") return;

    if (!argsRaw) {
      (fn as () => void)();
      return;
    }
    if (argsRaw === "this") {
      (fn as (el: Element) => void).call(button, button);
      return;
    }
    const stringArg = argsRaw.match(/^(['"])([\s\S]*?)\1$/);
    if (stringArg) {
      (fn as (arg: string) => void)(stringArg[2]);
    }
  };

  // Execute scripts and attach event listeners
  const executeScriptsAndAttachListeners = (
    scripts: string[],
    containerRef: React.RefObject<HTMLDivElement | null>
  ) => {
    if (!containerRef.current) return;
    scripts.forEach((scriptContent) => {
      try {
        const script = document.createElement("script");
        script.textContent = scriptContent;
        document.head.appendChild(script);
        document.head.removeChild(script);
      } catch {
        // ignore malformed CMS scripts
      }
    });

    requestAnimationFrame(() => {
      if (!containerRef.current) return;

      const buttons = containerRef.current.querySelectorAll("button[onclick]");
      buttons.forEach((button) => {
        const onclickAttr = button.getAttribute("onclick");
        if (onclickAttr) {
          button.removeAttribute("onclick");
          const handleClick = (e: Event) => {
            e.preventDefault();
            e.stopPropagation();
            try {
              runSafeOnclick(onclickAttr, button);
            } catch {
              // ignore failed CMS handlers
            }
          };
          button.addEventListener("click", handleClick);
        }
      });
    });
  };

  // Process all content with useMemo to recalculate when content changes
  const howToUseData = useMemo(() => {
    return voucherProduct?.howToUse
      ? extractScriptsAndCleanHtml(voucherProduct.howToUse)
      : { cleanedHtml: "", scripts: [] };
  }, [voucherProduct?.howToUse]);

  const termsData = useMemo(() => {
    return voucherProduct?.terms
      ? extractScriptsAndCleanHtml(voucherProduct.terms)
      : { cleanedHtml: "", scripts: [] };
  }, [voucherProduct?.terms]);

  const helplineData = useMemo(() => {
    return voucherProduct?.helpline
      ? extractScriptsAndCleanHtml(voucherProduct.helpline)
      : { cleanedHtml: "", scripts: [] };
  }, [voucherProduct?.helpline]);

  // Create a mapping of tabs to their data and refs
  const tabDataMap = useMemo(() => {
    return {
      redeem: { data: howToUseData, ref: howToUseRef, hasContent: hasHowToUse },
      terms: { data: termsData, ref: termsRef, hasContent: hasTerms },
      helpline: { data: helplineData, ref: helplineRef, hasContent: hasHelpline },
    };
  }, [howToUseData, termsData, helplineData, hasHowToUse, hasTerms, hasHelpline]);

  // Generic script + onclick wiring for any active tab
  useEffect(() => {
    if (!activeTab) return;

    const tabInfo = tabDataMap[activeTab];
    if (!tabInfo || !tabInfo.hasContent) return;

    // Use requestAnimationFrame and setTimeout to ensure DOM is ready
    let timer: NodeJS.Timeout | null = null;
    const frameId = requestAnimationFrame(() => {
      timer = setTimeout(() => {
        if (tabInfo.ref.current) {
          executeScriptsAndAttachListeners(tabInfo.data.scripts, tabInfo.ref);
        }
      }, 150);
    });

    return () => {
      cancelAnimationFrame(frameId);
      if (timer) clearTimeout(timer);
    };
  }, [activeTab, tabDataMap]);

  // Common styles for active/inactive tabs
  const activeClass = "text-[#ED1164] font-bold border-b-2 border-[#ED1164]";
  const inactiveClass = "text-[#6E6E6E] font-normal hover:text-[#282828]";

  const renderRedemptionContent = () => {
    if (!voucherProduct?.howToUse) return null;

    return (
      <div className="animate-in fade-in duration-300">
        <div
          ref={howToUseRef}
          className={`prose max-w-none text-gray-800 text-justify prose-p:text-justify prose-li:text-justify ${isModal ? "[&>*:first-child]:mt-0" : ""}`}
          dangerouslySetInnerHTML={{ __html: howToUseData.cleanedHtml }}
        />
      </div>
    );
  };

  const renderTermsContent = () => {
    if (!voucherProduct?.terms) return null;

    return (
      <div className="animate-in fade-in duration-300">
        <div
          ref={termsRef}
          className="prose max-w-none text-gray-800 text-justify prose-p:text-justify prose-li:text-justify"
          dangerouslySetInnerHTML={{ __html: termsData.cleanedHtml }}
        />
      </div>
    );
  };

  const renderHelplineContent = () => {
    if (!voucherProduct?.helpline) return null;

    return (
      <div className="animate-in fade-in duration-300">
        <div
          ref={helplineRef}
          className="prose max-w-none text-gray-800 text-justify prose-p:text-justify prose-li:text-justify"
          dangerouslySetInnerHTML={{ __html: helplineData.cleanedHtml }}
        />
      </div>
    );
  };

  // Don't render anything if no CMS data is available
  if (!hasHowToUse && !hasTerms && !hasHelpline) {
    return null;
  }

  return (
    <div
      className={`w-full bg-white ${isModal ? "flex flex-col md:h-full md:min-h-0" : "max-w-2xl mx-auto"}`}
    >
      <div
        className={`flex items-center gap-6 sm:gap-8 border-b border-[#E5E5E5] shrink-0 ${
          isModal ? "" : "mb-6"
        }`}
      >
        {hasHowToUse && (
          <button
            id="how-to-redeem-tab"
            onClick={() => setActiveTab("redeem")}
            className={`-mb-px pb-3 text-sm sm:text-base transition-colors relative ${
              activeTab === "redeem" ? activeClass : inactiveClass
            }`}
          >
            {t("voucher-redemption", "tabs.howToRedeem")}
          </button>
        )}
        {hasTerms && (
          <button
            id="terms-of-use-tab"
            onClick={() => setActiveTab("terms")}
            className={`-mb-px pb-3 text-sm sm:text-base transition-colors relative ${
              activeTab === "terms" ? activeClass : inactiveClass
            }`}
          >
            {t("voucher-redemption", "tabs.termsOfUse")}
          </button>
        )}
        {hasHelpline && (
          <button
            id="helpline-tab"
            onClick={() => setActiveTab("helpline")}
            className={`-mb-px pb-3 text-sm sm:text-base transition-colors relative ${
              activeTab === "helpline" ? activeClass : inactiveClass
            }`}
          >
            {t("voucher-redemption", "tabs.helpline")}
          </button>
        )}
      </div>

      <div className={isModal ? "md:flex-1 md:min-h-0 md:overflow-y-auto" : ""}>
        {activeTab === "redeem" && renderRedemptionContent()}
        {activeTab === "terms" && renderTermsContent()}
        {activeTab === "helpline" && renderHelplineContent()}
      </div>
    </div>
  );
}
