"use client";
import Image from "@/components/ImageWithFallback";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { X } from "lucide-react";
import { DsSkeleton } from "@am92/react-design-system";
import { CategoryTileComponent } from "@/common/cmsEntities/edgeRewardsHome";
import { useContent } from "@/Provider/ContentProvider";
import { mediaUrl } from "@/lib/cms/strapiAdapter";

interface AllCategoriesProps {
  categoryTile: CategoryTileComponent;
  isLoading?: boolean;
}

export default function AllCategories({ categoryTile, isLoading }: AllCategoriesProps) {
  const { t } = useContent();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [searchTerm, setSearchTerm] = useState("");

  const handleCategoryClick = (imageLink: string) => {
    if (!imageLink) return;
    const route = `/store/${imageLink.toLowerCase()}`;
    startTransition(() => {
      router.push(route);
    });
  };

  // Function to handle loading state
  if (isLoading) {
    return (
      <div className="w-full p-4">
        <DsSkeleton
          variant="text"
          animation="wave"
          sx={{ width: "144px", height: "32px", marginBottom: "24px" }}
        />
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div key={idx} className="flex flex-col items-center p-3">
              <DsSkeleton
                variant="rectangular"
                animation="wave"
                sx={{
                  width: "64px",
                  height: "64px",
                  borderRadius: "8px",
                  marginBottom: "8px",
                }}
              />
              <DsSkeleton variant="text" animation="wave" sx={{ width: "96px", height: "16px" }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Filter categories based on search term
  const filterCategories = (categories: any[]) => {
    if (!searchTerm) return categories;
    return categories.filter((cat) =>
      cat?.header?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  };

  const categories = categoryTile?.CategoryRC || [];
  const filteredCategories = filterCategories(categories);

  // If there are no categories at all, show a message
  if (!categories.length) {
    return (
      <div className="w-full p-4 text-center">
        <h2 className="text-2xl font-semibold mb-6">
          {t("landing-page", "viewAllCategory.title")}
        </h2>
        <div className="py-12 text-gray-500">
          {t("landing-page", "viewAllCategory.noCategoriesAvailable")}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-semibold">{t("landing-page", "viewAllCategory.title")}</h2>
        <div className="relative">
          <input
            type="text"
            placeholder={t("landing-page", "viewAllCategory.searchPlaceholder")}
            className="px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-pink-500"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button
              className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-500"
              onClick={() => setSearchTerm("")}
            >
              <X size={18} />
            </button>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {filteredCategories.length === 0 ? (
          <div className="col-span-full text-center py-8 text-gray-500">
            {t("landing-page", "viewAllCategory.noCategoriesFound", { query: searchTerm })}
          </div>
        ) : (
          filteredCategories.map((category) => (
            <div
              key={category.id}
              className="flex flex-col items-center justify-center text-center cursor-pointer bg-gray-50 rounded-lg p-3 hover:shadow-md transition-all border border-gray-100"
              onClick={() => handleCategoryClick(category.imageLink || "")}
            >
              <div className="w-16 h-16 relative mb-2">
                {mediaUrl(category.image) && (
                  <Image
                    src={mediaUrl(category.image)}
                    alt={category.header}
                    fill
                    className="object-contain"
                    sizes="(max-width: 768px) 33vw, 100px"
                  />
                )}
              </div>
              <span className="text-sm font-medium">{category.header}</span>
            </div>
          ))
        )}
      </div>

      {filteredCategories.length > 0 && (
        <div className="flex justify-center mt-8">
          <p className="text-gray-500">
            {t("landing-page", "viewAllCategory.showingCategories", {
              count: filteredCategories.length,
              plural:
                filteredCategories.length === 1
                  ? t("landing-page", "viewAllCategory.category")
                  : t("landing-page", "viewAllCategory.categories"),
              query: searchTerm || "",
            })}
            {searchTerm
              ? ` ${t("landing-page", "viewAllCategory.matching", { query: searchTerm })}`
              : ""}
          </p>
        </div>
      )}
    </div>
  );
}
