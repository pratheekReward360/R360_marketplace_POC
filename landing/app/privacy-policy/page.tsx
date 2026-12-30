"use client";

import { Breadcrumb } from "@/components/ui/breadcrumb";
import { ProseContentSkeleton } from "@/components/ProseContentSkeleton";
import { useContent } from "@/Provider/ContentProvider";
import { useGetPrivacyPolicyContent } from "@/apis/cms/cmsApis";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";

export default function PrivacyPage() {
  const { t } = useContent();
  const { data, isLoading, isError, error } = useGetPrivacyPolicyContent();

  return (
    <div>
      <Breadcrumb
        items={[
          { label: t("privacy-policy", "breadcrumb.home"), href: "/" },
          { label: t("privacy-policy", "breadcrumb.privacyPolicy") },
        ]}
      />

      <main className="page-main-container px-5 md:px-0 mt-2">
        {isLoading && <ProseContentSkeleton />}

        {isError && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-6 text-destructive">
            {error?.message ??
              t("privacy-policy", "loadError") ??
              "Failed to load privacy policy content."}
          </div>
        )}

        {data?.html && (
          <div
            className="privacy-policy-content prose prose-foreground max-w-none"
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
