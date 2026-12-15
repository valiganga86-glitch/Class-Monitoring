import { getDatabase } from '@netlify/database';
import * as ExcelJS from 'exceljs';

export default async (req: Request, _ctx: any) => {
  try {
    const url = new URL(req.url);

    // Default to today in Philippine Time (UTC+8) if no date is passed
    const nowPHT = new Date(Date.now() + 8 * 60 * 60 * 1000);
    const defaultDate = nowPHT.toISOString().slice(0, 10);
    const date = url.searchParams.get('date') || defaultDate;

    const db = getDatabase();

    const [y, m, d] = date.split('-').map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday ... 6 = Saturday

    const faculty = await db.sql`
      SELECT id, last_name, first_name, middle_initial, employment_type
      FROM faculty
      WHERE active = true
      ORDER BY employment_type DESC, last_name ASC
    `;

    const schedules = await db.sql`
      SELECT *
      FROM schedule
      WHERE day_of_week = ${dow}
      ORDER BY session ASC, slot ASC
    `;

    const entries = await db.sql`
      SELECT *
      FROM entries
      WHERE entry_date = ${date}
    `;

    const WorkbookCtor =
      (ExcelJS as any).Workbook ?? (ExcelJS as any).default?.Workbook;

    const workbook = new WorkbookCtor();
    const sheet = workbook.addWorksheet('Daily Monitoring');

    sheet.columns = [
      { header: 'Faculty', key: 'faculty', width: 28 },
      { header: 'Type', key: 'type', width: 12 },
      { header: 'Session', key: 'session', width: 12 },
      { header: 'Time Slot', key: 'slot', width: 16 },
      { header: 'Room', key: 'room', width: 12 },
      { header: 'Subject', key: 'subject', width: 22 },
      { header: 'Section', key: 'section', width: 15 },
      { header: 'Status', key: 'status', width: 20 },
      { header: 'Minutes Late', key: 'minutes', width: 14 },
      { header: 'Activity / Note', key: 'note', width: 26 }
    ];

    const facultyMap = new Map<number, any>();
    faculty.forEach((f: any) => facultyMap.set(f.id, f));

    const entryMap = new Map<string, any>();
    entries.forEach((e: any) => entryMap.set(`${e.faculty_id}|${e.slot}`, e));

    const statusLabel = (s: string) => {
      if (s === 'present') return 'Present';
      if (s === 'not_present') return 'Not Present';
      if (s === 'late') return 'Present but Late';
      if (s === 'consultation_no_class') return 'Consultation / No Class';
      if (s === 'activity') return 'Activity';
      return s;
    };

    schedules.forEach((s: any) => {
      const f = facultyMap.get(s.faculty_id);
      if (!f) return;

      const e = entryMap.get(`${s.faculty_id}|${s.slot}`);
      const status = e?.status || 'present';
      const name = `${f.last_name}, ${f.first_name} ${f.middle_initial || ''}`.trim();

      let note = '';
      if (status === 'activity' && e?.activity_type) {
        note =
          e.activity_type === 'performance_task'
            ? 'Performance Task'
            : 'Written';
        if (e.activity_title) note += ` - ${e.activity_title}`;
      } else if (status === 'consultation_no_class' && e?.note) {
        note = e.note;
      }

      sheet.addRow({
        faculty: name,
        type: f.employment_type === 'part_time' ? 'Part-time' : 'Regular',
        session: s.session === 'evening' ? 'Evening' : 'Day',
        slot: s.slot,
        room: e?.room_override || s.room || '',
        subject: s.subject || '',
        section: s.section || '',
        status: statusLabel(status),
        minutes: status === 'late' ? (e?.minutes_late ?? '') : '',
        note
      });
    });

    // Style header row
    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD3D3D3' }
    };

    // Color status cells (Green / Red / Orange)
    sheet.eachRow((row: any, rowNumber: number) => {
      if (rowNumber === 1) return;

      const statusCell = row.getCell('status');
      const status = statusCell.value;

      const fillColor =
        status === 'Not Present'
          ? 'FFFEE2E2' // Red
          : status === 'Present but Late'
          ? 'FFFFEDD5' // Orange
          : 'FFDCFCE7'; // Green

      statusCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: fillColor }
      };
    });

    const rawBuffer = await workbook.xlsx.writeBuffer();
    const bytes =
      rawBuffer instanceof Uint8Array
        ? rawBuffer
        : new Uint8Array(rawBuffer as ArrayBuffer);

    const filename = `daily-report-${date}.xlsx`;

    return new Response(bytes, {
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store'
      }
    });
  } catch (error: any) {
    console.error('Daily report error:', error);
    return Response.json(
      { error: error?.message || 'Failed to generate daily report' },
      { status: 500 }
    );
  }
};