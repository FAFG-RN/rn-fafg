-- Bookmark for published sporting results only. No account privileges or identity verification.
begin;
create schema if not exists fafg_card_link_private;
revoke all on schema fafg_card_link_private from public, anon, authenticated;
create table if not exists fafg_card_link_private.secret (
 singleton boolean primary key default true check(singleton), pepper text not null check(length(pepper)>=64));
create table if not exists fafg_card_link_private.roster (
 name_key text primary key, public_name text not null, document_proof bytea unique not null);
create table if not exists fafg_card_link_private.selections (
 user_id uuid primary key references auth.users(id) on delete cascade,
 name_key text not null references fafg_card_link_private.roster(name_key) on delete cascade,
 linked_at timestamptz not null default now());
create table if not exists fafg_card_link_private.attempts (
 user_id uuid primary key references auth.users(id) on delete cascade,
 window_start timestamptz not null, attempts int not null check(attempts>=0));
create table if not exists fafg_card_link_private.name_attempts (
 name_key text primary key references fafg_card_link_private.roster(name_key) on delete cascade,
 window_start timestamptz not null, attempts int not null check(attempts>=0));
alter table fafg_card_link_private.name_attempts enable row level security;
alter table fafg_card_link_private.secret enable row level security;
alter table fafg_card_link_private.roster enable row level security;
alter table fafg_card_link_private.selections enable row level security;
alter table fafg_card_link_private.attempts enable row level security;
revoke all on all tables in schema fafg_card_link_private from public, anon, authenticated;

create or replace function fafg_card_link_private.name_key(input text)
returns text language sql immutable set search_path='' as $f$
 select pg_catalog.string_agg(part,' ' order by part collate "C")
 from pg_catalog.regexp_split_to_table(pg_catalog.regexp_replace(pg_catalog.translate(pg_catalog.upper(input),
 'ÁÉÍÓÚÜÑÀÈÌÒÙÂÊÎÔÛÄËÏÖÇ','AEIOUUNAEIOUAEIOUAEIOC'),'[^A-Z0-9]+',' ','g'),' +') part
 where part<>'';
$f$;
revoke all on function fafg_card_link_private.name_key(text) from public, anon, authenticated;

create or replace function public.fafg_mis_tarjetas_preferencia()
returns text language sql stable security definer set search_path='' as $f$
 select r.public_name from fafg_card_link_private.selections s
 join fafg_card_link_private.roster r using(name_key)
 where auth.role()='authenticated' and s.user_id=auth.uid();
$f$;
revoke all on function public.fafg_mis_tarjetas_preferencia() from public, anon, authenticated;
grant execute on function public.fafg_mis_tarjetas_preferencia() to authenticated;

create or replace function public.fafg_mis_tarjetas_vincular(p_nombre text,p_dni text)
returns jsonb language plpgsql security definer set search_path='' as $f$
declare actor uuid:=auth.uid(); n text; n_attempts int; card_name text; saved text;
begin
 if actor is null or auth.role() is distinct from 'authenticated' then return jsonb_build_object('status','not_matched'); end if;
 saved:=public.fafg_mis_tarjetas_preferencia();
 if saved is not null then return jsonb_build_object('status','linked','name',saved); end if;
 insert into fafg_card_link_private.attempts(user_id,window_start,attempts)
 values(actor,now(),1) on conflict(user_id) do update set
 attempts=case when fafg_card_link_private.attempts.window_start <= now()-interval '1 hour' then 1 else least(fafg_card_link_private.attempts.attempts+1,6) end,
 window_start=case when fafg_card_link_private.attempts.window_start <= now()-interval '1 hour' then now() else fafg_card_link_private.attempts.window_start end
 returning attempts into n_attempts;
 if n_attempts>5 then return jsonb_build_object('status','cooldown'); end if;
 if p_nombre is null or char_length(p_nombre)>140 or p_dni is null or p_dni !~ '^[1-9][0-9]{6,7}$' then return jsonb_build_object('status','not_matched'); end if;
 n:=fafg_card_link_private.name_key(p_nombre);
 if not exists(select 1 from fafg_card_link_private.roster where name_key=n) then return jsonb_build_object('status','not_matched'); end if;
 insert into fafg_card_link_private.name_attempts(name_key,window_start,attempts)
 values(n,now(),1) on conflict(name_key) do update set
 attempts=case when fafg_card_link_private.name_attempts.window_start <= now()-interval '1 hour' then 1 else least(fafg_card_link_private.name_attempts.attempts+1,21) end,
 window_start=case when fafg_card_link_private.name_attempts.window_start <= now()-interval '1 hour' then now() else fafg_card_link_private.name_attempts.window_start end
 returning attempts into n_attempts;
 if n_attempts>20 then return jsonb_build_object('status','not_matched'); end if;
 select r.public_name into card_name from fafg_card_link_private.roster r cross join fafg_card_link_private.secret k
 where k.singleton and r.name_key=n and r.document_proof=extensions.hmac(pg_catalog.convert_to(p_dni,'UTF8'),pg_catalog.convert_to(k.pepper,'UTF8'),'sha256');
 if not found then return jsonb_build_object('status','not_matched'); end if;
 insert into fafg_card_link_private.selections(user_id,name_key) values(actor,n) on conflict(user_id) do nothing;
 return jsonb_build_object('status','linked','name',public.fafg_mis_tarjetas_preferencia());
end;
$f$;
revoke all on function public.fafg_mis_tarjetas_vincular(text,text) from public, anon, authenticated;
grant execute on function public.fafg_mis_tarjetas_vincular(text,text) to authenticated;
commit;
