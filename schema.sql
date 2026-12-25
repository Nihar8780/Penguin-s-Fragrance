-- Run once in Supabase > SQL Editor
create table adm_admins (user_id uuid primary key references auth.users on delete cascade);
alter table adm_admins enable row level security;
create or replace function is_admin() returns boolean language sql security definer set search_path = public
as $$ select exists (select 1 from adm_admins where user_id = auth.uid()) $$;

create table adm_clients (id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), name text not null, phone text, email text, company text);
alter table adm_clients enable row level security;
create policy admin_only on adm_clients for all to authenticated using (is_admin()) with check (is_admin());

create table adm_leads (id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), name text not null, phone text not null, email text, service text, status text, notes text);
alter table adm_leads enable row level security;
create policy admin_only on adm_leads for all to authenticated using (is_admin()) with check (is_admin());

create table adm_projects (id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), name text not null, client_id uuid not null references adm_clients, service text, amount numeric not null, deadline date, status text);
alter table adm_projects enable row level security;
create policy admin_only on adm_projects for all to authenticated using (is_admin()) with check (is_admin());

create table adm_invoices (id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), number text not null unique, project_id uuid not null references adm_projects, amount numeric not null, date date not null, status text);
alter table adm_invoices enable row level security;
create policy admin_only on adm_invoices for all to authenticated using (is_admin()) with check (is_admin());

create table adm_expenses (id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), title text not null, category text, amount numeric not null, date date not null);
alter table adm_expenses enable row level security;
create policy admin_only on adm_expenses for all to authenticated using (is_admin()) with check (is_admin());

create table adm_employees (id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), name text not null, role text not null, email text, phone text, joined date not null, salary numeric not null, status text);
alter table adm_employees enable row level security;
create policy admin_only on adm_employees for all to authenticated using (is_admin()) with check (is_admin());

create table adm_attendance (id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), employee_id uuid not null references adm_employees, date date not null, status text, unique(employee_id,date));
alter table adm_attendance enable row level security;
create policy admin_only on adm_attendance for all to authenticated using (is_admin()) with check (is_admin());

create table adm_leaves (id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), employee_id uuid not null references adm_employees, from_date date not null, to_date date not null, reason text not null, status text, check (to_date >= from_date));
alter table adm_leaves enable row level security;
create policy admin_only on adm_leaves for all to authenticated using (is_admin()) with check (is_admin());

create table adm_payroll (id uuid primary key default gen_random_uuid(), created_at timestamptz default now(), employee_id uuid not null references adm_employees, month text not null, basic numeric not null, allowances numeric not null, deductions numeric not null, status text, unique(employee_id,month));
alter table adm_payroll enable row level security;
create policy admin_only on adm_payroll for all to authenticated using (is_admin()) with check (is_admin());

-- After creating your user in Authentication > Users, put your email below and run:
-- insert into adm_admins select id from auth.users where email = 'you@example.com';
