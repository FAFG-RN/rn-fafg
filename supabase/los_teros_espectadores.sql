begin;
create table if not exists public.amistosas_espectadores (
  ronda_id uuid primary key references public.amistosas_rondas(id) on delete cascade,
  token uuid unique not null default gen_random_uuid()
);
alter table public.amistosas_espectadores enable row level security;
revoke all on public.amistosas_espectadores from public, anon, authenticated;

create or replace function public.amistosa_qr_espectador(p_codigo text, p_activo boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_ronda uuid; v_token uuid;
begin
  select id into v_ronda from public.amistosas_rondas
  where codigo=upper(trim(p_codigo)) and creador=auth.uid();
  if v_ronda is null then raise exception 'Solo el organizador puede administrar el QR de espectadores'; end if;
  if p_activo is true then
    insert into public.amistosas_espectadores(ronda_id) values(v_ronda) on conflict(ronda_id) do nothing;
  elsif p_activo is false then
    delete from public.amistosas_espectadores where ronda_id=v_ronda;
  end if;
  select token into v_token from public.amistosas_espectadores where ronda_id=v_ronda;
  return jsonb_build_object('token',v_token);
end $$;
revoke all on function public.amistosa_qr_espectador(text,boolean) from public, anon, authenticated;
grant execute on function public.amistosa_qr_espectador(text,boolean) to authenticated;

create or replace function public.amistosa_tablero_espectador(p_token uuid, p_incluir_imagen boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r public.amistosas_rondas%rowtype; v_jugadores jsonb; v_imagen text;
begin
  select rr.* into r from public.amistosas_espectadores e
  join public.amistosas_rondas rr on rr.id=e.ronda_id where e.token=p_token;
  if not found then return jsonb_build_object('disponible',false); end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'nombre',j.nombre,'linea',l.numero,'hoyos',a.hoyos,'golpes',a.golpes,
    'diferencia',a.golpes-a.par,'npt',coalesce(j.npt,false)
  ) order by coalesce(j.npt,false),a.hoyos desc,a.golpes-a.par,a.golpes,l.numero,j.orden),'[]'::jsonb)
  into v_jugadores
  from public.amistosas_lineas l join public.amistosas_jugadores j on j.linea_id=l.id
  cross join lateral (
    select count(*) filter(where g>0) hoyos, coalesce(sum(g) filter(where g>0),0) golpes,
      coalesce(sum(coalesce(r.pares[n::integer],4)) filter(where g>0),0) par
    from unnest(j.golpes) with ordinality x(g,n)
  ) a where l.ronda_id=r.id;
  if p_incluir_imagen and to_regclass('public.amistosas_ronda_imagenes') is not null then
    execute 'select imagen_jpeg from public.amistosas_ronda_imagenes where ronda_id=$1' into v_imagen using r.id;
  end if;
  return jsonb_build_object('disponible',true,'nombre',r.nombre,'cancha',r.cancha,'estado',r.estado,
    'lineas',(select count(*) from public.amistosas_lineas where ronda_id=r.id),'jugadores',v_jugadores,
    'imagen',v_imagen);
end $$;
revoke all on function public.amistosa_tablero_espectador(uuid,boolean) from public, anon, authenticated;
grant execute on function public.amistosa_tablero_espectador(uuid,boolean) to anon, authenticated;
commit;
