-- Nabz: database structure.
-- Paste this whole file into the Supabase SQL Editor and press Run. Safe to run more than once.

create schema if not exists private;
grant usage on schema private to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- One row per signed-up person (patient, or the person behind a doctor/hospital account).
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('patient', 'doctor')),
  full_name text not null default '',
  phone text,
  date_of_birth date,
  gender text,
  blood_group text,
  condition text,
  emergency_contact text,
  email_reminders boolean not null default true,
  created_at timestamptz not null default now()
);
-- Added later: upgrades a database created before this column existed.
alter table public.profiles add column if not exists email_reminders boolean not null default true;

-- The doctor directory. A row with user_id is a doctor who signed up (can take bookings).
-- A row without user_id is a public listing: patients contact them directly.
create table if not exists public.doctors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  kind text not null default 'doctor' check (kind in ('doctor', 'hospital')),
  name text not null,
  qualification text,
  specialization text not null default 'General Physician',
  specialities text[] not null default '{}',
  registration_no text,
  clinic_name text,
  address text,
  area text,
  state text,
  phone text,
  email text,
  website text,
  fee integer check (fee is null or fee >= 0),
  timings text,
  days text,
  experience_years integer check (experience_years is null or experience_years between 0 and 80),
  languages text[] not null default '{}',
  about text,
  accepts_bookings boolean not null default false,
  verified boolean not null default false,
  source text not null default 'self',
  source_url text,
  created_at timestamptz not null default now()
);
create index if not exists doctors_specialization_idx on public.doctors (specialization);
-- Added later: upgrades a database created before "state" existed.
alter table public.doctors add column if not exists state text;
create index if not exists doctors_state_idx on public.doctors (state);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.profiles (id) on delete cascade,
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  preferred_date date not null,
  preferred_slot text not null default 'Any time',
  reason text not null default '' check (char_length(reason) <= 2000),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'declined', 'cancelled', 'completed')),
  confirmed_time text,
  doctor_note text,
  -- 'request': the patient asked. 'checkup': the doctor set the next check-up date.
  kind text not null default 'request',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Added later: upgrades a database created before this column existed.
alter table public.appointments add column if not exists kind text not null default 'request';
do $$
begin
  alter table public.appointments add constraint appointments_kind_check check (kind in ('request', 'checkup'));
exception when duplicate_object then null;
end
$$;
create index if not exists appointments_patient_idx on public.appointments (patient_id);
create index if not exists appointments_doctor_idx on public.appointments (doctor_id);

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  sender text not null check (sender in ('patient', 'doctor')),
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists messages_pair_idx on public.messages (patient_id, doctor_id, created_at);

create table if not exists public.vitals (
  id bigint generated always as identity primary key,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  value numeric not null,
  value2 numeric,
  note text check (note is null or char_length(note) <= 500),
  recorded_at timestamptz not null default now()
);
create index if not exists vitals_patient_idx on public.vitals (patient_id, kind, recorded_at);

create table if not exists public.diary_entries (
  id bigint generated always as identity primary key,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  entry_date date not null default current_date,
  feeling smallint not null check (feeling between 1 and 5),
  pain smallint check (pain is null or pain between 0 and 10),
  symptoms text check (symptoms is null or char_length(symptoms) <= 2000),
  side_effects text check (side_effects is null or char_length(side_effects) <= 2000),
  note text check (note is null or char_length(note) <= 2000),
  created_at timestamptz not null default now()
);
create index if not exists diary_patient_idx on public.diary_entries (patient_id, entry_date);

