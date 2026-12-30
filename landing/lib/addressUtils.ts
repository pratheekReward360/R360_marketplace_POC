import { CustomerAddress } from "@/apis/lms/entities";

export interface Address {
  addressId: string;
  name: string;
  details: string;
  permanentPostalCode: string;
}

export function formatAddress(address: CustomerAddress): Address {
  // Keep the most important parts of the address
  const mainParts = [address.permanentLine1, address.permanentLine2].filter(Boolean);

  // Location parts (city, state, postal code)
  const locationParts = [
    address.permanentCity,
    address.permanentState,
    address.permanentPostalCode,
  ].filter(Boolean);

  // Combine main address with location
  const details = [mainParts.join(", "), locationParts.join(", ")].filter(Boolean).join(" - ");

  const name = address.permanentLine1 || "Unnamed Address";

  return {
    addressId: address.addressIdentifier,
    name,
    details,
    permanentPostalCode: address.permanentPostalCode,
  };
}
