import { useEffect, useState } from 'react';

type Faculty = { id: number; last_name: string; first_name: string; middle_initial: string | null };
type Schedule = { id: number; faculty_id: number; slot: string; room: string; session: string; subject: string | null; section: string | null };
type Entry = {
  id: number;
  faculty_id: number;
  slot: string;
  status: string;
  minutes_late: number | null;
  activity_type: string | null;
  activity_title: string | null;
  note: string | null;
};

const ROOMS = [
  '301', '302', '303', '304', '305', '306', '307', '310', '311', '312',
  'lab 1', 'lab 2', 'lab 3', 'lab 4',
  '112', '113'
];

export default function App() {
  const [view, setView] = useState<'daily' | 'admin'>('daily');
  const [faculty, setFaculty] = useState<Faculty[]>([]);

  useEffect(() => {
    fetch('/api/faculty').then(r => r.json()).then(setFaculty);
  }, []);

  return (
    <main style={{ padding: 24, fontFamily: 'system-ui' }}>
      <h1>CTU Naga — Daily Monitoring</h1>

      <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
        <button onClick={() => setView('daily')} style={{ padding: 10, fontWeight: view === 'daily' ? 'bold' : 'normal' }}>Daily Entry</button>
        <button onClick={() => setView('admin')} style={{ padding: 10, fontWeight: view === 'admin' ? 'bold' : 'normal' }}>Manage Schedule</button>
      </div>

      {view === 'daily' ? <DailyView faculty={faculty} /> : <AdminView faculty={faculty} />}
    </main>
  );
}

