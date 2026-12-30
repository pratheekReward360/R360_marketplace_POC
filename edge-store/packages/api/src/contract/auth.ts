import * as z from 'zod';
import { endpoint } from '../endpoint';
import { Ok } from './common';

const CustomerLite = z.object({ name: z.string(), maskedMobile: z.string() });

export const session = endpoint({
  id: 'auth.session',
  method: 'GET',
  path: '/auth/session',
  tag: 'Auth',
  summary: 'Current session',
  auth: false,
  response: z.object({ signedIn: z.boolean(), customer: CustomerLite.nullable() }),
});

export const sendOtp = endpoint({
  id: 'auth.sendOtp',
  method: 'POST',
  path: '/auth/otp',
  tag: 'Auth',
  summary: 'Send a sign-in OTP to the mobile registered with Axis Bank',
  auth: false,
  body: z.object({ login: z.string().min(6).meta({ description: 'Registered mobile number or Customer ID' }) }),
  response: z.object({
    requestId: z.string(),
    maskedMobile: z.string(),
    resendInSec: z.number().int(),
    expiresInSec: z.number().int(),
  }),
});

export const verifyOtp = endpoint({
  id: 'auth.verifyOtp',
  method: 'POST',
  path: '/auth/otp/verify',
  tag: 'Auth',
  summary: 'Verify the OTP and start a session',
  description: 'Errors: 401 `otp_invalid`, 410 `otp_expired`.',
  auth: false,
  body: z.object({ requestId: z.string(), otp: z.string().length(6) }),
  response: z.object({ token: z.string(), customer: CustomerLite }),
});

export const logout = endpoint({
  id: 'auth.logout',
  method: 'POST',
  path: '/auth/logout',
  tag: 'Auth',
  summary: 'End the session',
  response: Ok,
});
