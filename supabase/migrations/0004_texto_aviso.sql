-- 0004: texto del aviso de "fecha en peligro" más claro
do $$
declare d text;
begin
  d := pg_get_functiondef('public.push_due(text,text,uuid,text)'::regprocedure);
  d := replace(d, 'Así no llega a su viernes. Abre YT Hub y elige: apretar un poco o plan B.', 'Con tu ritmo no da tiempo a dejarlo programado 2 días antes. Abre YT Hub y elige: apretar un poco o plan B.');
  execute d;
end $$;
