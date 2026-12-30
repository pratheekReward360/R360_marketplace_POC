import { ApiError } from '@edge/api';

/** A service behind the orchestrator did not answer, or answered with something it should not. */
export class UpstreamError extends Error {
  constructor(
    readonly service: string,
    readonly reason: 'timeout' | 'network' | 'http' | 'invalid',
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'UpstreamError';
  }
}

/** What the member may be told. Anything else stays in the log. */
export function toApiError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  if (e instanceof UpstreamError) return new ApiError(503, 'service_unavailable', 'The store is not available right now. Please try again in a moment.');
  return new ApiError(500, 'internal_error', 'Something went wrong on our side. Please try again.');
}
