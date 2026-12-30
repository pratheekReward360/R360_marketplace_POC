"use client";

import { ReactElement, useEffect, useState } from "react";
import Image from "@/components/ImageWithFallback";
import { Product, ProductType } from "@/common/cmsEntities/productEntities";
import { Dialog, DialogTitle } from "@/components/ui/dialog";
import { DrawerContent, DrawerRoot, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { useContent } from "@/Provider/ContentProvider";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import RedeemTypePills from "@/components/RedeemTypePills";

interface CheckVoucherRedemptionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: Product[];
  onContinue: () => void;
}

function CheckVoucherRedemptionDialog({
  open,
  onOpenChange,
  products,
  onContinue,
}: CheckVoucherRedemptionDialogProps): ReactElement | null {
  const { t } = useContent();
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !open) {
    return null;
  }

  const handleBackToCart = () => {
    onOpenChange(false);
  };

  const handleContinue = () => {
    onOpenChange(false);
    onContinue();
  };

  const content = (
    <div className="flex flex-col">
      <h3 className="font-bold text-xl md:text-2xl text-[#333333] pr-8">
        {t("cart", "voucherRedemptionDialog.title")}
      </h3>
      <p className="text-sm md:text-base text-gray-500 mt-2 mb-5">
        {t("cart", "voucherRedemptionDialog.description")}
      </p>

      <div className="flex flex-col gap-4 max-h-[50vh] overflow-y-auto mb-6 pr-1">
        {products.map((product) => {
          const isVoucher = product.productType === ProductType.digital_voucher;

          return (
            <div key={product.productId} className="flex gap-3 items-start">
              <div className="w-14 h-14 md:w-16 md:h-16 bg-[#F9F9F9] border border-gray-200 rounded-md flex items-center justify-center flex-shrink-0 overflow-hidden">
                {product.image && (
                  <Image
                    src={product.image}
                    alt={product.name}
                    width={56}
                    height={56}
                    className="w-12 h-12 object-contain mix-blend-multiply"
                  />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-sm md:text-base font-medium text-[#333333] line-clamp-2">
                  {product.name}
                </p>

                {isVoucher ? (
                  <RedeemTypePills redeemType={product.redeemType} className="mt-1.5" />
                ) : (
                  <p className="text-sm text-gray-600 mt-1">
                    {t("cart", "cartItem.deliveryIn")}{" "}
                    <span className="text-[#165964] font-semibold">
                      {t("cart", "cartItem.deliveryDays")}
                    </span>
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3 w-full pt-4 border-t border-gray-100">
        <Button
          variant="outline"
          className="h-12 text-sm sm:text-base text-[#A11450] border-[#A11450] hover:bg-[#A11450]/5"
          onClick={handleBackToCart}
        >
          {t("cart", "voucherRedemptionDialog.backToCart")}
        </Button>

        <Button className="h-12 text-sm sm:text-base" onClick={handleContinue}>
          {t("cart", "voucherRedemptionDialog.continue")}
        </Button>
      </div>
    </div>
  );

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogTitle className="sr-only">{t("cart", "voucherRedemptionDialog.title")}</DialogTitle>
        <div className="px-2 pb-2">{content}</div>
      </Dialog>
    );
  }

  return (
    <DrawerRoot open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="bg-white p-6 pb-8 rounded-t-3xl">
        <DrawerTitle className="sr-only">{t("cart", "voucherRedemptionDialog.title")}</DrawerTitle>
        {content}
      </DrawerContent>
    </DrawerRoot>
  );
}

export default CheckVoucherRedemptionDialog;