// --- DAILY ENTRY COMPONENT ---
function DailyView({ faculty }: { faculty: Faculty[] }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [schedule, setSchedule] = useState<Schedule[]>([]);
  const [entries, setEntries] = useState<Record<string, Entry>>({});
  const [session, setSession] = useState<'day' | 'evening'>('day');

  const dow = new Date(date + 'T00:00:00').getDay();

  useEffect(() => {
    fetch(`/api/entries?date=${date}&dow=${dow}`)
      .then(r => r.json())
      .then(data => {
        if (data.schedule) setSchedule(data.schedule);
        if (data.entries) {
          setEntries(Object.fromEntries(data.entries.map((e: Entry) => [`${e.faculty_id}|${e.slot}`, e])));
        }
      });
  }, [date, dow]);

  async function saveEntry(
    faculty_id: number,
    schedule_id: number,
    slot: string,
    status: string,
    extra: Partial<Entry> = {}
  ) {
    const key = `${faculty_id}|${slot}`;
    const base = entries[key];

    const newEntry = {
      ...base,
      entry_date: date,
      faculty_id,
      schedule_id,
      slot,
      session,
      status,
      minutes_late: extra.minutes_late !== undefined ? extra.minutes_late : (base?.minutes_late ?? null),
      activity_type: extra.activity_type !== undefined ? extra.activity_type : (base?.activity_type ?? null),
      activity_title: extra.activity_title !== undefined ? extra.activity_title : (base?.activity_title ?? null),
      note: extra.note !== undefined ? extra.note : (base?.note ?? null),
    } as Entry;

    setEntries(prev => ({ ...prev, [key]: newEntry }));

    await fetch('/api/entries', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(newEntry)
    });
  }

  const slots = [...new Set(schedule.filter(s => s.session === session).map(s => s.slot))].sort();

  return (
    <div>
      <div style={{ marginBottom: 20, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} style={{ padding: 8 }} />
        <button onClick={() => setSession('day')} style={{ padding: 8, fontWeight: session === 'day' ? 'bold' : 'normal' }}>Day</button>
        <button onClick={() => setSession('evening')} style={{ padding: 8, fontWeight: session === 'evening' ? 'bold' : 'normal' }}>Evening</button>

        <button
          onClick={() => {
            window.location.href = `/api/report-daily-download?date=${date}&t=${Date.now()}`;
          }}
          style={{ marginLeft: 'auto', padding: '8px 16px', background: '#0d6efd', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer' }}
        >
          Download Daily Excel
        </button>

        <button
          onClick={() => {
            window.location.href = `/api/report-weekly?direct=1&t=${Date.now()}`;
          }}
          style={{ padding: '8px 16px', background: '#28a745', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer' }}
        >
          Generate Weekly Excel
        </button>
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#f0f0f0', textAlign: 'left' }}>
            <th style={{ padding: 10, border: '1px solid #ccc' }}>Faculty Name</th>
            {slots.map(slot => <th key={slot} style={{ padding: 10, border: '1px solid #ccc' }}>{slot}</th>)}
          </tr>
        </thead>
        <tbody>
          {faculty.map(f => {
            const rowSchedules = schedule.filter(s => s.faculty_id === f.id && s.session === session);
            if (!rowSchedules.length) return null;

            return (
              <tr key={f.id}>
                <td style={{ padding: 10, border: '1px solid #ccc' }}>{f.last_name}, {f.first_name}</td>
                {slots.map(slot => {
                  const sched = rowSchedules.find(s => s.slot === slot);
                  if (!sched) return <td key={slot} style={{ background: '#fafafa', border: '1px solid #ccc' }} />;

                  const entry = entries[`${f.id}|${slot}`];
                  const status = entry?.status || 'present';
                  const bgColor =
                    status === 'not_present' ? '#fee2e2' :
                    status === 'late' ? '#ffedd5' :
                    '#dcfce7';

                  return (
                    <td key={slot} style={{ padding: 4, border: '1px solid #ccc', background: bgColor }}>
                      <div style={{ fontSize: 11, fontWeight: 'bold', marginBottom: 2 }}>
                        {sched.subject || 'No Subject'}
                      </div>
                      <div style={{ fontSize: 10, color: '#666', marginBottom: 4 }}>
                        {sched.section || 'No Section'} • Room: {sched.room}
                      </div>

                      <select
                        value={status}
                        onChange={e => {
                          const newStatus = e.target.value;
                          saveEntry(f.id, sched.id, slot, newStatus, {
                            minutes_late: null,
                            activity_type: newStatus === 'activity' ? 'written' : null,
                            activity_title: null,
                            note: null
                          });
                        }}
                        style={{ width: '100%', marginBottom: 4 }}
                      >
                        <option value="present">Present</option>
                        <option value="not_present">Not Present</option>
                        <option value="late">Late</option>
                        <option value="consultation_no_class">Consultation</option>
                        <option value="activity">Activity</option>
                      </select>

                      {status === 'late' && (
                        <input
                          type="number"
                          placeholder="Min late"
                          value={entry?.minutes_late ?? ''}
                          onChange={e => {
                            const val = e.target.value;
                            saveEntry(f.id, sched.id, slot, 'late', {
                              minutes_late: val ? parseInt(val) : null
                            });
                          }}
                          style={{ width: '100%', marginBottom: 4 }}
                        />
                      )}

                      {status === 'activity' && (
                        <>
                          <select
                            value={entry?.activity_type || 'written'}
                            onChange={e => {
                              saveEntry(f.id, sched.id, slot, 'activity', {
                                activity_type: e.target.value
                              });
                            }}
                            style={{ width: '100%', marginBottom: 4 }}
                          >
                            <option value="written">Written</option>
                            <option value="performance_task">Performance Task</option>
                          </select>
                          <input
                            type="text"
                            placeholder="Activity title / details"
                            value={entry?.activity_title || ''}
                            onChange={e => {
                              saveEntry(f.id, sched.id, slot, 'activity', {
                                activity_title: e.target.value || null
                              });
                            }}
                            style={{ width: '100%' }}
                          />
                        </>
                      )}

                      {status === 'consultation_no_class' && (
                        <input
                          type="text"
                          placeholder="Note (optional)"
                          value={entry?.note || ''}
                          onChange={e => {
                            saveEntry(f.id, sched.id, slot, 'consultation_no_class', {
                              note: e.target.value || null
                            });
                          }}
                          style={{ width: '100%' }}
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// --- ADMIN SCHEDULE COMPONENT ---
function AdminView({ faculty }: { faculty: Faculty[] }) {
  const [day, setDay] = useState(new Date().getDay());
  const [schedules, setSchedules] = useState<Schedule[]>([]);

  const [facultyId, setFacultyId] = useState('');
  const [session, setSession] = useState('day');
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('09:00');
  const [room, setRoom] = useState('');
  const [subject, setSubject] = useState('');
  const [section, setSection] = useState('');

  useEffect(() => {
    fetch(`/api/schedule?dow=${day}`).then(r => r.json()).then(setSchedules);
  }, [day]);

  async function addSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!facultyId || !startTime || !endTime || !room) return;

    const slot = `${startTime}-${endTime}`;

    await fetch('/api/schedule', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        faculty_id: parseInt(facultyId),
        day_of_week: day,
        session,
        slot,
        room,
        subject: subject.trim() || null,
        section: section.trim() || null
      })
    });

    fetch(`/api/schedule?dow=${day}`).then(r => r.json()).then(setSchedules);
    setRoom('');
    setSubject('');
    setSection('');
  }

  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <label style={{ marginRight: 10, fontWeight: 'bold' }}>Select Day:</label>
        <select value={day} onChange={e => setDay(parseInt(e.target.value))} style={{ padding: 8, fontSize: 16 }}>
          {days.map((d, i) => <option key={i} value={i}>{d}</option>)}
        </select>
      </div>

      <div style={{ background: '#f9f9f9', padding: 20, border: '1px solid #ddd', borderRadius: 8, marginBottom: 20 }}>
        <h3>Add Schedule for {days[day]}</h3>
        <form onSubmit={addSchedule} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <select value={facultyId} onChange={e => setFacultyId(e.target.value)} required style={{ padding: 8 }}>
            <option value="">Select Faculty...</option>
            {faculty.map(f => <option key={f.id} value={f.id}>{f.last_name}, {f.first_name}</option>)}
          </select>

          <input type="text" placeholder="Subject (e.g., Math)" value={subject} onChange={e => setSubject(e.target.value)} style={{ padding: 8 }} />
          <input type="text" placeholder="Section (e.g., BSIT-1A)" value={section} onChange={e => setSection(e.target.value)} style={{ padding: 8 }} />

          <select value={session} onChange={e => setSession(e.target.value)} style={{ padding: 8 }}>
            <option value="day">Day Session</option>
            <option value="evening">Evening Session</option>
          </select>

          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <label>Start:</label>
            <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} required style={{ padding: 8 }} />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <label>End:</label>
            <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} required style={{ padding: 8 }} />
          </div>

          <input type="text" list="room-list" placeholder="Select/type room..." value={room} onChange={e => setRoom(e.target.value)} required style={{ padding: 8 }} />
          <datalist id="room-list">
            {ROOMS.map(r => <option key={r} value={r} />)}
          </datalist>

          <button type="submit" style={{ padding: '8px 16px', background: '#007bff', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer' }}>Save Schedule</button>
        </form>
      </div>

      <h3>Current Schedules for {days[day]}</h3>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#f0f0f0', textAlign: 'left' }}>
            <th style={{ padding: 10, border: '1px solid #ccc' }}>Faculty</th>
            <th style={{ padding: 10, border: '1px solid #ccc' }}>Subject</th>
            <th style={{ padding: 10, border: '1px solid #ccc' }}>Section</th>
            <th style={{ padding: 10, border: '1px solid #ccc' }}>Session</th>
            <th style={{ padding: 10, border: '1px solid #ccc' }}>Time Slot</th>
            <th style={{ padding: 10, border: '1px solid #ccc' }}>Room</th>
          </tr>
        </thead>
        <tbody>
          {schedules.map(s => {
            const f = faculty.find(x => x.id === s.faculty_id);
            return (
              <tr key={s.id}>
                <td style={{ padding: 10, border: '1px solid #ccc' }}>{f ? `${f.last_name}, ${f.first_name}` : s.faculty_id}</td>
                <td style={{ padding: 10, border: '1px solid #ccc' }}>{s.subject || '-'}</td>
                <td style={{ padding: 10, border: '1px solid #ccc' }}>{s.section || '-'}</td>
                <td style={{ padding: 10, border: '1px solid #ccc', textTransform: 'capitalize' }}>{s.session}</td>
                <td style={{ padding: 10, border: '1px solid #ccc' }}>{s.slot}</td>
                <td style={{ padding: 10, border: '1px solid #ccc' }}>{s.room}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}