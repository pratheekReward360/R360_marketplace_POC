export enum OrderBackendName {
  RTR_ONLINE = "RTR_ONLINE", //Online Redemption
  RTR_OFFLINE = "RTR_OFFLINE", //Point of Sale Redemption
  UNKNOWN = "UNKNOWN", //Partner Redemption
}

export interface OrderOverrideConfig {
  localeKey: string;
  imagePath: string;
}

export const ORDER_OVERRIDES: Record<string, OrderOverrideConfig> = {
  [OrderBackendName.RTR_ONLINE]: {
    localeKey: "Online Redemption",
    imagePath: "https://d2t4zwtead1tg4.cloudfront.net/thumbnail_pos-machine.png",
  },
  [OrderBackendName.RTR_OFFLINE]: {
    localeKey: "Point of Sale Redemption",
    imagePath: "https://d2t4zwtead1tg4.cloudfront.net/thumbnail_pos-machine.png",
  },
  [OrderBackendName.UNKNOWN]: {
    localeKey: "Partner Redemption",
    imagePath: "https://d2t4zwtead1tg4.cloudfront.net/thumbnail_pos-machine.png",
  },
};
