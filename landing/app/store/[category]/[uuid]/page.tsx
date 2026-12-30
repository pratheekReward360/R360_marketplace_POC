"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { DsSkeleton } from "@am92/react-design-system";
import { useContent } from "@/Provider/ContentProvider";

export default function ProductRedirectPage() {
  const params = useParams();
  const router = useRouter();
  const { t } = useContent();

  useEffect(() => {
    // Redirect to the detailed product page with a default slug
    // This allows backward compatibility with existing [category]/[uuid] links
    if (params.category && params.uuid) {
      router.push(`/store/${params.category}/${params.uuid}/details`);
    }
  }, [params.category, params.uuid, router]);

  return (
    <div>
      <Breadcrumb
        items={[
          { label: t("common", "labels.home") ?? "Home", href: "/" },
          { label: t("store", "breadcrumb.store") ?? "Store", href: "/store" },
          { label: String(params.category ?? ""), href: "#" },
        ]}
      />
      <main className="page-main-container">
        <div className="flex flex-col gap-6 max-w-4xl">
          <DsSkeleton
            variant="text"
            animation="wave"
            sx={{ width: "60%", height: "32px", maxWidth: "400px" }}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <DsSkeleton
              variant="rectangular"
              animation="wave"
              sx={{ width: "100%", aspectRatio: "3/4", borderRadius: "8px" }}
            />
            <div className="space-y-4">
              <DsSkeleton variant="text" animation="wave" sx={{ width: "100%", height: "24px" }} />
              <DsSkeleton variant="text" animation="wave" sx={{ width: "80%", height: "20px" }} />
              <DsSkeleton variant="text" animation="wave" sx={{ width: "60%", height: "20px" }} />
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{ width: "140px", height: "44px", borderRadius: "8px", marginTop: "16px" }}
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
