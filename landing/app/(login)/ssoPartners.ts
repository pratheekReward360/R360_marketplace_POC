/** Travel Edge / EdgeCom return payloads share this partner id. */
export function isEdgeComPartner(params: Record<string, unknown> | undefined): boolean {
  if (!params) return false;
  const partner = String(params.partnerid ?? params.partnerId ?? "")
    .trim()
    .toUpperCase();
  return partner === "EDGECOM";
}

/** Normalize MB-entry EDGECOM posts into the /public/inbSso body shape. */
export function toInbSsoEdgeComParams(params: Record<string, unknown>) {
  const encrypted =
    params.param ?? params.AxisMobile ?? params.axisMobile ?? params.Param ?? params.PARAM;

  return {
    param: encrypted,
    partnerid: "EDGECOM",
  };
}
