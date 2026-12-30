"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Mail } from "lucide-react";
import { RiCustomerService2Line } from "@remixicon/react";
import { useRouter } from "next/navigation";
import { useContent } from "@/Provider/ContentProvider";
import { useGetContactUsContent, useGetFaqContent } from "@/apis/cms/cmsApis";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";
import { DsSkeleton } from "@am92/react-design-system";
import type { FaqCategory, FaqItem } from "@/app/api/cms/cmsService";
import { cn } from "@/lib/utils";
import { Breadcrumb } from "@/components/ui/breadcrumb";

interface ContactInfoItem {
  type: "email" | "mobile";
  value: string;
}

function extractContactInfo(html: string): ContactInfoItem[] {
  if (!html || typeof window === "undefined") return [];
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    const allText = doc.body.textContent ?? "";

    const emailLink = Array.from(doc.querySelectorAll("a")).find((link) => {
      const text = link.textContent?.trim() ?? "";
      const href = link.getAttribute("href") ?? "";
      return (
        /^mailto:/i.test(href) ||
        /@/.test(text) ||
        /support|contact/i.test(text) ||
        /support|contact/i.test(href)
      );
    });

    const emailValue = (
      emailLink?.textContent?.trim() ||
      emailLink?.getAttribute("href")?.replace(/^mailto:/i, "") ||
      ""
    ).replace(/\s+/g, " ");

    const phoneMatch = allText.match(
      /(\+?\d[\d\s\-()]{8,}\d(?:\s*\|\s*\+?\d[\d\s\-()]{8,}\d)+|\+?\d[\d\s\-()]{8,}\d)/m
    );
    const phoneValue = phoneMatch?.[0]?.replace(/\s+/g, " ").trim() ?? "";

    const items: ContactInfoItem[] = [];
    if (emailValue) items.push({ type: "email", value: emailValue });
    if (phoneValue) items.push({ type: "mobile", value: phoneValue });

    return items;
  } catch (error) {
    return [];
  }
}

function FaqCategoryHeading({ category }: { category: FaqCategory }) {
  if (category.nameIsHtml) {
    return (
      <div
        className="faq-category-heading text-[#1F1F1F] mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:underline [&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:first:mt-0"
        dangerouslySetInnerHTML={{ __html: category.name }}
      />
    );
  }

  return (
    <h3 className="text-lg font-semibold underline text-[#1F1F1F] mt-6 mb-2 first:mt-0">
      {category.name}
    </h3>
  );
}

