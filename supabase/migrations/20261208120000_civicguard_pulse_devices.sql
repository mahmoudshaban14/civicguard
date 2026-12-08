-- CivicGuard Pulse: let registered sensor boxes raise danger reports.
--
-- What this adds:
--   1. public.devices          one row per CivicGuard Pulse box. Its key is stored only as a SHA-256 hash.
--   2. public.device_readings  every reading a box sends (history).
--   3. reports.device_id       links a report to the box that raised it.
--   4. At most one open sensor report per box (unique partial index), so a
--      long alarm never floods the dashboard with copies.
--   5. Category 'structural-sensor-alert', routed to Building Safety / Municipal
--      Engineering. It is inactive, so citizens and the AI never pick it; only
--      the backend uses it for sensor reports.
--
-- Access: both new tables have RLS on, no policies, and no grants for anon or
-- authenticated. Only the backend (service role) reads or writes them.
-- Existing report policies, grants and triggers are unchanged; clients still
-- cannot update reports.device_id (UPDATE on reports is column-limited).

-- 1. Devices
create table if not exists public.devices (
  id           uuid primary key default gen_random_uuid(),
  device_id    text not null unique check (device_id ~ '^[A-Za-z0-9_-]{3,64}$'),
  name         text not null,
  building_id  text not null,
  key_hash     text not null check (key_hash ~ '^[0-9a-f]{64}$'),
  reporter_id  uuid not null references auth.users(id) on delete restrict,
  latitude     double precision not null check (latitude between -90 and 90),
  longitude    double precision not null check (longitude between -180 and 180),
  area_name    text,
  active       boolean not null default true,
  last_level   text not null default 'green' check (last_level in ('green', 'yellow', 'red')),
  last_seen_at timestamptz,
  created_at   timestamptz not null default now()
);

-- 2. Readings
create table if not exists public.device_readings (
  id          uuid primary key default gen_random_uuid(),
  device_id   uuid not null references public.devices(id) on delete cascade,
  received_at timestamptz not null default now(),
  level       text not null check (level in ('green', 'yellow', 'red')),
  calibrating boolean not null default false,
  reasons     text[] not null default '{}',
  payload     jsonb not null
);

create index if not exists device_readings_device_time_idx
  on public.device_readings (device_id, received_at desc);

alter table public.devices enable row level security;
alter table public.device_readings enable row level security;

revoke all on public.devices from anon, authenticated, public;
revoke all on public.device_readings from anon, authenticated, public;
grant select, insert, update, delete on public.devices to service_role;
grant select, insert, update, delete on public.device_readings to service_role;

-- 3. Link reports to the box that raised them
alter table public.reports
  add column if not exists device_id uuid references public.devices(id) on delete set null;

-- 4. One open sensor report per box
create unique index if not exists reports_one_open_sensor_alert_idx
  on public.reports (device_id)
  where device_id is not null
    and status not in ('resolved', 'rejected', 'duplicate', 'invalid');

-- 5. Category for sensor reports (inactive: hidden from citizens and the AI)
insert into public.categories (
  id, label, department, department_id, default_severity, active,
  explanation, severity_reason, keywords
)
select
  'structural-sensor-alert',
  'Building Structural Risk (Sensor Alert)',
  d.name,
  d.id,
  'Critical',
  false,
  'A CivicGuard Pulse sensor in the building reported a danger level: tilt, crack growth, a change in the building''s natural vibration, or repeated knocks.',
  'A structural warning from a building sensor needs urgent inspection by a structural engineer.',
  array[]::text[]
from public.departments d
where d.slug = 'building-safety'
on conflict (id) do nothing;

do $$
begin
  if not exists (select 1 from public.categories where id = 'structural-sensor-alert') then
    raise exception 'Department with slug building-safety not found: sensor category was not created';
  end if;
end $$;
