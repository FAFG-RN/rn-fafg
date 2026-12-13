create table public.tarjetas_historicas_privadas (
 jugador_id uuid not null references public.jugadores(id) on delete cascade,
 temporada smallint not null check (temporada between 2000 and 2100),
 competencia text not null check (length(competencia) between 1 and 96),
 zona text not null default '' check (length(zona) <= 48),
 numero_ronda smallint not null check (numero_ronda between 1 and 100),
 estado text not null check (estado in ('completa','solo_total','npt','dsc','dq')),
 score_bruto smallint check (score_bruto>0),
 hoyos smallint[],
 primary key(jugador_id,temporada,competencia,zona,numero_ronda),
 check (
   (estado='completa' and score_bruto is not null and hoyos is not null and
    array_ndims(hoyos)=1 and cardinality(hoyos)=18 and array_position(hoyos,null) is null and 0<all(hoyos))
   or (estado='solo_total' and score_bruto is not null and hoyos is null)
   or (estado in ('npt','dsc','dq') and hoyos is null)
 )
);
alter table public.tarjetas_historicas_privadas enable row level security;
revoke all on table public.tarjetas_historicas_privadas from public,anon,authenticated;
grant select on table public.tarjetas_historicas_privadas to authenticated;
create policy tarjetas_de_ficha_propia on public.tarjetas_historicas_privadas for select to authenticated
using (exists (select 1 from public.perfiles p where p.usuario_id=(select auth.uid()) and p.jugador_id=tarjetas_historicas_privadas.jugador_id));
