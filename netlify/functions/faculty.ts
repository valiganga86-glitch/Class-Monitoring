import { getDatabase } from '@netlify/database';
import type { Context } from '@netlify/functions';

export default async (_req: Request, _ctx: Context) => {
  try {
    const db = getDatabase();
    const faculty = await db.sql`
      SELECT id, last_name, first_name, middle_initial, employment_type 
      FROM faculty 
      WHERE active = true
      ORDER BY employment_type DESC, last_name ASC
    `;
    return Response.json(faculty);
  } catch (error) {
    console.error(error);
    return Response.json({ error: 'Failed to fetch faculty' }, { status: 500 });
  }
};