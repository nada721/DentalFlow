-- DentalFlow: schema + Row Level Security (multi-tenant)
-- Paste into Supabase > SQL Editor > New query > Run

create extension if not exists pgcrypto;

-- ============ TABLES ============

create table public.clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('admin', 'coordinator')),
  created_at timestamptz not null default now(),
  unique (id, clinic_id)
);
create index on public.profiles (clinic_id);

-- per-clinic counter used to generate DF-0001, DF-0002, ...
create table public.clinic_counters (
  clinic_id uuid primary key references public.clinics(id) on delete cascade,
  last_number int not null default 0
);

create table public.patients (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_code text not null,
  full_name text not null,
  phone text not null,
  lead_source text not null check (lead_source in
    ('WhatsApp', 'Instagram', 'Facebook', 'Call', 'Referral', 'Other')),
  interested_in text,
  inquiry_date date not null default current_date,
  coordinator_id uuid,
  status text not null default 'not_started'
    check (status in ('not_started', 'started_treatment')),
  treatment_plan_presented boolean not null default false,
  treatment_started_at timestamptz,
  not_started_reason text,
  next_followup_date date,
  created_at timestamptz not null default now(),
  unique (clinic_id, patient_code),
  unique (id, clinic_id),
  -- coordinator must belong to the same clinic
  foreign key (coordinator_id, clinic_id)
    references public.profiles (id, clinic_id),
  check (status <> 'started_treatment' or treatment_started_at is not null)
);
create index on public.patients (clinic_id);
create index on public.patients (clinic_id, coordinator_id);
create index on public.patients (clinic_id, next_followup_date);

create table public.followups (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_id uuid not null,
  method text not null check (method in ('whatsapp', 'phone', 'other')),
  result text not null check (result in
    ('no_response', 'interested', 'needs_time', 'price_concerns', 'appointment_booked')),
  notes text,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  -- follow-up must belong to a patient of the same clinic
  foreign key (patient_id, clinic_id)
    references public.patients (id, clinic_id) on delete cascade
);
create index on public.followups (clinic_id);
create index on public.followups (patient_id);

-- ============ HELPER FUNCTIONS ============

create or replace function public.current_clinic_id()
returns uuid language sql stable security definer set search_path = public as $$
  select clinic_id from public.profiles where id = auth.uid()
$$;

create or replace function public.current_user_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

-- ============ TRIGGERS ============

-- Generate patient_code (DF-0001) per clinic, safe under concurrency
create or replace function public.set_patient_code()
returns trigger language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into public.clinic_counters (clinic_id, last_number)
  values (new.clinic_id, 1)
  on conflict (clinic_id)
  do update set last_number = public.clinic_counters.last_number + 1
  returning last_number into n;
  new.patient_code := 'DF-' || lpad(n::text, 4, '0');
  return new;
end $$;

create trigger trg_set_patient_code
before insert on public.patients
for each row execute function public.set_patient_code();

-- Only admins can reassign; nobody can move a patient to another clinic
create or replace function public.guard_patient_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.clinic_id is distinct from old.clinic_id then
    raise exception 'clinic_id cannot be changed';
  end if;
  if new.patient_code is distinct from old.patient_code then
    raise exception 'patient_code cannot be changed';
  end if;
  if new.coordinator_id is distinct from old.coordinator_id
     and public.current_user_role() <> 'admin' then
    raise exception 'only admins can reassign patients';
  end if;
  return new;
end $$;

create trigger trg_guard_patient_update
before update on public.patients
for each row execute function public.guard_patient_update();

-- ============ ROW LEVEL SECURITY ============

alter table public.clinics enable row level security;
alter table public.profiles enable row level security;
alter table public.clinic_counters enable row level security;
alter table public.patients enable row level security;
alter table public.followups enable row level security;

-- clinic_counters: no policies = nobody can touch it directly (trigger only)

-- clinics
create policy clinics_select on public.clinics for select to authenticated
  using (id = public.current_clinic_id());
create policy clinics_update on public.clinics for update to authenticated
  using (id = public.current_clinic_id() and public.current_user_role() = 'admin')
  with check (id = public.current_clinic_id());

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (clinic_id = public.current_clinic_id());
create policy profiles_insert on public.profiles for insert to authenticated
  with check (clinic_id = public.current_clinic_id() and public.current_user_role() = 'admin');
create policy profiles_update on public.profiles for update to authenticated
  using (clinic_id = public.current_clinic_id() and public.current_user_role() = 'admin')
  with check (clinic_id = public.current_clinic_id());
create policy profiles_delete on public.profiles for delete to authenticated
  using (clinic_id = public.current_clinic_id() and public.current_user_role() = 'admin');

-- patients: admin sees all in clinic, coordinator only their own
create policy patients_select on public.patients for select to authenticated
  using (
    clinic_id = public.current_clinic_id()
    and (public.current_user_role() = 'admin' or coordinator_id = auth.uid())
  );
create policy patients_insert on public.patients for insert to authenticated
  with check (
    clinic_id = public.current_clinic_id()
    and (public.current_user_role() = 'admin' or coordinator_id = auth.uid())
  );
create policy patients_update on public.patients for update to authenticated
  using (
    clinic_id = public.current_clinic_id()
    and (public.current_user_role() = 'admin' or coordinator_id = auth.uid())
  )
  with check (clinic_id = public.current_clinic_id());
create policy patients_delete on public.patients for delete to authenticated
  using (clinic_id = public.current_clinic_id() and public.current_user_role() = 'admin');

-- followups: visible only if the patient is visible (patients RLS applies inside exists)
create policy followups_select on public.followups for select to authenticated
  using (
    clinic_id = public.current_clinic_id()
    and exists (select 1 from public.patients p where p.id = patient_id)
  );
create policy followups_insert on public.followups for insert to authenticated
  with check (
    clinic_id = public.current_clinic_id()
    and created_by = auth.uid()
    and exists (select 1 from public.patients p where p.id = patient_id)
  );
create policy followups_update on public.followups for update to authenticated
  using (clinic_id = public.current_clinic_id() and public.current_user_role() = 'admin')
  with check (clinic_id = public.current_clinic_id());
create policy followups_delete on public.followups for delete to authenticated
  using (clinic_id = public.current_clinic_id() and public.current_user_role() = 'admin');

-- ============ SIGN-UP: create a clinic + its first admin ============

create or replace function public.create_clinic_with_admin(clinic_name text, admin_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare new_clinic uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'user already belongs to a clinic';
  end if;
  insert into public.clinics (name) values (clinic_name) returning id into new_clinic;
  insert into public.profiles (id, clinic_id, full_name, role)
  values (auth.uid(), new_clinic, admin_name, 'admin');
  return new_clinic;
end $$;

revoke all on function public.create_clinic_with_admin(text, text) from public, anon;
grant execute on function public.create_clinic_with_admin(text, text) to authenticated;
