"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useEmergencyNotification } from "@/hooks/useEmergencyNotification";
import { useOffline } from "@/hooks/useOffline";

const EmergencyNotification: React.FC = () => {
  const { isVisible, content } = useEmergencyNotification();
  const isOffline = useOffline();
  const [contentWidth, setContentWidth] = useState(0);
  const [containerWidth, setContainerWidth] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!isVisible || !content) return;

    const container = containerRef.current;
    const contentEl = contentRef.current;
    if (!container || !contentEl) return;

    const measure = () => {
      setContentWidth(contentEl.scrollWidth);
      setContainerWidth(container.clientWidth);
    };

    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(contentEl);
    window.addEventListener("resize", measure);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [content, isVisible]);

  const shouldScroll = contentWidth > containerWidth && containerWidth > 0;
  const duration = Math.max(contentWidth / 50, 10);

  return (
    <AnimatePresence>
      {isVisible && content && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.3, ease: "easeInOut" }}
          className="bg-[#fff3cd] text-black w-full overflow-hidden z-[60] fixed left-0 right-0 shadow-md max-h-screen"
          style={{ top: isOffline ? "40px" : "0px" }}
        >
          <div className="mx-auto px-4 py-2 sm:px-6 lg:px-8 flex items-center justify-between min-h-[40px] max-h-screen overflow-y-auto">
            <div
              className={cn(
                "flex-1 relative flex items-center overflow-y-hidden",
                shouldScroll ? "overflow-x-auto" : "overflow-x-hidden"
              )}
              ref={containerRef}
            >
              <motion.div
                animate={shouldScroll ? { x: [0, -(contentWidth + 48)] } : { x: 0 }}
                transition={
                  shouldScroll
                    ? {
                        duration: duration,
                        repeat: Infinity,
                        ease: "linear",
                      }
                    : { duration: 0 }
                }
                className={cn(
                  "flex items-center gap-12 shrink-0 whitespace-nowrap [&_*]:inline [&_*]:whitespace-nowrap",
                  shouldScroll ? "w-max pr-12" : "w-full justify-center"
                )}
              >
                <div
                  ref={contentRef}
                  className="inline-block"
                  dangerouslySetInnerHTML={{ __html: content }}
                />
                {shouldScroll && (
                  <div
                    className="inline-block"
                    dangerouslySetInnerHTML={{ __html: content }}
                    aria-hidden="true"
                  />
                )}
              </motion.div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default EmergencyNotification;
