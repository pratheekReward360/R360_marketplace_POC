"use client";

import { ReactElement, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { CartItem, CurrencyType } from "@/apis/lms/entities";
import { LmsProductPriceInfo, Product, ProductType } from "@/common/cmsEntities/productEntities";
import Image from "@/components/ImageWithFallback";
import { useToggleCartItem } from "@/apis/lms/cartApis";
import { DialogContent, DialogRoot, DialogTitle } from "@/components/ui/dialog";
import { DrawerContent, DrawerRoot, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { useContent } from "@/Provider/ContentProvider";
import { trackRemoveFromCart } from "@/lib/analytics/events";
import { toast } from "@/lib/toast";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { properPath } from "@/lib/pathUtils";

export type UnavailableCartItemReason = "missing" | "out_of_stock";

export interface UnavailableCartItem {
  cartItem: CartItem;
  product?: Product;
  reason: UnavailableCartItemReason;
  productName: string;
}

export function createMissingCartProduct(cartItem: CartItem): Product {
  const emptyCurrency = (currencyType: CurrencyType): LmsProductPriceInfo => ({
    productId: cartItem.productID,
    currencyType,
    productCurrencyValue: 0,
    minCurrencyValue: 0,
  });

  return {
    uuid: "",
    productId: cartItem.productID,
    sku: "",
    name: cartItem.productName,
    slug: "",
    productType: ProductType.digital_voucher,
    image: "",
    brand: "",
    seller: "",
    category: "",
    price: 0,
    lmsProductInfo: {
      productId: cartItem.productID,
      vendorId: "",
      mrp: 0,
      isInStock: false,
      productCurrencies: {
        [CurrencyType.Points]: emptyCurrency(CurrencyType.Points),
        [CurrencyType.EDGEMiles]: emptyCurrency(CurrencyType.EDGEMiles),
      },
    },
    createdAt: "",
    updatedAt: "",
  };
}

export function getUnavailableCartItems(
  cart: Map<string, CartItem> | undefined,
  products: Product[] | undefined
): UnavailableCartItem[] {
  if (!cart || cart.size === 0) return [];

  const productsMap = new Map((products || []).map((product) => [product.productId, product]));
  const unavailable: UnavailableCartItem[] = [];

  for (const [, cartItem] of cart) {
    const product = productsMap.get(cartItem.productID);

    if (!product) {
      unavailable.push({
        cartItem,
        reason: "missing",
        productName: cartItem.productName,
      });
      continue;
    }

    if (product.lmsProductInfo && !product.lmsProductInfo.isInStock) {
      unavailable.push({
        cartItem,
        product,
        reason: "out_of_stock",
        productName: product.name,
      });
    }
  }

  return unavailable;
}

interface UnavailableCartItemDialogProps {
  item: UnavailableCartItem;
  onRemoved: () => void;
}

function UnavailableCartItemDialog({
  item,
  onRemoved,
}: UnavailableCartItemDialogProps): ReactElement | null {
  const { t } = useContent();
  const router = useRouter();
  const { activeCurrency } = useActiveCurrency();
  const { mutateAsync: toggleCartItem, isPending } = useToggleCartItem();
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return null;
  }

  const { cartItem, product, reason, productName } = item;

  const descriptionKey =
    reason === "out_of_stock"
      ? "unavailableCartItemDialog.outOfStockDescription"
      : "unavailableCartItemDialog.unavailableDescription";

  const handleRemoveFromCart = async () => {
    try {
      const currencyType = cartItem.currencyType || activeCurrency;

      await toggleCartItem({
        productId: cartItem.productID,
        currencyType,
        cartItemId: cartItem.cartItemId,
        quantity: 0,
        productType: product?.productType,
      });

      trackRemoveFromCart({
        currencyType,
        quantity: cartItem.quantity,
        source: "cart_unavailable_dialog",
        product: product ?? {
          productId: cartItem.productID,
          name: productName,
        },
      });

      toast.success(t("common", "messages.removedFromCart"), {
        display: "toast",
        productImage: product?.image,
        autoCloseMs: 3000,
      });

      onRemoved();
    } catch (error: any) {
      if (!error?._isToastShown) {
        toast.error(t("common", "messages.cartUpdateFailed"), {
          display: "toast",
          autoCloseMs: 4000,
        });
      }
    }
  };

  const handleContinueShopping = () => {
    router.push("/store");
  };

  const content = (
    <div className="flex flex-col">
      <div className="flex items-start gap-3 mb-5">
        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center">
          <AlertCircle className="w-5 h-5 text-amber-600" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-xl md:text-2xl text-[#333333] leading-tight">
            {t("cart", "unavailableCartItemDialog.title")}
          </h3>
        </div>
      </div>

      <div className="flex gap-4 items-center mb-2">
        <div className="w-[84px] h-[84px] bg-[#F9F9F9] rounded-md flex items-center justify-center flex-shrink-0">
          {product?.image ? (
            <Image
              src={product.image}
              alt={productName}
              width={64}
              height={64}
              className="w-16 h-16 object-contain mix-blend-multiply"
            />
          ) : (
            <Image
              src={properPath("/assets/product-image-unavailable.png")}
              alt={productName}
              width={64}
              height={64}
              className="w-16 h-16 object-contain opacity-60"
            />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-base font-semibold text-gray-900 line-clamp-2">{productName}</p>
          <p className="text-sm text-gray-500 mt-1">{t("cart", descriptionKey, { productName })}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 w-full pt-5 border-t border-gray-100">
        <Button
          className="h-12 text-sm sm:text-base text-[#8a1647] border-gray-200"
          onClick={handleContinueShopping}
          disabled={isPending}
          variant="outline"
        >
          {t("cart", "unavailableCartItemDialog.continueShopping")}
        </Button>
        <Button
          className="h-12 text-sm sm:text-base"
          onClick={handleRemoveFromCart}
          disabled={isPending}
        >
          {t("cart", "unavailableCartItemDialog.removeFromCart")}
        </Button>
      </div>
    </div>
  );

  if (isDesktop) {
    return (
      <DialogRoot open onOpenChange={() => {}}>
        <DialogContent className="bg-white pt-8" showCloseButton={false}>
          <DialogTitle className="sr-only">
            {t("cart", "unavailableCartItemDialog.title")}
          </DialogTitle>
          <div className="px-2 pb-2">{content}</div>
        </DialogContent>
      </DialogRoot>
    );
  }

  return (
    <DrawerRoot open dismissible={false} onOpenChange={() => {}}>
      <DrawerContent className="bg-white p-6 pb-8 rounded-t-3xl">
        <DrawerTitle className="sr-only">
          {t("cart", "unavailableCartItemDialog.title")}
        </DrawerTitle>
        {content}
      </DrawerContent>
    </DrawerRoot>
  );
}

export default UnavailableCartItemDialog;
