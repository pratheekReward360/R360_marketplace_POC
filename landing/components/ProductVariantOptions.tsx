"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useContent } from "@/Provider/ContentProvider";
import { usePreviewMode, withPreviewHref } from "@/hooks/usePreviewMode";

type VariantOption = {
  name?: string;
  slug?: string;
  colour?: string;
  color?: string;
  size?: string;
  storage?: string;
  [key: string]: any;
};

function normalizeOptions(value: any): VariantOption[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v) => v && typeof v === "object");
}

function normalizeHref(href: string): string {
  if (!href) return href;
  if (href.startsWith("/")) return href;
  if (href.startsWith("store/")) return `/${href}`;
  return href;
}

function resolveVariantHref(
  rawSlug: string,
  categorySlug: string | undefined,
  currentUuid: string | undefined,
  optionProductId?: string | undefined
): string {
  const slug = String(rawSlug || "").trim();
  if (!slug) return "";

  if (slug.startsWith("http://") || slug.startsWith("https://")) return slug;
  if (slug.startsWith("/") || slug.startsWith("store/")) return normalizeHref(slug);

  const id = String(optionProductId || "").trim() || currentUuid;
  if (categorySlug && id) return `/store/${categorySlug}/${id}/${slug}`;

  return `/${slug}`;
}

function isLikelyColor(value: any): value is string {
  if (typeof value !== "string") return false;
  const s = value.trim();
  if (!s) return false;
  return s.startsWith("#") || s.startsWith("rgb(") || s.startsWith("hsl(");
}

function getColorSwatch(opt: VariantOption): string | null {
  const c = opt.colour ?? opt.color;
  if (isLikelyColor(c)) return c.trim();
  return null;
}

function humanLabel(maybeTranslated: any, fallback: string) {
  const s = String(maybeTranslated ?? "").trim();
  if (!s) return fallback;
  if (s.includes(".")) return fallback;
  return s;
}

function isVariantOutOfStock(opt: VariantOption): boolean {
  if (
    opt?.lmsProductInfo &&
    typeof opt.lmsProductInfo === "object" &&
    "isInStock" in opt.lmsProductInfo
  ) {
    return opt.lmsProductInfo.isInStock === false;
  }
  if (typeof opt?.isInStock === "boolean") return !opt.isInStock;
  return false;
}

function sortVariantsInStockFirst<T extends VariantOption>(options: T[]): T[] {
  return [...options].sort((a, b) => {
    const aOut = isVariantOutOfStock(a);
    const bOut = isVariantOutOfStock(b);
    if (aOut === bOut) return 0;
    return aOut ? 1 : -1; // in-stock first
  });
}

export default function ProductVariantOptions({
  productDetails,
  categorySlug,
  currentUuid,
}: {
  productDetails: any;
  categorySlug?: string;
  currentUuid?: string;
}) {
  const { t } = useContent();
  const pathname = usePathname();
  const isPreviewMode = usePreviewMode();

  const variantColor = normalizeOptions(
    productDetails?.variant_color ?? productDetails?.variantColor ?? productDetails?.variants_color
  );
  const variantSize = normalizeOptions(
    productDetails?.variant_size ?? productDetails?.variantSize ?? productDetails?.variants_size
  );
  const variantStorage = normalizeOptions(
    productDetails?.variant_storage ??
      productDetails?.variantStorage ??
      productDetails?.variants_storage
  );

  const hasAny = variantColor.length || variantSize.length || variantStorage.length;
  if (!hasAny) return null;

  const pathSegments = (pathname || "").split("?")[0].split("#")[0].split("/").filter(Boolean);
  const currentLastSegment =
    pathSegments[pathSegments.length - 1] === "preview"
      ? pathSegments[pathSegments.length - 2]
      : pathSegments[pathSegments.length - 1];
  const pathnameWithoutPreview =
    pathSegments[pathSegments.length - 1] === "preview"
      ? `/${pathSegments.slice(0, -1).join("/")}`
      : pathname;

  const Group = ({
    label,
    options,
    mode,
  }: {
    label: string;
    options: VariantOption[];
    mode: "color" | "chip";
  }) => {
    if (!options.length) return null;

    const sortedOptions = sortVariantsInStockFirst(options);

    return (
      <div className="space-y-2">
        <div className="text-sm font-semibold text-gray-900">{label}</div>
        <div className="flex flex-wrap gap-2">
          {sortedOptions.map((opt, idx) => {
            const name = String(opt?.name ?? "").trim();
            const rawSlug = String(opt?.slug ?? "").trim();
            const optionProductId = String(opt?.productId ?? opt?.uuid ?? "").trim() || undefined;
            const href = withPreviewHref(
              resolveVariantHref(rawSlug, categorySlug, currentUuid, optionProductId),
              isPreviewMode
            );
            const hrefWithoutPreview = href.replace(/\/preview\/?$/, "");
            const active =
              (!!rawSlug && rawSlug === currentLastSegment) ||
              (!!hrefWithoutPreview &&
                normalizeHref(hrefWithoutPreview) === pathnameWithoutPreview);

            const outOfStock = isVariantOutOfStock(opt);
            const baseClass =
              "inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors";

            const className = cn(
              baseClass,
              active
                ? "border-black bg-black/5 text-black"
                : "border-neutral-200 hover:border-neutral-400",
              outOfStock && "opacity-50"
            );

            const content =
              mode === "color" ? (
                <>
                  <span
                    className={cn(
                      "h-4 w-4 shrink-0 rounded-full border border-neutral-300",
                      !getColorSwatch(opt) && "bg-neutral-200"
                    )}
                    style={
                      getColorSwatch(opt) ? { backgroundColor: getColorSwatch(opt)! } : undefined
                    }
                    aria-hidden="true"
                  />
                  <span className="truncate max-w-[12rem]" title={name || rawSlug}>
                    {name || rawSlug}
                  </span>
                </>
              ) : (
                <span className="truncate max-w-[12rem]" title={name || rawSlug}>
                  {name || rawSlug}
                </span>
              );

            if (href.startsWith("http://") || href.startsWith("https://")) {
              return (
                <a
                  key={`${rawSlug || name || "opt"}-${idx}`}
                  href={href}
                  className={className}
                  aria-current={active ? "page" : undefined}
                  target="_blank"
                  rel="noreferrer"
                >
                  {content}
                </a>
              );
            }

            return (
              <Link
                key={`${rawSlug || name || "opt"}-${idx}`}
                href={href || "#"}
                className={className}
                aria-current={active ? "page" : undefined}
                prefetch={false}
              >
                {content}
              </Link>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="mt-4 space-y-4 max-w-[520px]">
      <Group
        label={humanLabel(t("product", "productVariants.color"), "Color")}
        options={variantColor}
        mode="color"
      />
      <Group
        label={humanLabel(t("product", "productVariants.size"), "Size")}
        options={variantSize}
        mode="chip"
      />
      <Group
        label={humanLabel(t("product", "productVariants.storage"), "Storage")}
        options={variantStorage}
        mode="chip"
      />
    </div>
  );
}
