create table public.afo_2027_config (
  singleton boolean primary key default true check (singleton),
  abierta boolean not null default false,
  sheets_token_hash text
);
insert into public.afo_2027_config default values;

create table public.afo_2027_preinscripciones (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  fecha timestamptz not null default now(),
  nombre text not null,
  email text not null,
  telefono text not null,
  ciudad text,
  provincia text,
  pais text
);
alter table public.afo_2027_config enable row level security;
alter table public.afo_2027_preinscripciones enable row level security;
revoke all on public.afo_2027_config, public.afo_2027_preinscripciones from public, anon, authenticated;

create function public.afo_2027_es_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.fafg_admin_roles
    where usuario_id = auth.uid() and rol = 'admin'
  );
$$;
revoke all on function public.afo_2027_es_admin() from public, anon, authenticated;

create function public.afo_2027_estado() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'abierta', abierta,
    'admin', public.afo_2027_es_admin(),
    'registrada', exists(select 1 from public.afo_2027_preinscripciones where usuario_id = auth.uid())
  ) from public.afo_2027_config where singleton;
$$;

create function public.afo_2027_publicar(p_abierta boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.afo_2027_es_admin() then
    raise exception 'Acceso restringido' using errcode = '42501';
  end if;
  update public.afo_2027_config set abierta = p_abierta where singleton;
end;
$$;

create function public.afo_2027_registrar(p_nombre text, p_telefono text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_abierta boolean;
begin
  if auth.uid() is null then
    raise exception 'Sesión requerida' using errcode = '42501';
  end if;
  if p_nombre is null or length(trim(p_nombre)) not between 3 and 150
     or p_telefono is null or trim(p_telefono) !~ '^\+?[0-9 ().-]{8,35}$'
     or length(regexp_replace(p_telefono, '[^0-9]', '', 'g')) < 8 then
    raise exception 'Revisá los datos' using errcode = '22023';
  end if;
  select abierta into v_abierta from public.afo_2027_config where singleton for share;
  if v_abierta is distinct from true then
    raise exception 'Preinscripción cerrada' using errcode = '42501';
  end if;
  insert into public.afo_2027_preinscripciones (usuario_id, nombre, email, telefono, ciudad, provincia, pais)
  select id, trim(p_nombre), email, trim(p_telefono),
         left(raw_user_meta_data->>'ciudad', 150), left(raw_user_meta_data->>'provincia', 150),
         left(raw_user_meta_data->>'pais', 150)
  from auth.users where id = auth.uid() and email is not null
  on conflict (usuario_id) do nothing;
  if not exists(select 1 from public.afo_2027_preinscripciones where usuario_id = auth.uid()) then
    raise exception 'La cuenta debe tener correo' using errcode = '22023';
  end if;
end;
$$;

create function public.afo_2027_listado(p_token text) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.afo_2027_es_admin() and not exists (
    select 1 from public.afo_2027_config
    where singleton and length(p_token) = 64
      and sheets_token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
  ) then
    raise exception 'Acceso restringido' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(r) - 'usuario_id' order by r.fecha, r.usuario_id)
    from public.afo_2027_preinscripciones r
  ), '[]'::jsonb);
end;
$$;

create function public.afo_2027_clave_sheets(p_hash text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.afo_2027_es_admin() then
    raise exception 'Acceso restringido' using errcode = '42501';
  end if;
  if p_hash is not null and p_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Formato de clave inválido' using errcode = '22023';
  end if;
  update public.afo_2027_config set sheets_token_hash = p_hash where singleton;
end;
$$;

revoke all on function public.afo_2027_estado(), public.afo_2027_publicar(boolean),
  public.afo_2027_registrar(text,text), public.afo_2027_listado(text),
  public.afo_2027_clave_sheets(text) from public, anon, authenticated;
grant execute on function public.afo_2027_estado(), public.afo_2027_listado(text) to anon, authenticated;
grant execute on function public.afo_2027_publicar(boolean), public.afo_2027_registrar(text,text),
  public.afo_2027_clave_sheets(text) to authenticated;