function FaqQuestionsList({
  items,
  idPrefix,
  openFaqKey,
  onToggle,
}: {
  items: FaqItem[];
  idPrefix: string;
  openFaqKey: string | null;
  onToggle: (key: string) => void;
}) {
  return (
    <>
      {items.map((faq, index) => {
        const itemKey = `${idPrefix}-${index}`;
        const isOpen = openFaqKey === itemKey;
        return (
          <div key={itemKey} className="border-b border-[#E5E5E5]">
            <button
              type="button"
              className="w-full py-5 text-left flex items-center justify-between gap-4"
              onClick={() => onToggle(itemKey)}
            >
              <span
                className="text-base font-bold leading-6 tracking-[0.24px] text-[#1F1F1F]"
                dangerouslySetInnerHTML={{ __html: faq.question ?? "" }}
              />
              <ChevronRight
                className={cn(
                  "size-5 text-[#1F1F1F] transition-transform duration-200 shrink-0",
                  isOpen && "rotate-90"
                )}
              />
            </button>

            {isOpen && (
              <div className="pb-5 text-sm leading-6 text-[#525252] prose prose-sm max-w-none">
                {faq.answerList?.length ? (
                  <ol className="list-decimal ml-5 space-y-2">
                    {faq.answerList.map((step, i) => (
                      <li key={i}>
                        <span dangerouslySetInnerHTML={{ __html: step ?? "" }} />
                      </li>
                    ))}
                  </ol>
                ) : faq.answer ? (
                  <div dangerouslySetInnerHTML={{ __html: faq.answer }} />
                ) : null}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

export default function FaqPage() {
  const { t } = useContent();
  const router = useRouter();
  const [openFaqKey, setOpenFaqKey] = useState<string | null>(null);

  const {
    data: contactData,
    isLoading: isContactLoading,
    isError: isContactError,
    error: contactError,
  } = useGetContactUsContent();

  const {
    data: faqData,
    isLoading: isFaqLoading,
    isError: isFaqError,
    error: faqError,
  } = useGetFaqContent("Footer-FAQs");

  const contactInfo = useMemo(
    () => extractContactInfo(contactData?.html ?? ""),
    [contactData?.html]
  );

  const topLevelItems = faqData?.items ?? [];
  const categories = faqData?.categories ?? [];
  const hasCategories = categories.length > 0;
  const hasTopLevelItems = topLevelItems.length > 0;
  const hasFaqContent = hasTopLevelItems || categories.some((cat) => cat.questions.length > 0);

  const handleFaqToggle = (key: string) => {
    setOpenFaqKey((current) => (current === key ? null : key));
  };

  return (
    <div className="bg-[#F3F3F3] min-h-screen">
      <div className="hidden lg:block">
        <Breadcrumb
          items={[
            { label: t("contact-us", "breadcrumb.home") ?? t("common", "labels.home"), href: "/" },
            { label: t("common", "labels.help") },
          ]}
        />
      </div>

      <div className="lg:hidden flex items-center gap-3 px-5 py-4 border-b border-[#E5E5E5]">
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) {
              router.back();
              return;
            }
            router.push("/");
          }}
          aria-label={t("common", "ui.breadcrumb.goBack")}
        >
          <ChevronLeft className="size-6 text-[#1F1F1F]" />
        </button>
        <span className="text-sm font-semibold text-[#1F1F1F]">{t("common", "labels.help")}</span>
      </div>

      <main className="page-main-container w-container-responsive px-0 lg:px-0 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_346px] lg:gap-8">
          <aside className="order-1 lg:order-2 px-5 lg:px-0 pt-6 lg:pt-0">
            <h2 className="text-[26px] font-semibold text-[#1F1F1F] mb-4">
              {t("faq", "contactDetailsTitle")}
            </h2>

            {isContactLoading && (
              <div className="border border-[#E5E5E5] rounded-[4px] p-3 space-y-3">
                {Array.from({ length: 2 }).map((_, idx) => (
                  <div key={idx} className="space-y-2">
                    <DsSkeleton variant="text" animation="wave" sx={{ width: "40%", height: 20 }} />
                    <DsSkeleton variant="text" animation="wave" sx={{ width: "85%", height: 16 }} />
                  </div>
                ))}
              </div>
            )}

            {isContactError && (
              <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-destructive text-sm">
                {contactError?.message ??
                  t("faq", "contactDetailsLoadError") ??
                  "Failed to load contact details."}
              </div>
            )}

            {!isContactLoading && !isContactError && contactInfo.length > 0 && (
              <div className="w-full lg:w-[346px] min-h-[148px] border border-[#E5E5E5] rounded-[4px] p-3 flex flex-col gap-3">
                {contactInfo.map((item) => (
                  <div key={item.type}>
                    <div className="flex items-center gap-2 text-[#1F1F1F] font-bold text-base leading-6 tracking-[0.24px]">
                      {item.type === "email" ? (
                        <Mail className="size-[17px] text-[#4A4A4A]" />
                      ) : (
                        <RiCustomerService2Line className="size-[17px] text-[#4A4A4A]" />
                      )}
                      <span>
                        {item.type === "email"
                          ? t("order-history", "contact.email")
                          : t("order-history", "contact.mobile")}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-5 text-[#525252]">{item.value}</p>
                  </div>
                ))}
              </div>
            )}

            {!isContactLoading && !isContactError && !contactData?.html && (
              <p className="text-muted-foreground">
                {t("contact-us", "noContent") ?? "No contact details available."}
              </p>
            )}
          </aside>

          <div className="order-2 lg:hidden h-6 bg-[#E7E7E7] mt-5" />

          <section className="order-3 lg:order-1 px-5 lg:px-0 pt-7 lg:pt-0">
            <div className="w-full">
              <h2 className="text-[26px] font-semibold text-[#1F1F1F] mb-2">
                {faqData?.title ?? t("faq", "title")}
              </h2>

              {isFaqLoading && (
                <div className="mt-2 border-t border-[#E5E5E5]">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="py-5 border-b border-[#E5E5E5]">
                      <DsSkeleton
                        variant="text"
                        animation="wave"
                        sx={{ width: "70%", height: 20 }}
                      />
                    </div>
                  ))}
                </div>
              )}

              {isFaqError && (
                <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-destructive text-sm mt-3">
                  {faqError?.message ?? t("faq", "loadError") ?? "Failed to load FAQ."}
                </div>
              )}

              {!isFaqLoading && !isFaqError && hasFaqContent && (
                <div className="border-t border-[#E5E5E5]">
                  {hasTopLevelItems && (
                    <FaqQuestionsList
                      items={topLevelItems}
                      idPrefix="item"
                      openFaqKey={openFaqKey}
                      onToggle={handleFaqToggle}
                    />
                  )}

                  {hasCategories &&
                    categories.map((category, catIndex) => (
                      <div key={`category-${catIndex}`}>
                        <FaqCategoryHeading category={category} />
                        {category.questions.length > 0 && (
                          <FaqQuestionsList
                            items={category.questions}
                            idPrefix={`cat-${catIndex}`}
                            openFaqKey={openFaqKey}
                            onToggle={handleFaqToggle}
                          />
                        )}
                      </div>
                    ))}
                </div>
              )}

              {!isFaqLoading && !isFaqError && !hasFaqContent && (
                <p className="text-muted-foreground mt-3">
                  {t("faq", "noContent") ?? "No FAQ available."}
                </p>
              )}
            </div>
          </section>
        </div>
      </main>

      <ScrollToTopButton />
    </div>
  );
}
