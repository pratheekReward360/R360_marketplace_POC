import React, { ReactElement, useEffect, useRef, useState } from "react";
import Image from "@/components/ImageWithFallback";
import Link from "next/link";
import { Loader2, Minus, Plus, X } from "lucide-react";
import { CartItem, LmsErrorResponse } from "@/apis/lms/entities";
import { Product, ProductType } from "@/common/cmsEntities/productEntities";
import useDebounce from "@/hooks/useDebounce";
import { useUpdateCartItem } from "@/apis/lms/cartApis";
import { useActiveCurrency } from "@/Provider/ActiveCurrencyContext";
import { toast } from "@/lib/toast";
import ActiveCurrencyIcon from "@/components/ActiveCurrencyIcon";
import { useContent } from "@/Provider/ContentProvider";
import { trackCartQuantityChanged } from "@/lib/analytics/events";
import { formatPoints } from "@/lib/utils";
import { transformApiMessage } from "@/lib/messageTransformer";
import { AxiosError } from "axios";
import RedeemTypePills from "@/components/RedeemTypePills";

interface CartItemProps {
  cartItem: CartItem;
  product: Product;
  isProductUnavailable?: boolean;
  onClickRemove: () => void;
}

function CartItemComponent({
  cartItem,
  product,
  isProductUnavailable = false,
  onClickRemove,
}: CartItemProps): ReactElement {
  const { t } = useContent();
  const { activeCurrency } = useActiveCurrency();

  const [quantity, setQuantity] = useState(cartItem.quantity);
  const debouncedQuantity = useDebounce(quantity, 300);
  const skipNextCartUpdateRef = useRef(false);

  const { mutateAsync: updateCartItem, isPending } = useUpdateCartItem();

  const isOutOfStock = !!(product.lmsProductInfo && !product.lmsProductInfo.isInStock);
  const interactionsDisabled = isProductUnavailable || isOutOfStock;

  useEffect(() => {
    if (cartItem.quantity != null && cartItem.quantity !== quantity) {
      setQuantity(cartItem.quantity);
      skipNextCartUpdateRef.current = true;
    }
  }, [cartItem.quantity]);

  useEffect(() => {
    if (isProductUnavailable) {
      return;
    }
    if (skipNextCartUpdateRef.current) {
      skipNextCartUpdateRef.current = false;
      return;
    }
    if (quantity !== debouncedQuantity || debouncedQuantity === cartItem.quantity) {
      return;
    }

    const previousQuantity = cartItem.quantity;

    updateCartItem({
      productId: product.productId,
      cartItemId: cartItem.cartItemId,
      quantity: debouncedQuantity,
      currencyType: cartItem.currencyType,
    })
      .then(() => {
        trackCartQuantityChanged({
          currencyType: cartItem.currencyType,
          old_quantity: previousQuantity,
          new_quantity: debouncedQuantity,
          source: "cart",
          product,
        });

        if (debouncedQuantity > previousQuantity) {
          toast.success(t("cart", "cartItem.quantityIncreased"), {
            display: "toast",
            description: t("cart", "cartItem.quantityIncreasedDescription"),
            productImage: product.image,
            autoCloseMs: 3000,
          });
        } else if (debouncedQuantity < previousQuantity) {
          toast.success(t("cart", "cartItem.quantityDecreased"), {
            display: "toast",
            description: t("cart", "cartItem.quantityDecreasedDescription"),
            productImage: product.image,
            autoCloseMs: 3000,
          });
        }
      })
      .catch((err) => {
        if (!!err?._isToastShown) {
          return;
        }

        const error = err as AxiosError;
        const msg = (error.response?.data as LmsErrorResponse)?.statusDesc;

        const itemType =
          product.productType === ProductType.digital_voucher ? "voucher" : "product";
        const transformedMessage = transformApiMessage(
          msg || t("cart", "cartItem.updateFailedDescription"),
          activeCurrency,
          itemType
        );

        toast.error(t("cart", "cartItem.updateFailed"), {
          description: transformedMessage,
          buttons: [
            {
              label: t("common", "buttons.tryAgain") || "Try again",
              onClick: () => {},
              variant: "outline",
            },
            { label: t("common", "buttons.ok") || "OK", onClick: () => {}, variant: "primary" },
          ],
        });

        setQuantity(cartItem.quantity);
      });
  }, [
    quantity,
    debouncedQuantity,
    cartItem,
    product,
    updateCartItem,
    t,
    activeCurrency,
    isProductUnavailable,
  ]);

  const { productCurrencies } = product.lmsProductInfo || {};
  const points = productCurrencies?.[activeCurrency]?.productCurrencyValue ?? 0;

  const productUrl =
    product.productType === ProductType.digital_voucher
      ? `/vouchers/${product.uuid}/${product.slug || "details"}`
      : `/store/${product.category}/${product.uuid}/${product.slug || "details"}`;

  const productImage = (
    <Image
      src={product.image}
      alt={product.name}
      width={100}
      height={100}
      className="max-h-20 max-w-20 object-contain mix-blend-multiply"
    />
  );

  const imageWrapperClassName =
    "w-21 h-21 md:w-25 md:h-25 bg-[#F3F5F7] rounded flex items-center justify-center mr-3 md:mr-5 flex-shrink-0";

  return (
    <div className="flex items-center border-b border-gray-200 py-4 last:border-b-0">
      {isProductUnavailable ? (
        <div className={imageWrapperClassName}>{productImage}</div>
      ) : (
        <Link
          href={productUrl}
          className={`${imageWrapperClassName} hover:opacity-80 transition-opacity`}
        >
          {productImage}
        </Link>
      )}

      <div className="flex-1">
        <div className="flex justify-between">
          {isProductUnavailable ? (
            <span className="font-normal text-sm md:text-base line-clamp-1">{product.name}</span>
          ) : (
            <Link
              href={productUrl}
              className="font-normal text-sm md:text-base line-clamp-1 hover:text-primary transition-colors cursor-pointer"
            >
              {product.name}
            </Link>
          )}
          <button
            id="cart-item-remove"
            onClick={onClickRemove}
            className="text-gray-400 hover:text-gray-700"
            aria-label={t("cart", "cartItem.removeItem")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isProductUnavailable ? (
          <p className="text-red-600 text-sm font-medium mt-1">
            {t("cart", "cartItem.notAvailable")}
          </p>
        ) : (
          isOutOfStock && (
            <p className="text-red-600 text-sm font-medium mt-1">
              {t("cart", "cartItem.outOfStock")}
            </p>
          )
        )}

        {!isProductUnavailable && product.productType === ProductType.digital_voucher && (
          <RedeemTypePills redeemType={product.redeemType} className="mt-1.5" />
        )}

        {!isProductUnavailable && product.productType !== ProductType.digital_voucher && (
          <p className="text-gray-600 text-sm mt-1">
            {t("cart", "cartItem.deliveryIn")}{" "}
            <span className="text-[#165964] font-semibold">
              {t("cart", "cartItem.deliveryDays")}
            </span>
          </p>
        )}

        <div className="flex justify-between items-center mt-3">
          {!isProductUnavailable && (
            <div className="flex items-center">
              <ActiveCurrencyIcon className="w-5 h-5" />
              <span className="font-bold text-sm md:text-base ml-1">{formatPoints(points)}</span>
            </div>
          )}
          {isProductUnavailable && <div />}

          <div className="flex items-center gap-2">
            <button
              id="cart-quantity-decrement"
              className="w-5 h-5 bg-black text-white flex items-center justify-center rounded-xs disabled:opacity-40 disabled:cursor-not-allowed"
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              disabled={isPending || quantity <= 1 || interactionsDisabled}
              aria-label={t("cart", "cartItem.decreaseQuantity")}
            >
              {isPending ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Minus className="h-4 w-4" />
              )}
            </button>
            <span className="px-2 text-lg min-w-[2rem] text-center">
              {isPending ? <Loader2 className="h-4 w-4 animate-spin inline-block" /> : quantity}
            </span>
            <button
              id="cart-quantity-increment"
              className="w-5 h-5 bg-black text-white flex items-center justify-center rounded-xs disabled:opacity-40 disabled:cursor-not-allowed"
              onClick={() => setQuantity(quantity + 1)}
              disabled={isPending || interactionsDisabled}
              aria-label={t("cart", "cartItem.increaseQuantity")}
            >
              {isPending ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CartItemComponent;
