"use client";

import { ReactElement, useEffect, useState } from "react";
import { CartItem } from "@/apis/lms/entities";
import { Product, ProductType } from "@/common/cmsEntities/productEntities";
import Image from "@/components/ImageWithFallback";
import { useToggleCartItem } from "@/apis/lms/cartApis";
import { useToggleWishListItem } from "@/apis/lms/wishlistApis";
import { Dialog, DialogTitle } from "@/components/ui/dialog";
import { DrawerContent, DrawerRoot, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { useContent } from "@/Provider/ContentProvider";
import { trackAddToWishlist, trackRemoveFromCart } from "@/lib/analytics/events";
import { transformApiMessage } from "@/lib/messageTransformer";
import { toast } from "@/lib/toast";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";

interface RemoveFromCartDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cartItem?: CartItem;
  product?: Product;
  onSuccess?: () => void;
}

function RemoveFromCartDialog({
  open,
  onOpenChange,
  cartItem,
  product,
  onSuccess,
}: RemoveFromCartDialogProps): ReactElement | null {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();
  const { mutateAsync: toggleCartItem } = useToggleCartItem();
  const { mutateAsync: toggleWishListItem } = useToggleWishListItem();
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return null;
  }

  if (!open || !cartItem || !product) {
    return null;
  }

  const handleRemoveFromCart = async () => {
    try {
      const currencyType = cartItem.currencyType || activeCurrency;

      await toggleCartItem({
        productId: product.productId,
        currencyType: currencyType,
        cartItemId: cartItem.cartItemId,
        quantity: 0,
        productType: product.productType,
      });

      trackRemoveFromCart({
        currencyType,
        quantity: cartItem.quantity,
        source: "cart_remove_dialog",
        product,
      });

      toast.success(t("common", "messages.removedFromCart"), {
        display: "toast",
        productImage: product?.image,
        autoCloseMs: 3000,
      });
      onSuccess?.();
    } catch (error: any) {
      if (!error?._isToastShown) {
        const msg = error?.response?.data?.statusDesc;
        const itemType =
          product?.productType === ProductType.digital_voucher ? "voucher" : "product";
        const transformedMessage = msg
          ? transformApiMessage(msg, activeCurrency as any, itemType as any)
          : undefined;

        toast.error(t("common", "messages.cartUpdateFailed"), {
          display: "toast",
          description: transformedMessage,
          autoCloseMs: 4000,
        });
      }
    }
  };

  const handleMoveToWishlist = async () => {
    try {
      const currencyType = cartItem.currencyType || activeCurrency;

      const cartPromise = toggleCartItem({
        productId: product.productId,
        currencyType,
        cartItemId: cartItem.cartItemId,
        quantity: 0,
        productType: product.productType,
      });

      const wishListPromise = toggleWishListItem({
        productId: product.productId,
        currencyType,
      });

      await Promise.all([cartPromise, wishListPromise]);

      trackRemoveFromCart({
        currencyType,
        quantity: cartItem.quantity,
        source: "cart_remove_dialog_move_to_wishlist",
        product,
      });
      trackAddToWishlist({
        currencyType,
        source: "cart_remove_dialog_move_to_wishlist",
        product,
      });

      toast.success(t("common", "messages.addedToWishlist"), {
        productImage: product?.image,
        ...(product?.productType === ProductType.digital_voucher
          ? {
              description: product.name,
              redeemType: product.redeemType,
            }
          : {}),
        autoCloseMs: 3000,
      });
      onSuccess?.();
    } catch (error: any) {
      if (!error?._isToastShown) {
        toast.error(t("common", "messages.wishlistUpdateFailed"), {
          display: "toast",
          autoCloseMs: 4000,
        });
      }
    }
  };

  const content = (
    <div className="flex flex-col">
      <h3 className="font-bold text-xl md:text-2xl mb-6 text-[#333333]">
        {t("cart", "removeFromCartDialog.title")}
      </h3>

      <div className="flex gap-4 items-center mb-6">
        <div className="w-[84px] h-[84px] bg-[#F9F9F9] rounded-md flex items-center justify-center flex-shrink-0">
          {product?.image && (
            <Image
              src={product.image}
              alt={t("cart", "removeFromCartDialog.itemAlt")}
              width={64}
              height={64}
              className="w-16 h-16 object-contain mix-blend-multiply"
            />
          )}
        </div>
        <p className="text-base text-gray-500 font-medium">
          {t("cart", "removeFromCartDialog.description")}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 w-full pt-4 border-t border-gray-100">
        <Button
          variant="outline"
          className="h-12 text-sm sm:text-base text-[#8a1647] border-gray-200"
          onClick={handleRemoveFromCart}
        >
          {t("cart", "removeFromCartDialog.remove")}
        </Button>

        <Button className="h-12 text-sm sm:text-base" onClick={handleMoveToWishlist}>
          {t("cart", "removeFromCartDialog.moveToWishlist")}
        </Button>
      </div>
    </div>
  );

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogTitle className="sr-only">{t("cart", "removeFromCartDialog.title")}</DialogTitle>
        <div className="px-2 pb-2">{content}</div>
      </Dialog>
    );
  }

  return (
    <DrawerRoot open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="bg-white p-6 pb-8 rounded-t-3xl">
        <DrawerTitle className="sr-only">{t("cart", "removeFromCartDialog.title")}</DrawerTitle>
        {content}
      </DrawerContent>
    </DrawerRoot>
  );
}

export default RemoveFromCartDialog;
