-- RLS assumption: the browser is untrusted. Roles are changed only from the SQL editor.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'customer' check (role in ('customer','admin'))
);
create table public.products (
  id uuid primary key default gen_random_uuid(),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '',
  price numeric(10,2) not null check (price > 0),
  active boolean not null default true
);
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  items jsonb not null,
  total numeric(10,2) not null,
  address text not null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;

create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') $$;

create policy "own profile" on public.profiles for select using (id = auth.uid());
create policy "read products" on public.products for select using (active or public.is_admin());
create policy "admin adds" on public.products for insert with check (public.is_admin());
create policy "admin edits" on public.products for update using (public.is_admin()) with check (public.is_admin());
-- No insert policy on orders: they can only be created by place_order().
create policy "read orders" on public.orders for select using (user_id = auth.uid() or public.is_admin());

create function public.new_user() returns trigger language plpgsql security definer set search_path = '' as
$$ begin insert into public.profiles (id) values (new.id); return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function public.new_user();
insert into public.profiles (id) select id from auth.users;

create function public.place_order(cart jsonb, delivery text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare lines jsonb; subtotal numeric; found int; wanted int; new_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if char_length(trim(delivery)) not between 10 and 500 then raise exception 'Invalid address'; end if;
  select count(*) into wanted from jsonb_each_text(cart);
  select jsonb_agg(jsonb_build_object('name', p.name, 'qty', c.value::int, 'price', p.price)),
         sum(p.price * c.value::int), count(*)
    into lines, subtotal, found
    from jsonb_each_text(cart) c join public.products p on p.id = c.key::uuid and p.active
    where c.value::int between 1 and 20;
  if wanted = 0 or found <> wanted then raise exception 'Cart has an unavailable item'; end if;
  insert into public.orders (user_id, items, total, address)
    values (auth.uid(), lines, subtotal + case when subtotal >= 1499 then 0 else 99 end, trim(delivery))
    returning id into new_id;
  return new_id;
end $$;
revoke execute on function public.place_order(jsonb, text) from public, anon;
grant execute on function public.place_order(jsonb, text) to authenticated;

insert into public.products (name, description, price) values
 ('Blue glaze mug','Holds 300 ml.',449), ('Block-print cushion','Cotton cover.',599), ('Mango wood board','For serving.',999);
