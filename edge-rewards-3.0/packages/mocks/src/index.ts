import { setTransport } from '@edge/api';
import { mockTransport } from './runtime';

// Shared services
import './shared/wallet';
import './shared/payments';
import './shared/orders';
import './shared/trips';
import './shared/account';
import './shared/notifications';
import './shared/home';
// Journeys
import './domains/flights';
import './domains/hotels';
import './domains/experiences';
import './domains/store';
import './domains/vouchers';
import './domains/deals';
import './domains/miles';
import './domains/bills';
import './domains/subscriptions';
import './domains/aha';
import './domains/search';
import './domains/help';

export { config, fail, handle, handleStream, internal, sleep } from './runtime';
export { newId, newRef, nowIso, onChange, resetAll, slice } from './slice';
export { provide, provider, providers } from './providers';
export { onPaid } from './shared/payments';
export { recordOrder, updateOrder } from './shared/orders';
export { addTrip, addTripAlert, getTripOrFail } from './shared/trips';
export { balance, earnPoints, refundPoints, spendMiles, spendPoints, walletSlice } from './shared/wallet';
export { notify } from './shared/notifications';
export { addressesSlice, cards, customer, membershipsSlice, travellersSlice } from './shared/account';
export * from './util';

/** Point the API client at the in-browser mock back end. */
export function installMocks() {
  setTransport(mockTransport);
}
