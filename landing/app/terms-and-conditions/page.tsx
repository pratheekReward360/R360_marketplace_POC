"use client";

import { Breadcrumb } from "@/components/ui/breadcrumb";
import { ProseContentSkeleton } from "@/components/ProseContentSkeleton";
import { useContent } from "@/Provider/ContentProvider";
import { useGetTermsAndConditionsContent } from "@/apis/cms/cmsApis";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";

export default function TermsAndConditionsPage() {
  const { t } = useContent();
  const { data, isLoading, isError, error } = useGetTermsAndConditionsContent();

  return (
    <div>
      <Breadcrumb
        items={[
          { label: t("common", "labels.home") ?? "Home", href: "/" },
          { label: t("footer", "links.termsAndConditions") ?? "Terms & Conditions" },
        ]}
      />

      <main className="page-main-container px-5 md:px-0 mt-2">
        {isLoading && <ProseContentSkeleton />}

        {isError && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-6 text-destructive">
            {error?.message ??
              t("common", "messages.failedToLoadTermsAndConditions") ??
              "Failed to load terms and conditions content."}
          </div>
        )}

        {data?.html && (
          <div
            className="terms-and-conditions-content prose prose-foreground max-w-none"
            dangerouslySetInnerHTML={{ __html: data.html }}
          />
        )}

        {!isLoading && !isError && !data?.html && (
          <p className="text-muted-foreground">
            {t("privacy-policy", "noContent") ?? "No content available."}
          </p>
        )}
      </main>

      <ScrollToTopButton />
    </div>
  );
}