create table if not exists public.reports (
  id bigint generated always as identity primary key,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  kind text not null default 'Lab report',
  storage_path text not null,
  note text check (note is null or char_length(note) <= 1000),
  report_date date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists reports_patient_idx on public.reports (patient_id, report_date);

create table if not exists public.medications (
  id bigint generated always as identity primary key,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  prescribed_by uuid references public.doctors (id) on delete set null,
  name text not null check (char_length(name) between 1 and 200),
  dose text,
  times_per_day smallint not null default 1 check (times_per_day between 1 and 6),
  instructions text check (instructions is null or char_length(instructions) <= 1000),
  start_date date not null default current_date,
  end_date date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists medications_patient_idx on public.medications (patient_id);

create table if not exists public.med_logs (
  id bigint generated always as identity primary key,
  medication_id bigint not null references public.medications (id) on delete cascade,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  log_date date not null default current_date,
  slot smallint not null check (slot between 1 and 6),
  created_at timestamptz not null default now(),
  unique (medication_id, log_date, slot)
);
create index if not exists med_logs_patient_idx on public.med_logs (patient_id, log_date);

create table if not exists public.summaries (
  id bigint generated always as identity primary key,
  patient_id uuid not null references public.profiles (id) on delete cascade,
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  created_by uuid not null default auth.uid(),
  content jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists summaries_pair_idx on public.summaries (patient_id, doctor_id, created_at desc);

-- One row per email sent, so nobody gets the same email twice. Only the server (secret key) uses it.
create table if not exists public.email_log (
  id bigint generated always as identity primary key,
  kind text not null,
  ref text not null,
  sent_at timestamptz not null default now(),
  unique (kind, ref)
);

-- ---------------------------------------------------------------------------
-- Helper functions used by the access rules
-- ---------------------------------------------------------------------------

create or replace function private.my_doctor_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select d.id from public.doctors d where d.user_id = (select auth.uid()) limit 1
$$;

create or replace function private.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.id = (select auth.uid())
$$;

-- True once the doctor has confirmed an appointment with this patient.
create or replace function private.linked(p_patient uuid, p_doctor uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.appointments a
    where a.patient_id = p_patient and a.doctor_id = p_doctor
      and a.status in ('confirmed', 'completed')
  )
$$;

-- True if the signed-in doctor has a confirmed appointment with this patient.
create or replace function private.is_my_patient(p_patient uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.linked(p_patient, private.my_doctor_id())
$$;

-- True if this patient has ever asked the signed-in doctor for an appointment.
create or replace function private.requested_me(p_patient uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.appointments a
    where a.patient_id = p_patient and a.doctor_id = private.my_doctor_id()
  )
$$;

create or replace function private.doctor_takes_bookings(p_doctor uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.doctors d
    where d.id = p_doctor and d.accepts_bookings and d.user_id is not null
  )
$$;

grant execute on all functions in schema private to anon, authenticated;

-- ---------------------------------------------------------------------------
-- New sign-ups: create the profile (and the directory entry for doctors)
-- ---------------------------------------------------------------------------

create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  r text := case when m ->> 'role' = 'doctor' then 'doctor' else 'patient' end;
begin
  begin
    insert into public.profiles (id, role, full_name, phone, condition)
    values (new.id, r, coalesce(m ->> 'full_name', ''), m ->> 'phone', m ->> 'condition')
    on conflict (id) do nothing;

    if r = 'doctor' then
      insert into public.doctors
        (user_id, kind, name, registration_no, specialization, clinic_name, phone, area, state, address, accepts_bookings)
      values (
        new.id,
        case when m ->> 'kind' = 'hospital' then 'hospital' else 'doctor' end,
        coalesce(nullif(m ->> 'full_name', ''), 'Unnamed'),
        m ->> 'registration_no',
        coalesce(nullif(m ->> 'specialization', ''), 'General Physician'),
        m ->> 'clinic_name',
        m ->> 'phone',
        m ->> 'area',
        m ->> 'state',
        m ->> 'address',
        true
      )
      on conflict (user_id) do nothing;
    end if;
  exception when others then
    -- Never block a sign-up. The website creates any missing rows on first sign-in.
    raise warning 'handle_new_user failed: %', sqlerrm;
  end;
  return new;
end
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end
$$;

drop trigger if exists appointments_touch on public.appointments;
create trigger appointments_touch before update on public.appointments
  for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Permissions: which columns the website may touch at all
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.doctors enable row level security;
alter table public.appointments enable row level security;
alter table public.messages enable row level security;
alter table public.vitals enable row level security;
alter table public.diary_entries enable row level security;
alter table public.reports enable row level security;
alter table public.medications enable row level security;
alter table public.med_logs enable row level security;
alter table public.summaries enable row level security;
alter table public.email_log enable row level security;

revoke all on public.profiles, public.doctors, public.appointments, public.messages,
  public.vitals, public.diary_entries, public.reports, public.medications,
  public.med_logs, public.summaries, public.email_log from anon, authenticated;

grant select on public.doctors to anon, authenticated;
-- "verified" and "source" are deliberately missing: only the site owner sets them, in the dashboard.
grant insert (user_id, kind, name, qualification, specialization, specialities, registration_no,
  clinic_name, address, area, state, phone, email, website, fee, timings, days, experience_years,
  languages, about, accepts_bookings) on public.doctors to authenticated;
grant update (kind, name, qualification, specialization, specialities, registration_no,
  clinic_name, address, area, state, phone, email, website, fee, timings, days, experience_years,
  languages, about, accepts_bookings) on public.doctors to authenticated;

grant select on public.profiles to authenticated;
grant insert (id, role, full_name, phone, date_of_birth, gender, blood_group, condition, emergency_contact, email_reminders)
  on public.profiles to authenticated;
grant update (full_name, phone, date_of_birth, gender, blood_group, condition, emergency_contact, email_reminders)
  on public.profiles to authenticated;

grant select on public.appointments to authenticated;
grant insert (patient_id, doctor_id, preferred_date, preferred_slot, reason, status, confirmed_time, doctor_note, kind)
  on public.appointments to authenticated;
grant update (status, confirmed_time, doctor_note) on public.appointments to authenticated;

grant select, insert on public.messages to authenticated;
grant select, insert, delete on public.vitals to authenticated;
grant select, insert, delete on public.diary_entries to authenticated;
grant select, insert, delete on public.reports to authenticated;
grant select, insert, delete on public.medications to authenticated;
grant update (name, dose, times_per_day, instructions, end_date, active) on public.medications to authenticated;
grant select, insert, delete on public.med_logs to authenticated;
grant select, insert on public.summaries to authenticated;

-- ---------------------------------------------------------------------------
-- Access rules: which rows each signed-in person may see or change
-- ---------------------------------------------------------------------------

-- doctors: everyone can read the directory; a doctor edits only their own entry
drop policy if exists doctors_read on public.doctors;
create policy doctors_read on public.doctors for select using (true);
drop policy if exists doctors_insert_own on public.doctors;
create policy doctors_insert_own on public.doctors for insert to authenticated
  with check (user_id = (select auth.uid()) and private.my_role() = 'doctor');
drop policy if exists doctors_update_own on public.doctors;
create policy doctors_update_own on public.doctors for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- profiles: your own, plus patients who have asked you (a doctor) for an appointment
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.requested_me(id));
drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- appointments
drop policy if exists appointments_read on public.appointments;
create policy appointments_read on public.appointments for select to authenticated
  using (patient_id = (select auth.uid()) or doctor_id = private.my_doctor_id());
drop policy if exists appointments_request on public.appointments;
create policy appointments_request on public.appointments for insert to authenticated
  with check (
    patient_id = (select auth.uid())
    and private.my_role() = 'patient'
    and private.doctor_takes_bookings(doctor_id)
    and kind = 'request'
    and status = 'pending'
    and confirmed_time is null
    and doctor_note is null
  );
drop policy if exists appointments_doctor_checkup on public.appointments;
create policy appointments_doctor_checkup on public.appointments for insert to authenticated
  with check (
    doctor_id = private.my_doctor_id()
    and private.is_my_patient(patient_id)
    and kind = 'checkup'
    and status = 'confirmed'
  );
drop policy if exists appointments_doctor_update on public.appointments;
create policy appointments_doctor_update on public.appointments for update to authenticated
  using (doctor_id = private.my_doctor_id()) with check (doctor_id = private.my_doctor_id());
drop policy if exists appointments_patient_cancel on public.appointments;
create policy appointments_patient_cancel on public.appointments for update to authenticated
  using (patient_id = (select auth.uid()))
  with check (patient_id = (select auth.uid()) and status = 'cancelled');

-- messages: only the two people in the conversation, and only after a confirmed appointment
drop policy if exists messages_read on public.messages;
create policy messages_read on public.messages for select to authenticated
  using (patient_id = (select auth.uid()) or doctor_id = private.my_doctor_id());
drop policy if exists messages_send on public.messages;
create policy messages_send on public.messages for insert to authenticated
  with check (
    private.linked(patient_id, doctor_id)
    and (
      (sender = 'patient' and patient_id = (select auth.uid()))
      or (sender = 'doctor' and doctor_id = private.my_doctor_id())
    )
  );

-- vitals, diary, reports, dose logs: the patient writes; the patient and their doctors read
drop policy if exists vitals_read on public.vitals;
create policy vitals_read on public.vitals for select to authenticated
  using (patient_id = (select auth.uid()) or private.is_my_patient(patient_id));
drop policy if exists vitals_insert on public.vitals;
create policy vitals_insert on public.vitals for insert to authenticated
  with check (patient_id = (select auth.uid()));
drop policy if exists vitals_delete on public.vitals;
create policy vitals_delete on public.vitals for delete to authenticated
  using (patient_id = (select auth.uid()));

drop policy if exists diary_read on public.diary_entries;
create policy diary_read on public.diary_entries for select to authenticated
  using (patient_id = (select auth.uid()) or private.is_my_patient(patient_id));
drop policy if exists diary_insert on public.diary_entries;
create policy diary_insert on public.diary_entries for insert to authenticated
  with check (patient_id = (select auth.uid()));
drop policy if exists diary_delete on public.diary_entries;
create policy diary_delete on public.diary_entries for delete to authenticated
  using (patient_id = (select auth.uid()));

drop policy if exists reports_read on public.reports;
create policy reports_read on public.reports for select to authenticated
  using (patient_id = (select auth.uid()) or private.is_my_patient(patient_id));
drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports for insert to authenticated
  with check (patient_id = (select auth.uid()));
drop policy if exists reports_delete on public.reports;
create policy reports_delete on public.reports for delete to authenticated
  using (patient_id = (select auth.uid()));

drop policy if exists med_logs_read on public.med_logs;
create policy med_logs_read on public.med_logs for select to authenticated
  using (patient_id = (select auth.uid()) or private.is_my_patient(patient_id));
drop policy if exists med_logs_insert on public.med_logs;
create policy med_logs_insert on public.med_logs for insert to authenticated
  with check (patient_id = (select auth.uid()));
drop policy if exists med_logs_delete on public.med_logs;
create policy med_logs_delete on public.med_logs for delete to authenticated
  using (patient_id = (select auth.uid()));

-- medications: a patient manages their own list; a doctor prescribes for their patients
drop policy if exists medications_read on public.medications;
create policy medications_read on public.medications for select to authenticated
  using (patient_id = (select auth.uid()) or private.is_my_patient(patient_id));
drop policy if exists medications_insert on public.medications;
create policy medications_insert on public.medications for insert to authenticated
  with check (
    (patient_id = (select auth.uid()) and prescribed_by is null)
    or (private.is_my_patient(patient_id) and prescribed_by = private.my_doctor_id())
  );
drop policy if exists medications_update on public.medications;
create policy medications_update on public.medications for update to authenticated
  using (
    (patient_id = (select auth.uid()) and prescribed_by is null)
    or (prescribed_by = private.my_doctor_id() and private.is_my_patient(patient_id))
  );
drop policy if exists medications_delete on public.medications;
create policy medications_delete on public.medications for delete to authenticated
  using (
    (patient_id = (select auth.uid()) and prescribed_by is null)
    or (prescribed_by = private.my_doctor_id() and private.is_my_patient(patient_id))
  );

-- summaries: the patient and the doctor of that conversation
drop policy if exists summaries_read on public.summaries;
create policy summaries_read on public.summaries for select to authenticated
  using (patient_id = (select auth.uid()) or doctor_id = private.my_doctor_id());
drop policy if exists summaries_insert on public.summaries;
create policy summaries_insert on public.summaries for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and private.linked(patient_id, doctor_id)
    and (patient_id = (select auth.uid()) or doctor_id = private.my_doctor_id())
  );

-- ---------------------------------------------------------------------------
-- File storage for reports and photos (private; 10 MB per file)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values ('reports', 'reports', false, 10485760)
on conflict (id) do nothing;

drop policy if exists reports_files_upload on storage.objects;
create policy reports_files_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'reports' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists reports_files_read on storage.objects;
create policy reports_files_read on storage.objects for select to authenticated
  using (
    bucket_id = 'reports'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1 from public.reports r
        where r.storage_path = name and private.is_my_patient(r.patient_id)
      )
    )
  );
drop policy if exists reports_files_delete on storage.objects;
create policy reports_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'reports' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- Live chat: send new messages to open browser windows
-- ---------------------------------------------------------------------------

do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; when undefined_object then null;
end
$$;
