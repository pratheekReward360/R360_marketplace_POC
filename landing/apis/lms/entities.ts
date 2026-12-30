export interface PaginationParams {
  page: number;
  perPage: number;
}

export interface LmsSuccessResponse<T> {
  okResponse: boolean;
  status: number;
  statusDesc: string;
  value: T;
  values: T[];
  totalRecords?: number;
}

export interface LmsErrorResponse {
  okResponse: boolean;
  status: number;
  statusDesc: string;
}

export enum CurrencyType {
  Points = "Points",
  EDGEMiles = "EDGEMiles",
}

export interface PointsMilesInfo {
  earned: number;
  redeemed: number;
  expired: number;
  available: number;
  expiring?: number;
  expiryDate?: number; // Epoch timestamp in milliseconds
}

export interface ProfileSummary {
  programCustomerId: string;
  ifCustomerCanSeePoints: boolean;
  ifCustomerCanSeeMiles: boolean;
  personalInfo: {
    email: string;
    firstName: string;
    middleName: string | null;
    lastName: string | null;
    phoneNumber: string | null;
    lastLoginDate: number; // Epoch timestamp in milliseconds
  };
  pointsInfo: PointsMilesInfo;
  milesInfo: PointsMilesInfo;
}

export interface InitiateOrderResponse {
  orderReference: string;
  orderStatus: number;
  orderConfirmed: boolean;
  paymentRequired: boolean;
  razorpayPaymentRequest?: any;
}

export interface ConfirmPaymentResponse {
  orderReference: string;
  orderStatus: number;
  paymentSuccess: boolean;
  totalAmountPaid: number;
  totalPointsUsed: number;
  currencyType: CurrencyType;
}

export enum OrderStatusGroup {
  AWAITING_CONFIRMATION = "AWAITING_CONFIRMATION",
  PROCESSING = "PROCESSING",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
  FAILED = "FAILED",
  RETURNED = "RETURNED",
}

export interface OrderHistoryItem {
  orderReference: string;
  productOrderReference: string;
  productId: string;
  productName: string;
  productType: number;
  productCategory: string | null;
  quantity: number;
  orderStatus: number;
  orderStatusGroup: OrderStatusGroup;
  orderDate: number;
  expectedDeliveryDate?: number;
  deliveryDate?: number;
  cancelledDate?: number;
  rtoDate?: number;
  pointsUsed: number;
}

export interface CartItem {
  cartItemId: string;
  productID: string;
  productName: string;
  quantity: number;
  currencyType: CurrencyType;
}

export interface OrderDetails {
  orderReference: string;
  productOrderReference: string;
  productID: string;
  productName: string;

  pointsUsed: number;
  quantity: number;
  amountPaid: number;
  amountPaidFormatted: string;

  paymentStatus?: number;
  status: number;
  orderStatusGroup: OrderStatusGroup;

  orderDate?: number;
  deliveryDate?: number;
  dispatchedDate?: number;
  orderProcessedDate?: number;
  cancelledDate?: number;
  expectedShippingDate?: number;
  expectedDeliveryDate?: number;
  rtoDate?: number;

  redemptionFee?: string;

  totalPoints: number;
  totalPointsUsed: number;
  totalAmountPaid: number;
  totalAmountPaidFormatted: string;

  orderStatus?: number;
  currencyType?: string;
  redemptionType?: string;
  /** LMS product type. 2 = digital voucher. */
  productType?: number;

  customerPhoneNumber?: string;
  customerEmail?: string;
  voucherDetails?: string | null;

  shippingAddressLine1?: string;
  shippingAddressLine2?: string;
  shippingAddressLine3?: string;
  shippingCity?: string;
  shippingState?: string;
  shippingPinCode?: string;
  shippingCountry?: string;
}

export interface WishListItem {
  wishListId: number;
  productID: string;
  productName: string;
  productMrp: number;
  productCostPrice: number;
  productPointsValue: string;
  vendorID: string;
  vendorCategory: string;
  addedDate: Date;
  lastModifiedDate: Date;
  purchased: boolean;
  currencyType: string;
}

export interface PinCode {
  id?: string;
  dbId?: string;
  pincode: string;
  officeName?: string;
  localityName?: string;
  districtName?: string;
  subDistName?: string;
  state?: string;
  deliveryInDays: number;
  vendor?: string;
}

export interface CustomerAddress {
  addressIdentifier: string;
  permanentLine1?: string;
  permanentLine2?: string;
  permanentLine3?: string;
  permanentLine4?: string;
  permanentLine5?: string;
  permanentCity?: string;
  permanentState?: string;
  permanentCountry?: string;
  permanentPostalCode: string;
}

export interface CustomerAddress {
  permanentLine1?: string;
  permanentLine2?: string;
  permanentLine3?: string;
  permanentLine4?: string;
  permanentLine5?: string;
  permanentCity?: string;
  permanentState?: string;
  permanentCountry?: string;
  permanentPostalCode: string;
}

export interface CustomerContact {
  label: string;
  value: string;
}

export interface CustomerContacts {
  emails: CustomerContact[];
  mobiles: CustomerContact[];
}

export interface CartPointsInfo {
  deliveryCharge: number;
  redemptionFee: number;
  currencyType: CurrencyType;
  availablePoints: number;
  cartTotalAmount: number;
  cartTotalAmountFormatted: string;
  cartTotalPoints: number;
  minRequiredPoints: number;
  maxRedeemablePoints: number;
  totalUsedPoints: number;
  totalPayableAmount: number;
  totalPayableAmountFormatted: string;
}

export interface CartItemsCount {
  totalCount: number;
}

export interface LmsTransaction {
  lmsTransactionId?: string;

  channelCode?: string;
  channelName?: string;

  sourceTransactionAmount?: number;
  sourceTransactionDate?: string;
  sourceTransactionCurrency?: string;
  sourceTransactionNarration?: string;
  transactionAmount?: number;
  transactionCurrency?: string;
  merchantName?: string;

  lmsTransactionNarration?: string;

  transactionType?: number;

  pointsCredited?: number;
  pointsDebited?: number;
  pointsAdjusted?: number;

  lmsTransactionDate?: string;
  lastModifiedDate?: string;
}

export interface EdgeComToken {
  customerId: string;
  partnerId: string;
  channelId: string;
}

export interface RewardPoint {
  productCode?: string | null;
  cardName: string;
  pointEarned: number;
  pointBalanced: number;
  pointsToExpire: number;
  transactionCurrency?: string;
}

export interface PointsSummary {
  channelCode: string;
  channelName: string;
  pointsEarned: number;
  rewardPoints: RewardPoint[];
  lastEarnDate?: string | number;
  lastEarnedPoints?: number;
  pointsUpdatedTill?: string | number;
  expiryDate?: string | number;
}
