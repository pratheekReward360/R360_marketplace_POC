"use client";

import * as React from "react";
import { ReactNode } from "react";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import { CheckIcon, ChevronDown, ChevronRightIcon, CircleIcon } from "lucide-react";

import Image from "@/components/ImageWithFallback";

import { cn } from "@/lib/utils";
import { useContent } from "@/Provider/ContentProvider";

function DropdownMenuRoot({
  open: controlledOpen,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Root>) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
  const open = controlledOpen ?? uncontrolledOpen;

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      setUncontrolledOpen((prev) => {
        if (prev === nextOpen) return prev;
        return nextOpen;
      });
      onOpenChange?.(nextOpen);
    },
    [onOpenChange]
  );

  React.useEffect(() => {
    if (open) {
      const handleScrollAttempt = (event: Event) => {
        const target = event.target as Node | null;
        if (!(target instanceof Element)) {
          handleOpenChange(false);
          return;
        }

        const dropdownContent = target.closest('[data-slot="dropdown-menu-content"]');
        if (!dropdownContent || !(dropdownContent instanceof HTMLElement)) {
          handleOpenChange(false);
          return;
        }

        const scrollContainer = dropdownContent;
        if (
          scrollContainer.scrollHeight > scrollContainer.clientHeight + 1 &&
          event instanceof WheelEvent
        ) {
          const atTop = scrollContainer.scrollTop <= 0;
          const atBottom =
            scrollContainer.scrollTop + scrollContainer.clientHeight >=
            scrollContainer.scrollHeight - 1;
          const scrollingUp = event.deltaY < 0;
          const scrollingDown = event.deltaY > 0;

          if ((scrollingUp && !atTop) || (scrollingDown && !atBottom)) {
            return;
          }

          event.preventDefault();
          return;
        }

        return;
      };
      window.addEventListener("wheel", handleScrollAttempt, { passive: false });
      window.addEventListener("touchmove", handleScrollAttempt, { passive: true });

      return () => {
        window.removeEventListener("wheel", handleScrollAttempt);
        window.removeEventListener("touchmove", handleScrollAttempt);
      };
    }
  }, [open, handleOpenChange]);

  return (
    <DropdownMenuPrimitive.Root
      data-slot="dropdown-menu"
      {...props}
      open={open}
      onOpenChange={handleOpenChange}
    />
  );
}

