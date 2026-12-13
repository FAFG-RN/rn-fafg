-- El nombre visible de la ficha no cambia. El campo alternativo contiene
-- solamente el nombre deportivo ya publicado, nunca un DNI.
-- Solo asignar desde administración tras cotejar acreditaciones y descartar homónimos.
-- Se conserva RLS de jugadores: lectura autenticada; sin política de edición por jugador.
begin;
alter table public.jugadores add column if not exists nombre_en_planillas text;
comment on column public.jugadores.nombre_en_planillas is
  'Nombre deportivo publicado y cotejado por FAFG; no editable desde el perfil.';
notify pgrst, 'reload schema';
commit;
