begin;
create schema if not exists fafg_private_auth;
revoke all on schema fafg_private_auth from public, anon, authenticated;
create table if not exists fafg_private_auth.dni_pilot_invites(
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  last_attempt timestamptz
);
alter table fafg_private_auth.dni_pilot_invites enable row level security;
revoke all on table fafg_private_auth.dni_pilot_invites from public, anon, authenticated;
create or replace function public.fafg_dni_pilot_mail(p_hash text, p_dni text)
returns text language plpgsql security definer set search_path = ''
as $$
declare selected_user uuid; destination text;
begin
  if coalesce(auth.role(),'') <> 'service_role' or p_hash is null or p_dni is null
     or p_hash !~ '^[0-9a-f]{64}$' or p_dni !~ '^[0-9]{7,8}$' then return null; end if;
  update fafg_private_auth.dni_pilot_invites
     set attempts=attempts+1,last_attempt=pg_catalog.now()
   where token_hash=p_hash and expires_at>pg_catalog.now() and attempts<5
     and (last_attempt is null or last_attempt < pg_catalog.now()-interval '75 seconds')
   returning user_id into selected_user;
  if selected_user is null then return null; end if;
  select u.email into destination from auth.users u
    join public.perfiles p on p.usuario_id=u.id
    join public.identidades_privadas i on p.jugador_id=i.jugador_id
   where u.id=selected_user and u.email_confirmed_at is not null and i.dni=p_dni;
  return destination;
end;
$$;
revoke all on function public.fafg_dni_pilot_mail(text,text) from public, anon, authenticated;
grant execute on function public.fafg_dni_pilot_mail(text,text) to service_role;
commit;