"use client";

import React, { useMemo, useState } from "react";
import Image from "@/components/ImageWithFallback";
// Removed react-inner-image-zoom; using plain Image for larger preview
import { X } from "lucide-react";
import "@/app/globals.css";
import { useContent } from "@/Provider/ContentProvider";

/* Adjust to your shadcn dialog exports / paths */
import {
  DialogRoot,
  DialogContent,
  DialogTrigger,
  DialogClose,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ProductImageModalProps {
  thumbnailSrc: string;
  largeSrc?: string;
  images?: string[];
  alt?: string;
  trigger?: React.ReactNode;
  children?: React.ReactNode;
}

export default function ProductImagePopover({
  thumbnailSrc,
  largeSrc,
  images,
  alt = "Product image",
  trigger,
  children,
}: ProductImageModalProps) {
  const { t } = useContent();
  const [index, setIndex] = useState(0);
  // Removed hover detection and zoomType; no interactive zoom

  const gallery = useMemo(() => {
    if (images && images.length > 0) return images;
    const fallback = largeSrc || thumbnailSrc;
    return [fallback];
  }, [images, largeSrc, thumbnailSrc]);

  const mainSrc = gallery[index] ?? thumbnailSrc;

  return (
    <DialogRoot>
      <DialogTrigger asChild>
        {trigger ? (
          <div className="cursor-zoom-in">{trigger}</div>
        ) : children ? (
          children
        ) : (
          <button
            aria-label={t("product", "productPage.imageViewer.close")}
            className="w-[120px] h-[120px] rounded overflow-hidden focus:outline-none focus:ring-2 focus:ring-ring cursor-zoom-in"
          >
            <div className="relative w-full h-full">
              <Image src={thumbnailSrc} alt={alt} fill className="object-cover" />
            </div>
          </button>
        )}
      </DialogTrigger>

      <DialogContent
        showCloseButton={false}
        className="z-50 grid w-full max-w-[min(90vw,680px)] translate-x-[-50%] translate-y-[-50%] gap-0 rounded-2xl border-0 bg-transparent p-0 shadow-none"
      >
        <div className="relative overflow-hidden rounded-2xl bg-white shadow-2xl">
          <DialogHeader>
            <DialogTitle className="sr-only">
              {alt || t("product", "productPage.imageViewer.title")}
            </DialogTitle>
          </DialogHeader>

          <DialogClose asChild>
            <button
              aria-label={t("product", "productPage.imageViewer.close")}
              className="absolute right-4 top-4 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/80 text-gray-800 shadow hover:bg-white"
            >
              <X className="h-5 w-5" />
            </button>
          </DialogClose>

          <div className="flex flex-col md:flex-row">
            <div className="flex flex-1 items-center justify-center bg-gray-50 p-4 md:p-6">
              <div className="relative w-full max-w-[520px] md:max-w-[600px] aspect-square">
                <Image
                  src={mainSrc}
                  alt={alt || "Product image"}
                  fill
                  className="object-contain rounded"
                />
              </div>
            </div>

            {gallery.length > 1 && (
              <aside className="border-t md:border-t-0 md:border-l md:w-48 md:min-w-[180px] bg-white p-4">
                <div className="mb-3 hidden md:block">
                  <h3 className="text-sm font-semibold text-gray-900">{alt}</h3>
                  <p className="mt-1 text-xs text-gray-500">
                    {t("product", "productPage.imageViewer.chooseAngle")}
                  </p>
                </div>

                <div className="flex gap-3 overflow-x-auto md:flex-col md:overflow-y-auto md:pr-1">
                  {gallery.map((src, i) => (
                    <button
                      key={src + i}
                      onClick={() => setIndex(i)}
                      className={`group relative flex h-20 w-20 md:w-full items-center justify-center overflow-hidden rounded border transition-shadow focus:outline-none ${
                        i === index ? "ring-2 ring-offset-1 ring-primary" : "hover:shadow-md"
                      }`}
                      aria-label={t("product", "productPage.imageViewer.showImage", {
                        index: i + 1,
                      })}
                    >
                      {/* <div className="relative h-full w-full">
                        <Image src={src} alt={`${alt} ${i + 1}`} fill className="object-cover" />
                      </div> */}

                      {i === index && (
                        <span className="absolute left-1 top-1 rounded bg-primary px-1 text-[10px] text-white">
                          {t("product", "productPage.imageViewer.selected")}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {/* Removed zoom meta since interactive zoom is no longer used */}
              </aside>
            )}
          </div>

          {gallery.length > 1 && (
            <div className="flex gap-2 border-t bg-white p-3 md:hidden">
              {gallery.map((src, i) => (
                <button
                  key={`mobile-${src}-${i}`}
                  onClick={() => setIndex(i)}
                  className={`relative h-14 w-14 flex-shrink-0 overflow-hidden rounded border ${
                    i === index ? "ring-2 ring-offset-1 ring-primary" : ""
                  }`}
                  aria-label={t("product", "productPage.imageViewer.showImage", { index: i + 1 })}
                >
                  {/* <Image src={src} alt={`${alt} thumbnail ${i + 1}`} fill className="object-cover" /> */}
                </button>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </DialogRoot>
  );
}
