-- KANTIN LESTARI | Supabase PostgreSQL schema
-- Jalankan melalui Supabase Dashboard > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Pengguna Baru',
  email text not null unique,
  role text not null default 'employee' check (role in ('owner','employee')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.menus (
  id uuid primary key default gen_random_uuid(),
  menu_name text not null check (length(trim(menu_name)) between 1 and 100),
  price numeric(12,2) not null check (price >= 0),
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_name text not null check (length(trim(customer_name)) > 0),
  customer_phone text not null check (length(trim(customer_phone)) > 0),
  order_type text not null check (order_type in ('pickup','delivery')),
  delivery_address text,
  notes text,
  status text not null default 'waiting' check (status in ('waiting','preparing','ready','delivering','completed','cancelled')),
  created_by uuid not null references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint delivery_address_required check (order_type <> 'delivery' or nullif(trim(delivery_address),'') is not null)
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  menu_id uuid references public.menus(id) on delete set null,
  menu_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0)
);

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  old_status text,
  new_status text not null check (new_status in ('waiting','preparing','ready','delivering','completed','cancelled')),
  changed_by uuid not null references public.users(id),
  changed_at timestamptz not null default now()
);

create index if not exists idx_orders_created_at on public.orders(created_at desc);
create index if not exists idx_orders_status_created on public.orders(status, created_at desc);
create index if not exists idx_orders_customer_name on public.orders using gin (to_tsvector('simple', customer_name));
create index if not exists idx_order_items_order_id on public.order_items(order_id);
create index if not exists idx_status_history_order_id on public.order_status_history(order_id, changed_at);

-- Automatically create an employee profile after an Auth user is created/invited.
create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.users (id, name, email, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)), new.email, 'employee')
  on conflict (id) do update set email = excluded.email;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_auth_user();

create or replace function public.current_user_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.users where id = auth.uid() and is_active = true;
$$;
create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.users where id = auth.uid() and is_active = true);
$$;

-- Owner bootstrap: after creating your first Auth user, run this once with its UUID.
-- update public.users set role = 'owner' where id = 'YOUR_AUTH_USER_UUID';

alter table public.users enable row level security;
alter table public.menus enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;

-- Users can read their own profile; owner can manage all profiles.
drop policy if exists users_select_self_or_owner on public.users;
create policy users_select_self_or_owner on public.users for select to authenticated
using (id = auth.uid() or public.current_user_role() = 'owner');
drop policy if exists users_owner_update on public.users;
create policy users_owner_update on public.users for update to authenticated
using (public.current_user_role() = 'owner' and id <> auth.uid())
with check (public.current_user_role() = 'owner' and id <> auth.uid());
-- Prevent self-role escalation: profile updates are owner-only and owners cannot update own row.

create policy menus_read_active_users on public.menus for select to authenticated using (public.is_active_user());
create policy menus_owner_insert on public.menus for insert to authenticated with check (public.current_user_role() = 'owner');
create policy menus_owner_update on public.menus for update to authenticated using (public.current_user_role() = 'owner') with check (public.current_user_role() = 'owner');

create policy orders_read_active_users on public.orders for select to authenticated using (public.is_active_user());
-- Order writes are intentionally RPC-only; direct client INSERT/UPDATE is not granted.

create policy order_items_read_active_users on public.order_items for select to authenticated using (public.is_active_user());
create policy order_status_history_read_active_users on public.order_status_history for select to authenticated using (public.is_active_user());

