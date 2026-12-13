-- Create tables
CREATE TABLE IF NOT EXISTS faculty (
  id              serial primary key,
  last_name       text not null,
  first_name      text not null,
  middle_initial  text,
  employment_type text not null check (employment_type in ('regular','part_time')),
  active          boolean not null default true,
  created_at      timestamptz not null default now()
);

CREATE TABLE IF NOT EXISTS schedule (
  id          serial primary key,
  faculty_id  int not null references faculty(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  session     text not null check (session in ('day','evening')),
  slot        text not null,
  room        text,
  subject     text,
  section     text,
  active      boolean not null default true,
  unique (faculty_id, day_of_week, slot)
);

CREATE TABLE IF NOT EXISTS entries (
  id              serial primary key,
  entry_date      date not null,
  faculty_id      int not null references faculty(id),
  schedule_id     int references schedule(id),
  session         text not null check (session in ('day','evening')),
  slot            text not null,
  status          text not null check (status in ('present','not_present','late','consultation_no_class','activity')),
  minutes_late    int,
  activity_type   text check (activity_type in ('written','performance_task')),
  activity_title  text,
  room_override   text,
  note            text,
  updated_at      timestamptz not null default now(),
  unique (entry_date, faculty_id, slot)
);

CREATE INDEX IF NOT EXISTS idx_entries_date ON entries (entry_date);

-- Insert faculty data
INSERT INTO faculty (last_name, first_name, middle_initial, employment_type) VALUES
 ('ABRAHEM','ANQUI','P.','regular'),
 ('CABATINGAN','MERIAM','E.','regular'),
 ('CORTES','JOEFREY',null,'regular'),
 ('FLORES','MARIA CHRISTINA','A.','regular'),
 ('GAMBOA','FRANCIS VAL',null,'regular'),
 ('LABRADO','OFELIA',null,'regular'),
 ('PINGUL','LIGORIA',null,'regular'),
 ('TRINIDAD','GLENN',null,'regular'),
 ('ALIGANGA','ROSEL','A.','part_time'),
 ('BASALAN','JAMES',null,'part_time'),
 ('BASTISMO','MARIFE',null,'part_time'),
 ('BENOCILLA','JEPTHY','A.','part_time'),
 ('DEGUITOS','RUMSIE','E.','part_time'),
 ('ENCISO','JAMES',null,'part_time'),
 ('GANTUANGCO','JOHN HERALD',null,'part_time'),
 ('LAPIZ','RANDY',null,'part_time'),
 ('LARGO','OWEN',null,'part_time'),
 ('MENDOZA','ERWIN',null,'part_time'),
 ('MISA','JOSE VINCENT',null,'part_time'),
 ('NILAY','BARRY',null,'part_time'),
 ('PANUCAT','LOGAN','M.','part_time'),
 ('URIANHIPPS','PAŇARES','M.','part_time'),
 ('VILLARIN','JOHN PAUL',null,'part_time')
ON CONFLICT (id) DO NOTHING;