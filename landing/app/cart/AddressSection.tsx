"use client";

import React, { ReactElement, useEffect, useState } from "react";
import { X } from "lucide-react";
import { useGetCustomerAddresses, useGetProfileSummary } from "@/apis/lms/profileApis";
import { formatAddress } from "@/lib/addressUtils";
import { useOrderStore } from "@/app/cart/orderStore";
import { useContent } from "@/Provider/ContentProvider";

function AddressSection(): ReactElement {
  const { t } = useContent();
  const { shippingAddressId, setShippingAddressId } = useOrderStore();
  const [showAddressPopup, setShowAddressPopup] = useState(false);
  const { data: profileSummary } = useGetProfileSummary();
  const userName = [
    profileSummary?.personalInfo?.firstName || "",
    profileSummary?.personalInfo?.lastName || "",
  ]
    .filter(Boolean)
    .join(" ");

  const { data } = useGetCustomerAddresses();

  useEffect(() => {
    if (data && data.length > 0) {
      const isValid = data.some((a) => a.addressIdentifier === shippingAddressId);
      if (!shippingAddressId || !isValid) {
        setShippingAddressId(data[0].addressIdentifier);
      }
    }
  }, [data, setShippingAddressId, shippingAddressId]);

  const addresses = (data || []).map((it) => formatAddress(it));
  const selectedAddress = addresses.find((it) => it.addressId === shippingAddressId);
  const hasAddressError = addresses.length === 0 || !shippingAddressId;

  return (
    <div className="py-3">
      {hasAddressError && (
        <p className="text-red-600 text-sm font-medium mb-3">
          {t("cart", "addressSection.selectShippingAddressError")}
        </p>
      )}
      {addresses.length > 0 && (
        <div className="relative bg-[#F9F9F9] p-3 rounded">
          <button
            id="cart-change-address-button"
            onClick={() => setShowAddressPopup(true)}
            className="absolute top-4 right-4 text-[#A11450] text-sm font-medium bg-[#F9F9F9] border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-200 transition-colors"
            style={{
              width: "68px",
              height: "36px",
              padding: "8px 4px",
            }}
          >
            {t("cart", "addressSection.change")}
          </button>
          <p className="text-base font-bold text-[#282828] mb-1">
            {t("cart", "addressSection.deliverTo") || "Deliver to"}
            <span className="text-base font-bold text-[#282828] pr-20 pl-1">{userName}</span>
          </p>
          <p className="text-gray-600 mt-1 pr-20 line-clamp-3 text-sm">
            {selectedAddress?.details}
          </p>
        </div>
      )}

      {/* Full-width separator line for mobile only */}
      <div className="lg:hidden -mx-5 border-b border-gray-200 mt-3"></div>

      {showAddressPopup && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg p-6 max-w-md w-full max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold">{t("cart", "addressSection.selectAddress")}</h2>
              <button
                onClick={() => setShowAddressPopup(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {addresses.map((address) => (
                <div
                  key={address.addressId}
                  onClick={() => {
                    setShippingAddressId(address.addressId);
                    setShowAddressPopup(false);
                  }}
                  className={`p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                    shippingAddressId === address.addressId
                      ? "border-pink-700 bg-pink-50"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <p className="font-bold">{userName}</p>
                      <p className="text-sm text-gray-600 mt-1">{address.details}</p>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                        shippingAddressId === address.addressId
                          ? "border-pink-700 bg-pink-700"
                          : "border-gray-400"
                      }`}
                    >
                      {shippingAddressId === address.addressId && (
                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                          <path
                            fillRule="evenodd"
                            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                            clipRule="evenodd"
                          />
                        </svg>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AddressSection;
