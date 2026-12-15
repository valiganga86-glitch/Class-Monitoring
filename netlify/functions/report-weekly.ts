import { getDatabase } from '@netlify/database';
import { getStore } from '@netlify/blobs';
import * as ExcelJS from 'exceljs';

export default async (req: Request, _ctx: any) => {
  const url = new URL(req.url);
  const direct = url.searchParams.get('direct') === '1';

  try {
    const db = getDatabase();

    const now = new Date();
    const pht = new Date(now.getTime() + 8 * 60 * 60 * 1000);
    const day = pht.getUTCDay();
    const diffToMon = day === 0 ? -6 : 1 - day;

    const monday = new Date(Date.UTC(pht.getUTCFullYear(), pht.getUTCMonth(), pht.getUTCDate() + diffToMon));
    const sunday = new Date(monday);
    sunday.setUTCDate(monday.getUTCDate() + 6);

    const startDate = monday.toISOString().slice(0, 10);
    const endDate = sunday.toISOString().slice(0, 10);

    const faculty = await db.sql`
      SELECT id, last_name, first_name FROM faculty
      WHERE active = true ORDER BY last_name
    `;
    const entries = await db.sql`
      SELECT faculty_id, entry_date, slot, status, minutes_late
      FROM entries
      WHERE entry_date >= ${startDate} AND entry_date <= ${endDate}
    `;

    const WorkbookCtor = (ExcelJS as any).Workbook ?? (ExcelJS as any).default?.Workbook;
    const workbook = new WorkbookCtor();
    const sheet = workbook.addWorksheet('Weekly Report');

    sheet.columns = [
      { header: 'Instructor', key: 'name', width: 25 },
      { header: 'Monday', key: 'mon', width: 20 },
      { header: 'Tuesday', key: 'tue', width: 20 },
      { header: 'Wednesday', key: 'wed', width: 20 },
      { header: 'Thursday', key: 'thu', width: 20 },
      { header: 'Friday', key: 'fri', width: 20 },
      { header: 'Saturday', key: 'sat', width: 20 },
      { header: 'Sunday', key: 'sun', width: 20 },
      { header: 'Total Absences', key: 'absences', width: 15 },
      { header: 'Total Late', key: 'late', width: 15 }
    ];

    const dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

    faculty.forEach((f: any) => {
      const rowData: any = { name: `${f.last_name}, ${f.first_name}`, absences: 0, late: 0 };
      const fEntries = entries.filter((e: any) => e.faculty_id === f.id);

      fEntries.forEach((e: any) => {
        const dateStr = typeof e.entry_date === 'string'
          ? e.entry_date.slice(0, 10)
          : new Date(e.entry_date).toISOString().slice(0, 10);

        const [y, m, d] = dateStr.split('-').map(Number);
        const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
        const dayKey = dayKeys[dow];

        const time = e.slot.split('-')[0];
        let text = `${time}: `;
        if (e.status === 'present') text += 'P';
        else if (e.status === 'not_present') { text += 'NP'; rowData.absences++; }
        else if (e.status === 'late') { text += `L(${e.minutes_late ?? 0}m)`; rowData.late++; }
        else if (e.status === 'consultation_no_class') text += 'C';
        else if (e.status === 'activity') text += 'A';

        rowData[dayKey] = rowData[dayKey] ? `${rowData[dayKey]}, ${text}` : text;
      });

      sheet.addRow(rowData);
    });

    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD3D3D3' }
    };

    const rawBuffer = await workbook.xlsx.writeBuffer();
    const bytes = rawBuffer instanceof Uint8Array
      ? rawBuffer
      : new Uint8Array(rawBuffer as ArrayBuffer);

    const filename = `weekly-report-${startDate}.xlsx`;

    try {
      const store = getStore('reports');
      await store.set(filename, bytes);
    } catch (blobErr) {
      console.warn('Blob save skipped:', blobErr);
    }

    if (direct) {
      return new Response(bytes, {
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Cache-Control': 'no-store'
        }
      });
    }

    return Response.json({ ok: true, filename });
  } catch (error: any) {
    console.error('Report generation error:', error);
    return Response.json(
      { error: error?.message || 'Failed to generate report' },
      { status: 500 }
    );
  }
};