function DropdownMenuPortal({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Portal>) {
  return <DropdownMenuPrimitive.Portal data-slot="dropdown-menu-portal" {...props} />;
}

function DropdownMenuTrigger({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Trigger>) {
  return <DropdownMenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />;
}

const DropdownMenuContent = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content>
>(({ className, sideOffset = 4, ...props }, ref) => {
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        ref={ref}
        data-slot="dropdown-menu-content"
        sideOffset={sideOffset}
        className={cn(
          "bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-[8rem] origin-(--radix-dropdown-menu-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-md border p-1 shadow-md",
          className
        )}
        {...props}
      />
    </DropdownMenuPrimitive.Portal>
  );
});
DropdownMenuContent.displayName = "DropdownMenuContent";

function DropdownMenuGroup({ ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Group>) {
  return <DropdownMenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />;
}

function DropdownMenuItem({
  className,
  inset,
  variant = "default",
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Item> & {
  inset?: boolean;
  variant?: "default" | "destructive";
}) {
  return (
    <DropdownMenuPrimitive.Item
      data-slot="dropdown-menu-item"
      data-inset={inset}
      data-variant={variant}
      className={cn(
        "focus:bg-accent focus:text-accent-foreground data-[variant=destructive]:text-destructive data-[variant=destructive]:focus:bg-destructive/10 dark:data-[variant=destructive]:focus:bg-destructive/20 data-[variant=destructive]:focus:text-destructive data-[variant=destructive]:*:[svg]:!text-destructive [&_svg:not([class*='text-'])]:text-muted-foreground relative flex cursor-default items-center gap-2 px-2 py-1.5 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[inset]:pl-8 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    />
  );
}

function DropdownMenuCheckboxItem({
  className,
  children,
  checked,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.CheckboxItem>) {
  return (
    <DropdownMenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      className={cn(
        "focus:bg-accent focus:text-accent-foreground relative flex cursor-default items-center gap-2 rounded-sm py-1.5 pr-2 pl-8 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      checked={checked}
      {...props}
    >
      <span className="pointer-events-none absolute left-2 flex size-3.5 items-center justify-center">
        <DropdownMenuPrimitive.ItemIndicator>
          <CheckIcon className="size-4" />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
      {children}
    </DropdownMenuPrimitive.CheckboxItem>
  );
}

function DropdownMenuRadioGroup({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.RadioGroup>) {
  return <DropdownMenuPrimitive.RadioGroup data-slot="dropdown-menu-radio-group" {...props} />;
}

function DropdownMenuRadioItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.RadioItem>) {
  return (
    <DropdownMenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
      className={cn(
        "focus:bg-accent focus:text-accent-foreground relative flex cursor-default items-center gap-2 rounded-sm py-1.5 pr-2 pl-8 text-sm outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      <span className="pointer-events-none absolute left-2 flex size-3.5 items-center justify-center">
        <DropdownMenuPrimitive.ItemIndicator>
          <CircleIcon className="size-2 fill-current" />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
      {children}
    </DropdownMenuPrimitive.RadioItem>
  );
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Label> & {
  inset?: boolean;
}) {
  return (
    <DropdownMenuPrimitive.Label
      data-slot="dropdown-menu-label"
      data-inset={inset}
      className={cn("px-2 py-1.5 text-sm font-medium data-[inset]:pl-8", className)}
      {...props}
    />
  );
}

function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
  return (
    <DropdownMenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={cn("bg-border -mx-1 my-1 h-px", className)}
      {...props}
    />
  );
}

function DropdownMenuShortcut({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="dropdown-menu-shortcut"
      className={cn("text-muted-foreground ml-auto text-xs tracking-widest", className)}
      {...props}
    />
  );
}

function DropdownMenuSub({ ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Sub>) {
  return <DropdownMenuPrimitive.Sub data-slot="dropdown-menu-sub" {...props} />;
}

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.SubTrigger> & {
  inset?: boolean;
}) {
  return (
    <DropdownMenuPrimitive.SubTrigger
      data-slot="dropdown-menu-sub-trigger"
      data-inset={inset}
      className={cn(
        "focus:bg-accent focus:text-accent-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground flex cursor-default items-center rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-[inset]:pl-8",
        className
      )}
      {...props}
    >
      {children}
      <ChevronRightIcon className="ml-auto size-4" />
    </DropdownMenuPrimitive.SubTrigger>
  );
}

function DropdownMenuSubContent({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.SubContent>) {
  return (
    <DropdownMenuPrimitive.SubContent
      data-slot="dropdown-menu-sub-content"
      className={cn(
        "bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 min-w-[8rem] origin-(--radix-dropdown-menu-content-transform-origin) overflow-hidden rounded-md border p-1 shadow-lg",
        className
      )}
      {...props}
    />
  );
}

export interface DropdownItems {
  label: string;
  value: string;
  icon?: string | ReactNode;
}

export interface DropdownMenuProps {
  menuItems: DropdownItems[];
  value?: string;
  onChange: (value?: string) => void;
  modal?: boolean;
  triggerPrefix?: string;
  placeholder?: string;
  showCheckbox?: boolean;
  hideScrollbar?: boolean;
  showBottomScrollShadow?: boolean;
  classNames?: {
    menuItem?: string;
    trigger?: string;
    content?: string;
  };
}

function DropdownMenu({
  menuItems,
  value,
  onChange,
  modal = true,
  triggerPrefix,
  placeholder,
  showCheckbox = true,
  hideScrollbar = true,
  showBottomScrollShadow = false,
  classNames,
}: DropdownMenuProps) {
  const { t } = useContent();
  const defaultPlaceholder = placeholder || t("common", "ui.dropdown.selectPlaceholder");
  const selectedItem = menuItems.find((item) => item.value === value);
  const [isOpen, setIsOpen] = React.useState(false);
  const [showScrollShadow, setShowScrollShadow] = React.useState(false);
  const contentRef = React.useRef<HTMLDivElement | null>(null);

  const updateScrollShadow = React.useCallback(() => {
    const element = contentRef.current;
    if (!element) {
      setShowScrollShadow(false);
      return;
    }

    const hasOverflow = element.scrollHeight > element.clientHeight + 1;
    const hasMoreBelow = element.scrollTop + element.clientHeight < element.scrollHeight - 1;
    setShowScrollShadow(hasOverflow && hasMoreBelow);
  }, []);

  React.useEffect(() => {
    if (!showBottomScrollShadow) return;
    if (!isOpen) {
      setShowScrollShadow(false);
      return;
    }

    const frameId = requestAnimationFrame(updateScrollShadow);
    return () => cancelAnimationFrame(frameId);
  }, [isOpen, menuItems.length, showBottomScrollShadow, updateScrollShadow]);

  return (
    <DropdownMenuRoot modal={modal} open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "min-w-66 font-semibold cursor-pointer bg-white border border-gray-300 rounded-md pl-4 p-3 text-sm",
            classNames?.trigger
          )}
        >
          <span className="flex min-w-0 items-center justify-between gap-2">
            {selectedItem?.icon ? (
              <span className="flex min-w-0 items-center gap-2">
                {typeof selectedItem.icon === "string" ? (
                  <span className="relative size-7 -my-2 shrink-0">
                    <Image src={selectedItem.icon} alt="" fill />
                  </span>
                ) : (
                  <span className="shrink-0">{selectedItem.icon}</span>
                )}

                <span className="min-w-0 flex-1 truncate">{selectedItem.label}</span>
              </span>
            ) : (
              <span className="min-w-0 flex-1 truncate">
                {triggerPrefix && (
                  <span className="font-medium text-gray-400 mr-1">{triggerPrefix}</span>
                )}
                {selectedItem?.label || defaultPlaceholder}
              </span>
            )}
            <ChevronDown size={16} className="shrink-0 text-gray-500" />
          </span>
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        ref={contentRef}
        onScroll={showBottomScrollShadow ? updateScrollShadow : undefined}
        className={cn(
          "min-w-66 max-h-92 bg-white divide-y divide-gray-300 rounded-md shadow-lg border border-gray-200 p-0",
          hideScrollbar && "hide-scrollbar",
          classNames?.content
        )}
      >
        {menuItems.map((item) => {
          const isSelected = item.value === value;

          return (
            <DropdownMenuItem
              className={cn(
                "font-semibold cursor-pointer p-5 hover:bg-primary/5 justify-between",
                classNames?.menuItem
              )}
              key={item.value}
              onClick={() => onChange(item.value)}
            >
              {item.icon ? (
                <div className="flex items-center gap-3">
                  {typeof item.icon === "string" ? (
                    <div className="relative size-8">
                      <Image src={item.icon} alt="" fill />
                    </div>
                  ) : (
                    item.icon
                  )}

                  <span>{item.label}</span>
                </div>
              ) : (
                <span>{item.label}</span>
              )}
              {showCheckbox &&
                (isSelected ? (
                  <span className="flex items-center justify-center bg-primary rounded-full size-5">
                    <CheckIcon strokeWidth={3} className="size-3 text-white" />
                  </span>
                ) : (
                  <CircleIcon className="size-5 text-gray-500" />
                ))}
            </DropdownMenuItem>
          );
        })}
        {showBottomScrollShadow && showScrollShadow && (
          <div
            aria-hidden="true"
            className="pointer-events-none sticky bottom-0 -mt-5 h-5 bg-gradient-to-t from-black/15 to-transparent"
          />
        )}
      </DropdownMenuContent>
    </DropdownMenuRoot>
  );
}

export {
  DropdownMenu,
  DropdownMenuRoot,
  DropdownMenuPortal,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
};
