"use client";

import React, { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import Image from "@/components/ImageWithFallback";
import { ChevronRight } from "lucide-react";
import { CartItem, CurrencyType } from "@/apis/lms/entities";
import { Product, ProductType } from "@/common/cmsEntities/productEntities";
import FrequentlyPairedTogether from "@/app/confirm-order/[orderReference]/FrequentlyPairedTogether";
import { useContent } from "@/Provider/ContentProvider";
import VoucherCardModal from "@/components/VoucherCardModal";
import FailureXAnimation from "@/components/FailureXAnimation";
import { useOrderStore } from "@/app/cart/orderStore";
import { useRouter } from "next/navigation";

interface PaymentFailedStatusProps {
  orderReference: string;
  cartItems?: [string, CartItem][];
  cartProducts?: Product[];
  pointsInfo?: any;
  currencyType?: CurrencyType;
}

function PaymentFailedStatus({
  orderReference,
  cartItems = [],
  cartProducts = [],
}: PaymentFailedStatusProps) {
  const { t } = useContent();
  const router = useRouter();
  const { setCanAccessPayment } = useOrderStore();
  const [voucherModal, setVoucherModal] = useState<{
    uuid: string;
    name: string;
  } | null>(null);
  const [voucherModalOpen, setVoucherModalOpen] = useState(false);

  const failureDetails = {
    title: t("confirm-order", "paymentStatus.failure.title") || "Oops, payment failed!",
    message:
      t("confirm-order", "paymentStatus.failure.message") ||
      "It looks like something went wrong with your payment. Don't worry, you can try again!",
    orderId: t("confirm-order", "paymentStatus.failure.orderId") || "Order ID",
    orderHistory: t("confirm-order", "paymentStatus.failure.orderHistory") || "Order history",
    retryPayment: t("confirm-order", "paymentStatus.failure.retryPayment") || "Buy now",
  };

  // Create a map of productId to Product
  const productMap = new Map(cartProducts.map((p) => [p.productId, p]));

  // Get cart items with their products
  const cartItemsWithProducts = useMemo(() => {
    return (cartItems || [])
      .map(([productId, orderItem]) => {
        const product = productMap.get(productId);
        return { productId, orderItem, product };
      })
      .filter((item) => item.product);
  }, [cartItems, productMap]);

  // Separate vouchers and physical products
  const voucherItems = useMemo(
    () =>
      cartItemsWithProducts.filter(
        (item) => item.product?.productType === ProductType.digital_voucher
      ),
    [cartItemsWithProducts]
  );

  const physicalItems = useMemo(
    () =>
      cartItemsWithProducts.filter(
        (item) => item.product?.productType !== ProductType.digital_voucher
      ),
    [cartItemsWithProducts]
  );

  // Get the first product for frequently paired together
  const firstProduct = cartItemsWithProducts[0]?.product;

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-0">
      {/* Failure Header */}
      <div className="flex flex-col items-center justify-center text-center mb-8">
        <FailureXAnimation size={120} className="mb-6" />

        <h1 className="mb-3 text-center font-bold text-2xl leading-8 tracking-[0.16px] text-[#222222]">
          {failureDetails.title}
        </h1>
        <p className="mb-2 max-w-[450px] text-center font-normal text-base leading-6 tracking-[0.16px] text-[#6E6E6E]">
          {failureDetails.message}
        </p>

        {/* Order ID */}
        {orderReference && (
          <p className="mb-6 text-center font-normal text-base leading-6 tracking-[0.16px] text-[#6E6E6E]">
            {failureDetails.orderId} : #{orderReference}
          </p>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col gap-3 w-full max-w-md">
          <div className="flex flex-row gap-2 sm:gap-3">
            <Link href="/order-history" className="flex-1">
              <Button
                variant="outline"
                className="w-full text-primary hover:bg-primary/5 text-xs sm:text-sm h-14 px-2 sm:px-4 font-semibold"
              >
                {failureDetails.orderHistory}
              </Button>
            </Link>
            <Button
              className="flex-1 w-full bg-primary text-white hover:bg-primary/90 text-xs sm:text-sm h-14 px-2 sm:px-4 font-semibold"
              onClick={() => {
                setCanAccessPayment(true);
                router.push("/payment");
              }}
            >
              {failureDetails.retryPayment}
            </Button>
          </div>
        </div>
      </div>

      {/* Items in Your Order */}
      <div className="max-w-md mx-auto w-full">
        {/* Physical Products Group */}
        {physicalItems.length > 0 && (
          <>
            <hr className="border-t border-neutral-200 my-6" />
            <h2 className="mb-4 font-bold text-lg leading-6 tracking-[0.16px] text-[#282828]">
              {t("confirm-order", "paymentStatus.success.itemsInOrder") || "Items in Your Order"}
            </h2>
            <div className="flex flex-col">
              {physicalItems.map(({ productId, product, orderItem }) => {
                if (!product) return null;
                const productUrl = `/store/${product.category}/${product.uuid}/${product.slug || "details"}`;

                return (
                  <div key={productId} className="flex items-center gap-4 py-4">
                    <Link
                      href={productUrl}
                      className="relative w-20 h-20 md:w-24 md:h-24 bg-[#F3F5F7] rounded-md flex-shrink-0 hover:opacity-80 transition-opacity"
                    >
                      <Image
                        src={product.image || ""}
                        alt={product.name || "Product"}
                        fill
                        className="object-contain mix-blend-multiply"
                      />
                    </Link>
                    <div className="flex-1 min-w-0">
                      <Link
                        href={productUrl}
                        className="hover:text-primary transition-colors cursor-pointer block mb-2 font-normal text-base leading-6 tracking-[0.16px] text-[#282828]"
                      >
                        {product.name}
                      </Link>
                      <span className="inline-flex items-center rounded-full py-1 px-2.5 font-normal text-sm leading-5 tracking-[0.24px] text-[#EB0000] bg-[#FEEDEE]">
                        Failed
                      </span>
                    </div>
                    <Link href={productUrl} className="flex-shrink-0">
                      <ChevronRight className="size-5 text-neutral-400 hover:text-primary transition-colors cursor-pointer" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Vouchers Group */}
        {voucherItems.length > 0 && (
          <>
            <hr className="border-t border-neutral-200 my-6" />
            <h2 className="mb-4 font-bold text-lg leading-6 tracking-[0.16px] text-[#282828]">
              {t("confirm-order", "paymentStatus.success.vouchersReady") || "Vouchers"}
            </h2>
            <div className="flex flex-col">
              {voucherItems.map(({ productId, product, orderItem }) => {
                if (!product) return null;
                const mrp = product.lmsProductInfo?.mrp;
                const openModal = () => {
                  setVoucherModal({
                    uuid: product.uuid,
                    name: product.name || "Voucher",
                  });
                  setVoucherModalOpen(true);
                };

                return (
                  <div key={productId} className="flex items-center gap-4 py-4">
                    <button
                      onClick={openModal}
                      className="relative w-20 h-20 md:w-24 md:h-24 bg-[#F3F5F7] rounded-md flex-shrink-0 hover:opacity-80 transition-opacity text-left"
                    >
                      <Image
                        src={product.image || ""}
                        alt={product.name || "Voucher"}
                        fill
                        className="object-contain mix-blend-multiply"
                      />
                    </button>
                    <div className="flex-1 min-w-0">
                      <button
                        onClick={openModal}
                        className="hover:text-primary transition-colors cursor-pointer block mb-2 text-left w-full font-normal text-base leading-6 tracking-[0.16px] text-[#282828] border-0 bg-transparent p-0"
                      >
                        {product.name}
                      </button>
                      <span className="inline-flex items-center rounded-full px-2.5 py-1 font-normal text-sm leading-5 tracking-[0.24px] text-[#EB0000] bg-[#FEEDEE]">
                        Failed
                      </span>
                    </div>
                    {typeof mrp === "number" && (
                      <button
                        type="button"
                        onClick={openModal}
                        className="flex-shrink-0 inline-flex items-center gap-0.5 font-semibold text-neutral-900 hover:text-primary transition-colors cursor-pointer"
                      >
                        ₹{mrp.toLocaleString("en-IN")}
                        <ChevronRight className="size-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {voucherModal && (
          <VoucherCardModal
            open={voucherModalOpen}
            onOpenChange={(open) => {
              setVoucherModalOpen(open);
              if (!open) {
                setTimeout(() => setVoucherModal(null), 250);
              }
            }}
            productUuid={voucherModal.uuid}
            productName={voucherModal.name}
          />
        )}

        <hr className="border-t border-neutral-200 my-6" />
      </div>

      {/* Frequently Paired Together */}
      {firstProduct && (
        <FrequentlyPairedTogether
          purchasedProductCategory={firstProduct.category}
          purchasedProductId={firstProduct.productId}
          purchasedProductUuid={firstProduct.uuid}
          purchasedProductType={firstProduct.productType}
          mainCategorySlug={firstProduct.category}
        />
      )}
    </div>
  );
}

export default PaymentFailedStatus;
