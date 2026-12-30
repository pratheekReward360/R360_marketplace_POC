"use client";

import React from "react";
import { useContent } from "@/Provider/ContentProvider";
import { properPath } from "@/lib/pathUtils";

function FromPointsPossibilities() {
  const { t } = useContent();
  return (
    <div className="w-full rounded-lg overflow-hidden">
      <img
        src={properPath("/assets/pointsToPossibilities.svg")}
        alt={t("common", "images.fromPointsPossibilities")}
        width={500}
        height={500}
        className="w-full h-auto object-contain"
      />
    </div>
  );
}

export default FromPointsPossibilities;
