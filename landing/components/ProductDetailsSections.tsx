"use client";

import React from "react";
import { useContent } from "@/Provider/ContentProvider";

interface ProductDetailsSectionsProps {
  productDetails: {
    shortDescription?: string | null;
    longDescription?: string | null;
    terms?: string | null;
    howToUse?: string | null;
    warranty?: string | null;
    returnPolicy?: string | null;
    packageContents?: string | null;
    additionalInfo?: string | null;
    [key: string]: any;
  };
  specifications?: Array<{ name: string; value: string }>;
}

function isJSON(str: string): boolean {
  try {
    JSON.parse(str);
    return true;
  } catch {
    return false;
  }
}

function isHTML(str: string): boolean {
  const htmlRegex = /<[a-z][\s\S]*>/i;
  return htmlRegex.test(str);
}

function renderContent(value: any): React.ReactNode {
  if (value === null || value === undefined || value === "") return null;

  if (typeof value === "string" && value.toLowerCase().trim() === "nan") return null;

  if (Array.isArray(value)) {
    if (value.length === 0) return null;

    if (typeof value[0] === "object" && value[0] !== null) {
      return (
        <div className="space-y-4">
          {value.map((item, index) => (
            <div key={index} className="border-b border-neutral-200 pb-4 last:border-b-0 last:pb-0">
              {typeof item === "object" && item !== null ? (
                <div className="grid grid-cols-1 md:grid-cols-[35%_65%] gap-y-3 text-sm lg:text-base">
                  {Object.entries(item).map(([key, val]) => (
                    <React.Fragment key={key}>
                      <p className="text-neutral-500 font-medium">{String(key)}</p>
                      <p className="break-words text-justify">{renderContent(val)}</p>
                    </React.Fragment>
                  ))}
                </div>
              ) : (
                <p className="text-justify">{String(item)}</p>
              )}
            </div>
          ))}
        </div>
      );
    }

    return (
      <ul className="list-disc list-outside pl-5 space-y-2 text-sm lg:text-base text-justify">
        {value.map((item, index) => (
          <li key={index} className="text-gray-800">
            {String(item)}
          </li>
        ))}
      </ul>
    );
  }

  if (typeof value === "object" && value !== null) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-[35%_65%] gap-y-3 text-sm lg:text-base">
        {Object.entries(value).map(([key, val]) => (
          <React.Fragment key={key}>
            <p className="text-neutral-500 font-medium">{String(key)}</p>
            <p className="break-words text-justify">{renderContent(val)}</p>
          </React.Fragment>
        ))}
      </div>
    );
  }

  const stringValue = String(value);

  if (isJSON(stringValue)) {
    try {
      return renderContent(JSON.parse(stringValue));
    } catch {
      // fallthrough
    }
  }

  if (isHTML(stringValue)) {
    return (
      <div
        className="prose max-w-none text-gray-800 text-justify prose-p:text-justify prose-li:text-justify prose-headings:text-gray-900 prose-p:text-gray-800 prose-ul:text-gray-800 prose-ol:text-gray-800 prose-li:text-gray-800"
        dangerouslySetInnerHTML={{ __html: stringValue }}
      />
    );
  }

  return (
    <div className="text-sm lg:text-base text-gray-800 whitespace-pre-wrap break-words text-justify">
      {stringValue}
    </div>
  );
}

export default function ProductDetailsSections({
  productDetails,
  specifications,
}: ProductDetailsSectionsProps) {
  const { t } = useContent();

  const getFieldValue = (fieldNames: string[]): any => {
    for (const fieldName of fieldNames) {
      if (productDetails[fieldName] !== undefined && productDetails[fieldName] !== null) {
        return productDetails[fieldName];
      }
    }
    return null;
  };

  const sections: Array<{
    key: string;
    title: string;
    content: React.ReactNode;
    show: boolean;
  }> = [
    {
      key: "short-description",
      title: t("product", "productDetails.shortDescription") || "Short Description",
      content: renderContent(getFieldValue(["shortDescription", "short_description"])),
      show: true,
    },
    {
      key: "long-description",
      title: t("product", "productDetails.longDescription") || "Description",
      content: renderContent(getFieldValue(["longDescription", "long_description"])),
      show: true,
    },
    {
      key: "specifications",
      title: t("product", "productDetails.specifications") || "Specifications",
      content:
        specifications && specifications.length ? (
          <div className="grid grid-cols-1 md:grid-cols-[35%_65%] gap-y-3 text-sm lg:text-base">
            {specifications.map((spec, index) => (
              <React.Fragment key={`${spec.name}-${index}`}>
                <p className="text-neutral-500 font-medium">{spec.name}</p>
                <p className="break-words text-justify">{spec.value}</p>
              </React.Fragment>
            ))}
          </div>
        ) : null,
      show: !!(specifications && specifications.length),
    },
    {
      key: "additional-info",
      title: t("product", "productDetails.additionalInfo") || "Additional Information",
      content: renderContent(getFieldValue(["additionalInfo", "additional_info"])),
      show: true,
    },
    {
      key: "terms",
      title: t("product", "productDetails.terms") || "Terms & Conditions",
      content: renderContent(getFieldValue(["terms", "Terms"])),
      show: true,
    },
    {
      key: "how-to-use",
      title: t("product", "productDetails.howToUse") || "How to Use",
      content: renderContent(getFieldValue(["howToUse", "howtouse", "how_to_use"])),
      show: true,
    },
    {
      key: "warranty",
      title: t("product", "productDetails.warranty") || "Warranty",
      content: renderContent(getFieldValue(["warranty", "Warranty"])),
      show: true,
    },
    {
      key: "return-policy",
      title: t("product", "productDetails.returnPolicy") || "Return Policy",
      content: renderContent(getFieldValue(["returnPolicy", "return_policy", "returnpolicy"])),
      show: true,
    },
    {
      key: "package-contents",
      title: t("product", "productDetails.packageContents") || "Package Contents",
      content: renderContent(
        getFieldValue(["packageContents", "package_contents", "packagecontents"])
      ),
      show: true,
    },
  ].map((s) => ({ ...s, show: s.show && !!s.content }));

  const visible = sections.filter((s) => s.show);
  if (!visible.length) return null;

  return (
    <div className="w-full mt-8 space-y-6">
      {visible.map((section) => (
        <div key={section.key} className="w-full">
          {/* Simple bold heading (screen-style) */}
          <h3 className="text-base lg:text-xl font-semibold text-black">{section.title}</h3>
          <div
            className={`mt-2 ${
              section.key === "how-to-use"
                ? "[&_ul]:list-disc [&_ul]:list-outside [&_ul]:pl-5 [&_ul]:my-1 [&_ol]:list-disc [&_ol]:list-outside [&_ol]:pl-5 [&_ol]:my-1"
                : ""
            }`}
          >
            {section.content}
          </div>
        </div>
      ))}
    </div>
  );
}
