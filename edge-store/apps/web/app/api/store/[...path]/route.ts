import type { NextRequest } from 'next/server';
import { orchestrator } from '@edge/orchestrator';

/** Everything under /api/store. What answers it, and how, is in @edge/orchestrator. */
export const GET = (req: NextRequest) => orchestrator().handle(req, req.nextUrl.pathname.replace(/^\/api/, ''));
