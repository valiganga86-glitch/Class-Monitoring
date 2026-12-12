import type { Context } from '@netlify/functions';

export default async (_req: Request, _ctx: Context) => {
  return Response.json({ ok: true, message: 'function is alive', time: new Date().toISOString() });
};