-- Atomic order creation: header, line items and initial status are committed together.
create or replace function public.create_order(
  p_customer_name text,
  p_customer_phone text,
  p_order_type text,
  p_delivery_address text,
  p_notes text,
  p_items jsonb
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_order_id uuid;
  v_order_number text;
  v_item jsonb;
  v_menu public.menus%rowtype;
  v_qty integer;
begin
  if auth.uid() is null or not public.is_active_user() then raise exception 'Akun tidak aktif atau belum login.'; end if;
  if nullif(trim(p_customer_name),'') is null or nullif(trim(p_customer_phone),'') is null then raise exception 'Nama dan nomor pelanggan wajib diisi.'; end if;
  if p_order_type not in ('pickup','delivery') then raise exception 'Jenis pesanan tidak valid.'; end if;
  if p_order_type = 'delivery' and nullif(trim(p_delivery_address),'') is null then raise exception 'Alamat delivery wajib diisi.'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Pesanan harus memiliki minimal satu menu.'; end if;
  v_order_number := 'KL-' || to_char(now() at time zone 'Asia/Jakarta','YYMMDD') || '-' || upper(substr(encode(gen_random_bytes(4),'hex'),1,6));
  insert into public.orders(order_number,customer_name,customer_phone,order_type,delivery_address,notes,status,created_by)
  values(v_order_number,trim(p_customer_name),trim(p_customer_phone),p_order_type,nullif(trim(p_delivery_address),''),nullif(trim(p_notes),''),'waiting',auth.uid()) returning id into v_order_id;
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    if v_qty < 1 or v_qty > 999 then raise exception 'Jumlah menu tidak valid.'; end if;
    select * into v_menu from public.menus where id = (v_item->>'menu_id')::uuid and is_available = true;
    if not found then raise exception 'Salah satu menu tidak tersedia.'; end if;
    insert into public.order_items(order_id,menu_id,menu_name,quantity,unit_price)
    values(v_order_id,v_menu.id,v_menu.menu_name,v_qty,v_menu.price);
  end loop;
  insert into public.order_status_history(order_id,old_status,new_status,changed_by)
  values(v_order_id,null,'waiting',auth.uid());
  return jsonb_build_object('id',v_order_id,'order_number',v_order_number);
end; $$;

create or replace function public.update_order_status(p_order_id uuid, p_new_status text)
returns void language plpgsql security definer set search_path = public as $$
declare v_order public.orders%rowtype; v_allowed boolean := false;
begin
  if auth.uid() is null or not public.is_active_user() then raise exception 'Akun tidak aktif atau belum login.'; end if;
  select * into v_order from public.orders where id=p_order_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan.'; end if;
  if v_order.status = p_new_status then return; end if;
  v_allowed := case
    when v_order.status='waiting' then p_new_status in ('preparing','cancelled')
    when v_order.status='preparing' then p_new_status in ('ready','cancelled')
    when v_order.status='ready' and v_order.order_type='pickup' then p_new_status in ('completed','cancelled')
    when v_order.status='ready' and v_order.order_type='delivery' then p_new_status in ('delivering','cancelled')
    when v_order.status='delivering' then p_new_status in ('completed','cancelled')
    else false end;
  if not v_allowed then raise exception 'Perubahan status tidak sesuai alur pesanan.'; end if;
  update public.orders set status=p_new_status, updated_at=now() where id=p_order_id;
  insert into public.order_status_history(order_id,old_status,new_status,changed_by)
  values(p_order_id,v_order.status,p_new_status,auth.uid());
end; $$;

revoke all on function public.create_order(text,text,text,text,text,jsonb) from public;
grant execute on function public.create_order(text,text,text,text,text,jsonb) to authenticated;
revoke all on function public.update_order_status(uuid,text) from public;
grant execute on function public.update_order_status(uuid,text) to authenticated;
grant execute on function public.current_user_role() to authenticated;
grant execute on function public.is_active_user() to authenticated;

-- Ensure only an owner can change another user's role or active flag.
create or replace function public.protect_user_role_changes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() = old.id then
    if new.role is distinct from old.role or new.is_active is distinct from old.is_active then raise exception 'Pengguna tidak dapat mengubah peran atau status akunnya sendiri.'; end if;
  elsif public.current_user_role() <> 'owner' then raise exception 'Hanya pemilik yang dapat mengubah pengguna.';
  end if;
  return new;
end; $$;
drop trigger if exists protect_user_role_changes_trigger on public.users;
create trigger protect_user_role_changes_trigger before update on public.users
for each row execute function public.protect_user_role_changes();
