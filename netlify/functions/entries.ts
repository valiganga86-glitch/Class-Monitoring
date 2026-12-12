import { getDatabase } from '@netlify/database';
import type { Context } from '@netlify/functions';

export default async (req: Request, _ctx: Context) => {
  const db = getDatabase();
  const url = new URL(req.url);

  // GET: Fetch entries and schedule for a specific date
  if (req.method === 'GET') {
    const date = url.searchParams.get('date');
    const dow = url.searchParams.get('dow');

    try {
      const schedule = await db.sql`SELECT * FROM schedule WHERE day_of_week = ${dow}`;
      const entries = await db.sql`SELECT * FROM entries WHERE entry_date = ${date}`;
      return Response.json({ schedule, entries });
    } catch (error) {
      console.error(error);
      return Response.json({ error: 'Failed to fetch' }, { status: 500 });
    }
  }

  // POST: Save or update an entry
  if (req.method === 'POST') {
    const body = await req.json();
    try {
      await db.sql`
        INSERT INTO entries (entry_date, faculty_id, schedule_id, session, slot, status, minutes_late, activity_type)
        VALUES (${body.entry_date}, ${body.faculty_id}, ${body.schedule_id}, ${body.session}, ${body.slot}, ${body.status}, ${body.minutes_late}, ${body.activity_type})
        ON CONFLICT (entry_date, faculty_id, slot) 
        DO UPDATE SET 
          status = EXCLUDED.status,
          minutes_late = EXCLUDED.minutes_late,
          activity_type = EXCLUDED.activity_type,
          updated_at = now();
      `;
      return Response.json({ ok: true });
    } catch (error) {
      console.error(error);
      return Response.json({ error: 'Failed to save' }, { status: 500 });
    }
  }
};