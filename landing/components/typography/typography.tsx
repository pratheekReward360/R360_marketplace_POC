"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Typography variants built from Tailwind font tokens
 * Matches design tokens in Figma / Tailwind config.
 */
const typographyVariants = cva("", {
  variants: {
    as: {
      h1: "scroll-m-20 text-5xl font-bold tracking-tight lg:text-6xl",
      h2: "scroll-m-20 text-4xl font-semibold tracking-tight",
      h3: "scroll-m-20 text-3xl font-semibold tracking-tight",
      h4: "scroll-m-20 text-2xl font-semibold tracking-tight",
      p: "text-base leading-7",
      small: "text-sm font-medium leading-none",
      blockquote: "mt-6 border-l-2 pl-6 italic text-muted-foreground",
      code: "relative rounded bg-muted px-[0.3rem] py-[0.2rem] font-mono text-sm",
      lead: "text-xl text-muted-foreground",
      large: "text-lg font-semibold",
    },
    size: {
      xs: "text-xs", // 12px
      sm: "text-sm", // 14px
      base: "text-base", // 16px
      lg: "text-lg", // 18px
      xl: "text-xl", // 20px
      "2xl": "text-2xl", // 24px
      "3xl": "text-3xl", // 30px
      "4xl": "text-4xl", // 36px
      "5xl": "text-5xl", // 48px
      "6xl": "text-6xl", // 60px
      "7xl": "text-7xl", // 72px
      "8xl": "text-8xl", // 96px
      "9xl": "text-9xl", // 128px
    },
    weight: {
      thin: "font-thin",
      extralight: "font-extralight",
      light: "font-light",
      normal: "font-normal",
      medium: "font-medium",
      semibold: "font-semibold",
      bold: "font-bold",
      extrabold: "font-extrabold",
      black: "font-[#282828]",
    },
    style: {
      italic: "italic",
      normal: "not-italic",
    },
    family: {
      sans: "font-sans",
      serif: "font-serif",
      mono: "font-mono",
    },
    color: {
      default: "text-black",
      muted: "text-muted-foreground",
      primary: "text-primary",
      secondary: "text-secondary",
      destructive: "text-destructive",
      "neutral-400": "text-neutral-400",
      black: "text-black",
      "axis-heading": "text-[#282828]",
    },
    align: {
      left: "text-left",
      center: "text-center",
      right: "text-right",
      justify: "text-justify",
    },
  },
  defaultVariants: {
    as: "p",
    size: "base",
    weight: "normal",
    family: "sans",
    style: "normal",
    color: "default",
    align: "left",
  },
});

export interface TypographyProps
  extends Omit<React.HTMLAttributes<HTMLElement>, "color" | "style">,
    Omit<VariantProps<typeof typographyVariants>, "as"> {
  as?: React.ElementType;
}

/**
 * Typography — a type-safe, accessible text component for consistent typography system.
 *
 * Example:
 * ```tsx
 * <Typography as="h1" size="5xl" weight="bold">
 *   Scalable Design System
 * </Typography>
 * ```
 */
export const Typography = React.forwardRef<HTMLElement, TypographyProps>(
  ({ as: Tag = "p", className, children, ...props }, ref) => {
    const Component = Tag as React.ElementType;
    return (
      <Component ref={ref} className={cn(typographyVariants(props), className)} {...props}>
        {children}
      </Component>
    );
  }
);

Typography.displayName = "Typography";
