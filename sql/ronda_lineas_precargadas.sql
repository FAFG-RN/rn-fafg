-- Allow a tournament organizer to prepare cards before scorers join.
-- Only the trusted roster importer creates unassigned rows. Existing RLS
-- and score-writing RPCs continue to require an authenticated owner.
ALTER TABLE public.amistosas_lineas ALTER COLUMN responsable DROP NOT NULL;

CREATE OR REPLACE FUNCTION public.amistosa_unirse(p_codigo text, p_numero integer)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_ronda uuid;
  v_linea uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Iniciá sesión'; END IF;
  IF p_numero IS NULL OR p_numero NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Línea inválida';
  END IF;
  SELECT id INTO v_ronda FROM public.amistosas_rondas
    WHERE codigo=upper(trim(p_codigo)) AND estado='abierta'
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ronda no encontrada'; END IF;

  SELECT id INTO v_linea FROM public.amistosas_lineas
    WHERE ronda_id=v_ronda AND responsable=v_uid;
  IF FOUND THEN RETURN v_linea; END IF;

  INSERT INTO public.amistosas_lineas AS l (ronda_id,numero,responsable)
    VALUES (v_ronda,p_numero,v_uid)
    ON CONFLICT (ronda_id,numero) DO UPDATE
      SET responsable=excluded.responsable
      WHERE l.responsable IS NULL
    RETURNING id INTO v_linea;
  IF NOT FOUND THEN RAISE EXCEPTION 'Esta línea ya tiene anotador'; END IF;
  RETURN v_linea;
END
$function$;
