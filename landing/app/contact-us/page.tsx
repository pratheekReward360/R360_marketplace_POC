"use client";

import { Breadcrumb } from "@/components/ui/breadcrumb";
import { ProseContentSkeleton } from "@/components/ProseContentSkeleton";
import { useContent } from "@/Provider/ContentProvider";
import { useGetContactUsContent } from "@/apis/cms/cmsApis";

export default function ContactPage() {
  const { t } = useContent();
  const { data, isLoading, isError, error } = useGetContactUsContent();

  return (
    <div>
      <Breadcrumb
        items={[
          { label: t("contact-us", "breadcrumb.home"), href: "/" },
          { label: t("contact-us", "breadcrumb.contactUs") },
        ]}
      />

      <main className="page-main-container">
        {isLoading && <ProseContentSkeleton />}

        {isError && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-6 text-destructive">
            {error?.message ?? t("contact-us", "loadError") ?? "Failed to load contact us content."}
          </div>
        )}

        {data?.html && (
          <div
            className="contact-us-content prose prose-foreground max-w-none"
            dangerouslySetInnerHTML={{ __html: data.html }}
          />
        )}

        {!isLoading && !isError && !data?.html && (
          <p className="text-muted-foreground">
            {t("contact-us", "noContent") ?? "No content available."}
          </p>
        )}
      </main>
    </div>
  );
}
