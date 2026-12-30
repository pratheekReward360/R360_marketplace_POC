"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { DsSkeleton } from "@am92/react-design-system";
import { useContent } from "@/Provider/ContentProvider";
import { useGetFaqContent } from "@/apis/cms/cmsApis";
import type { FaqItem } from "@/app/api/cms/cmsService";

function FaqSkeleton() {
  return (
    <div className="space-y-4">
      <DsSkeleton
        variant="text"
        animation="wave"
        sx={{ width: "60%", height: "36px", maxWidth: "320px", marginBottom: "16px" }}
      />
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="border rounded-lg overflow-hidden">
          <div className="p-4 flex items-center justify-between">
            <DsSkeleton
              variant="text"
              animation="wave"
              sx={{ width: i % 2 === 0 ? "90%" : "75%", height: "20px" }}
            />
            <DsSkeleton
              variant="circular"
              animation="wave"
              sx={{ width: "20px", height: "20px", flexShrink: 0 }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

interface VoucherFAQProps {
  slug?: string;
  showCategories?: boolean;
}

function FaqItemContent({ faq }: { faq: FaqItem }) {
  return (
    <>
      {faq.answerList?.length ? (
        <ol className="list-decimal ml-5 space-y-2">
          {faq.answerList.map((step, i) => (
            <li key={i}>
              <span dangerouslySetInnerHTML={{ __html: step ?? "" }} />
            </li>
          ))}
        </ol>
      ) : faq.answer != null ? (
        <div className="faq-answer" dangerouslySetInnerHTML={{ __html: faq.answer }} />
      ) : null}
    </>
  );
}

function FaqAccordionItems({ items }: { items: FaqItem[] }) {
  return (
    <>
      {items.map((faq, index) => (
        <AccordionItem key={index} value={`item-${index}`}>
          <AccordionTrigger className="text-left text-base md:text-base font-medium hover:no-underline">
            <span
              className="faq-question"
              dangerouslySetInnerHTML={{ __html: faq.question ?? "" }}
            />
          </AccordionTrigger>
          <AccordionContent className="text-muted-foreground text-[#525252] text-sm md:text-base leading-relaxed prose prose-sm max-w-none [&_a]:text-primary [&_a]:underline">
            <FaqItemContent faq={faq} />
          </AccordionContent>
        </AccordionItem>
      ))}
    </>
  );
}

function FaqAccordion({
  items,
  allOpenDefault = false,
}: {
  items: FaqItem[];
  allOpenDefault?: boolean;
}) {
  const itemValues = items.map((_, i) => `item-${i}`);

  if (allOpenDefault) {
    return (
      <Accordion type="multiple" defaultValue={itemValues} className="w-full">
        <FaqAccordionItems items={items} />
      </Accordion>
    );
  }

  return (
    <Accordion
      type="single"
      collapsible
      defaultValue={items.length > 0 ? "item-0" : undefined}
      className="w-full"
    >
      <FaqAccordionItems items={items} />
    </Accordion>
  );
}

export const VoucherFAQ = ({ slug, showCategories = false }: VoucherFAQProps) => {
  const { t } = useContent();
  const { data, isLoading, isError, error } = useGetFaqContent(slug);
  const faqData = data?.items ?? [];
  const categories = data?.categories ?? [];
  const title = data?.title ?? t("faq", "title");

  const hasCategories = showCategories && categories.length > 0;
  const combinedQuestions: FaqItem[] = hasCategories
    ? faqData
    : [...faqData, ...categories.flatMap((c) => c.questions)];
  const hasFlatItems = combinedQuestions.length > 0;

  return (
    <section className="bg-background pb-4">
      <div className="container mx-auto px-4 md:px-0">
        <h2 className="text-2xl md:text-4xl font-bold text-foreground mb-0 md:mb-3">{title}</h2>

        {isLoading && <FaqSkeleton />}

        {isError && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-destructive text-sm">
            {error?.message ?? t("faq", "loadError") ?? "Failed to load FAQ."}
          </div>
        )}

        {!isLoading && !isError && hasCategories && (
          <div className="space-y-8">
            {faqData.length > 0 && <FaqAccordion items={faqData} allOpenDefault={false} />}
            {categories.map((category, catIndex) => (
              <div key={catIndex}>
                {category.nameIsHtml ? (
                  <div
                    className="faq-category-heading text-foreground mb-4 [&_h3]:text-lg [&_h3]:md:text-xl [&_h3]:font-semibold [&_h3]:underline [&_h3]:mt-6 [&_h3]:mb-3"
                    dangerouslySetInnerHTML={{ __html: category.name }}
                  />
                ) : (
                  <h3 className="text-lg md:text-xl font-semibold underline text-foreground mt-6 mb-3 first:mt-0">
                    {category.name}
                  </h3>
                )}
                {category.questions.length > 0 ? (
                  <FaqAccordion items={category.questions} allOpenDefault />
                ) : null}
              </div>
            ))}
          </div>
        )}

        {!isLoading && !isError && !hasCategories && hasFlatItems && (
          <FaqAccordion items={combinedQuestions} allOpenDefault={false} />
        )}

        {!isLoading && !isError && !hasCategories && !hasFlatItems && (
          <p className="text-muted-foreground">{t("faq", "noContent") ?? "No FAQ available."}</p>
        )}
      </div>
    </section>
  );
};
