import { getDatabase } from '@netlify/database';
import { getStore } from '@netlify/blobs';
import ExcelJS from 'exceljs';

export default async (_req: Request, _ctx: any) => {
  const db = getDatabase();
  const store = getStore('reports');

  // 1. Calculate dates for this week (Monday to Sunday)
  const today = new Date();
  const currentDay = today.getDay(); // 0 is Sunday, 1 is Monday
  const distanceToMonday = currentDay === 0 ? -6 : 1 - currentDay;
  
  const monday = new Date(today.setDate(today.getDate() + distanceToMonday));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  const startDate = monday.toISOString().split('T')[0];
  const endDate = sunday.toISOString().split('T')[0];

  try {
    // 2. Fetch data for the week
    const faculty = await db.sql`SELECT id, last_name, first_name FROM faculty WHERE active = true ORDER BY last_name`;
    const entries = await db.sql`
      SELECT faculty_id, entry_date, slot, status, minutes_late 
      FROM entries 
      WHERE entry_date >= ${startDate} AND entry_date <= ${endDate}
    `;

    // 3. Create Excel Workbook
    const workbook = new ExcelJS.Workbook();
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

    // 4. Process data
    faculty.forEach((f: any) => {
      const rowData: any = { name: `${f.last_name}, ${f.first_name}`, absences: 0, late: 0 };
      const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']; // JS getDay() index

      const fEntries = entries.filter((e: any) => e.faculty_id === f.id);

      fEntries.forEach((e: any) => {
        const d = new Date(e.entry_date).getDay();
        const dayKey = days[d];
        
        // Format cell content: e.g., "08:00: P"
        const time = e.slot.split('-')[0];
        let text = `${time}: `;
        if (e.status === 'present') text += 'P';
        else if (e.status === 'not_present') { text += 'NP'; rowData.absences++; }
        else if (e.status === 'late') { text += `L(${e.minutes_late}m)`; rowData.late++; }
        else if (e.status === 'consultation_no_class') text += 'C';
        else if (e.status === 'activity') text += 'A';

        rowData[dayKey] = rowData[dayKey] ? `${rowData[dayKey]}, ${text}` : text;
      });

      sheet.addRow(rowData);
    });

    // Style headers
    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD3D3D3' } };

    // 5. Save to Netlify Blobs
    const buffer = await workbook.xlsx.writeBuffer();
    await store.set(`weekly-report-${startDate}.xlsx`, buffer as ArrayBuffer, {
      metadata: { contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }
    });

    return Response.json({ ok: true, message: `Report generated for ${startDate} to ${endDate}`, filename: `weekly-report-${startDate}.xlsx` });
  } catch (error) {
    console.error(error);
    return Response.json({ error: 'Failed to generate report' }, { status: 500 });
  }
};