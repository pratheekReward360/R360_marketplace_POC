"use client";

import React, { useState, useEffect } from "react";
import NextImage, { ImageProps as NextImageProps } from "next/image";
import { properPath } from "@/lib/pathUtils";

export interface ImageWithFallbackProps extends NextImageProps {
  fallbackType?: "product" | "avatar" | "banner";
  fallbackSrc?: string;
}

const ImageWithFallback = React.forwardRef<HTMLImageElement, ImageWithFallbackProps>(
  ({ src, fallbackType = "product", fallbackSrc, onError, ...rest }, ref) => {
    const [imgSrc, setImgSrc] = useState(src);
    const [hasError, setHasError] = useState(false);

    useEffect(() => {
      setImgSrc(src);
      setHasError(false);
    }, [src]);

    const getFallback = () => {
      if (fallbackSrc) return fallbackSrc;
      switch (fallbackType) {
        case "avatar":
          return properPath("/assets/ProfiledropdownBG.png");
        case "banner":
          return properPath("/assets/Deals_dayBG.png");
        case "product":
        default:
          return properPath("/assets/product-image-unavailable.png");
      }
    };

    const handleError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
      if (!hasError) {
        setImgSrc(getFallback());
        setHasError(true);
      }
      if (onError) {
        onError(e);
      }
    };

    const currentSrc = imgSrc || getFallback();

    return <NextImage ref={ref} src={currentSrc} onError={handleError} {...rest} />;
  }
);

ImageWithFallback.displayName = "ImageWithFallback";

export default ImageWithFallback;
