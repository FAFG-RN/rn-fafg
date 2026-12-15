begin;
create table public.amistosas_canchas_registro (
 id uuid primary key default gen_random_uuid(),
 propietario uuid not null references auth.users(id) on delete cascade,
 nombre text not null check (char_length(nombre) between 1 and 80),
 nombre_clave text generated always as (lower(btrim(nombre))) stored,
 pares integer[] not null check (cardinality(pares)=18 and array_position(pares,null) is null and 1 <= all(pares) and 7 >= all(pares)),
 imagen_jpeg text check (char_length(imagen_jpeg)<=245760),
 actualizada timestamptz not null default now(),
 unique(propietario,nombre_clave)
);
create table public.amistosas_ronda_imagenes (
 ronda_id uuid primary key references public.amistosas_rondas(id) on delete cascade,
 imagen_jpeg text not null check (char_length(imagen_jpeg)<=245760)
);
alter table public.amistosas_canchas_registro enable row level security;
alter table public.amistosas_ronda_imagenes enable row level security;
revoke all on public.amistosas_canchas_registro, public.amistosas_ronda_imagenes from public, anon, authenticated;

create function public.amistosa_mis_canchas()
 returns table(id uuid,nombre text,pares integer[],tiene_imagen boolean)
 language sql stable security definer set search_path = '' as $$
  select c.id,c.nombre,c.pares,c.imagen_jpeg is not null
  from public.amistosas_canchas_registro c where c.propietario=(select auth.uid())
  order by c.nombre, c.id
$$;

create function public.amistosa_imagen_cancha(p_codigo text)
 returns text language sql stable security definer set search_path = '' as $$
  select i.imagen_jpeg from public.amistosas_ronda_imagenes i
  join public.amistosas_rondas r on r.id=i.ronda_id
  where r.codigo=upper(trim(p_codigo)) and (select auth.uid()) is not null
  and (r.creador=(select auth.uid()) or exists(select 1 from public.amistosas_lineas l
    where l.ronda_id=r.id and l.responsable=(select auth.uid())))
$$;

create function public.amistosa_guardar_cancha_registro(
 p_codigo text,p_nombre text,p_pares integer[],p_imagen_jpeg text default null,
 p_usar_cancha uuid default null,p_quitar_imagen boolean default false
) returns void language plpgsql security definer set search_path = '' as $$
declare
 v_uid uuid := auth.uid();
 v_r public.amistosas_rondas%rowtype;
 v_c public.amistosas_canchas_registro%rowtype;
 v_imagen text;
 v_bytes bytea;
begin
 if v_uid is null then raise exception 'Iniciá sesión'; end if;
 select * into v_r from public.amistosas_rondas where codigo=upper(trim(p_codigo))
   and creador=v_uid and estado='abierta' for update;
 if not found then raise exception 'Solo el organizador puede editar una ronda abierta'; end if;
 if p_usar_cancha is not null then
   select * into v_c from public.amistosas_canchas_registro where id=p_usar_cancha and propietario=v_uid;
   if not found then raise exception 'No se encontró la cancha en tu registro'; end if;
   p_nombre := v_c.nombre; p_pares := v_c.pares; v_imagen := v_c.imagen_jpeg;
 else
   p_nombre := btrim(coalesce(p_nombre,''));
   if char_length(p_nombre) not between 1 and 80 then raise exception 'Ingresá el nombre de la cancha'; end if;
   if p_pares is null or cardinality(p_pares)<>18 or array_ndims(p_pares)<>1 or exists
      (select 1 from unnest(p_pares) s(p) where p is null or p<1 or p>7)
      then raise exception 'Ingresá 18 pares válidos (1 a 7)'; end if;
   select * into v_c from public.amistosas_canchas_registro where propietario=v_uid and nombre_clave=lower(p_nombre);
   v_imagen := v_c.imagen_jpeg;
   if p_quitar_imagen then v_imagen := null;
   elsif p_imagen_jpeg is not null then
     if char_length(p_imagen_jpeg) not between 32 and 245760 or p_imagen_jpeg !~ '^[A-Za-z0-9+/]+={0,2}$'
       then raise exception 'La imagen debe ser un JPEG válido de tamaño permitido'; end if;
     v_bytes := decode(p_imagen_jpeg,'base64');
     if substring(v_bytes from 1 for 3) <> decode('ffd8ff','hex')
       or substring(v_bytes from length(v_bytes)-1 for 2) <> decode('ffd9','hex')
       then raise exception 'La imagen debe ser un JPEG válido'; end if;
     v_imagen := p_imagen_jpeg;
   end if;
 end if;
 if p_pares is distinct from v_r.pares and exists (
   select 1 from public.amistosas_lineas l join public.amistosas_jugadores j on j.linea_id=l.id
   where l.ronda_id=v_r.id and exists(select 1 from unnest(j.golpes) g where g>0)
 ) then raise exception 'Ya hay golpes cargados: podés agregar la imagen, pero no cambiar los pares'; end if;
 if p_usar_cancha is null then
   insert into public.amistosas_canchas_registro(propietario,nombre,pares,imagen_jpeg)
   values(v_uid,p_nombre,p_pares,v_imagen)
   on conflict(propietario,nombre_clave) do update set nombre=excluded.nombre,pares=excluded.pares,
   imagen_jpeg=excluded.imagen_jpeg,actualizada=now();
 end if;
 update public.amistosas_rondas set cancha=p_nombre,pares=p_pares where id=v_r.id;
 if v_imagen is null then delete from public.amistosas_ronda_imagenes where ronda_id=v_r.id;
 else insert into public.amistosas_ronda_imagenes values(v_r.id,v_imagen)
   on conflict(ronda_id) do update set imagen_jpeg=excluded.imagen_jpeg;
 end if;
end
$$;
revoke all on function public.amistosa_mis_canchas(), public.amistosa_imagen_cancha(text),
 public.amistosa_guardar_cancha_registro(text,text,integer[],text,uuid,boolean) from public, anon, authenticated;
grant execute on function public.amistosa_mis_canchas(), public.amistosa_imagen_cancha(text),
 public.amistosa_guardar_cancha_registro(text,text,integer[],text,uuid,boolean) to authenticated;
commit;
