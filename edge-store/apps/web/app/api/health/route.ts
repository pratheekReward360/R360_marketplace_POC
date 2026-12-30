import { connection } from 'next/server';
import { orchestrator } from '@edge/orchestrator';

/** For monitoring: is the store showing products, where from, and how old they are. */
export async function GET() {
  await connection();
  const health = orchestrator().health();
  return Response.json(health, { status: health.status === 'down' ? 503 : 200, headers: { 'Cache-Control': 'no-store' } });
}
