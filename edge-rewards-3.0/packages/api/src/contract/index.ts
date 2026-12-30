// Every domain contract. Import endpoints as namespaces: `import { store, wallet } from '@edge/api'`.
export * from './common';
export * as auth from './auth';
export * as account from './account';
export * as wallet from './wallet';
export * as payments from './payments';
export * as orders from './orders';
export * as trips from './trips';
export * as notifications from './notifications';
export * as home from './home';
export * as flights from './flights';
export * as hotels from './hotels';
export * as experiences from './experiences';
export * as store from './store';
export * as vouchers from './vouchers';
export * as deals from './deals';
export * as miles from './miles';
export * as bills from './bills';
export * as subscriptions from './subscriptions';
export * as aha from './aha';
export * as search from './search';
export * as help from './help';

// Shared types at top level for convenience (domain types are reachable as namespace.Type, e.g. store.Product).
export type { Address, Card, Customer, Membership, Preferences, Traveller, Tier } from './account';
export type { Wallet, Txn } from './wallet';
export type { PaymentIntent, PaymentPurposeKind } from './payments';
export type { OrderSummary, OrderKind } from './orders';
export type { Trip } from './trips';
export type { Notification } from './notifications';
export type { HomeFeed } from './home';
export type { SearchHit } from './search';
