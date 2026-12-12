import { getDatabase } from '@netlify/database';
import type { Context } from '@netlify/functions';

export default async (req: Request, _ctx: Context) => {
  const db = getDatabase();
  const url = new URL(req.url);

  if (req.method === 'GET') {
    const dow = url.searchParams.get('dow');
    try {
      const schedules = await db.sql`
        SELECT * FROM schedule WHERE day_of_week = ${dow} ORDER BY slot ASC
      `;
      return Response.json(schedules);
    } catch (error) {
      return Response.json({ error: 'Failed' }, { status: 500 });
    }
  }

  if (req.method === 'POST') {
    const b = await req.json();
    try {
      await db.sql`
        INSERT INTO schedule (faculty_id, day_of_week, session, slot, room, subject, section)
        VALUES (${b.faculty_id}, ${b.day_of_week}, ${b.session}, ${b.slot}, ${b.room}, ${b.subject}, ${b.section})
        ON CONFLICT (faculty_id, day_of_week, slot) 
        DO UPDATE SET 
          room = EXCLUDED.room, 
          session = EXCLUDED.session,
          subject = EXCLUDED.subject,
          section = EXCLUDED.section;
      `;
      return Response.json({ ok: true });
    } catch (error) {
      console.error(error);
      return Response.json({ error: 'Failed to save' }, { status: 500 });
    }
  }
};