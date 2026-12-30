import { setTransport } from '@edge/api';
import { need, warm } from './load';
import { mockTransport, setLoader } from './runtime';

export { config, fail, handle, handleStream, internal, sleep } from './runtime';
export { newId, newRef, nowIso, onChange, onOtherTab, resetAll, slice } from './slice';
export { provide, provider, providers } from './providers';

/** Point the API client at the in-browser mock back end. Each journey's code loads the first time something asks for it. */
export function installMocks() {
  setLoader(need);
  setTransport(mockTransport);
  warm(location.pathname.replace(/^\/EdgeStore(?=\/|$)/, '')); // the app is served under /EdgeStore; routes are not
}
