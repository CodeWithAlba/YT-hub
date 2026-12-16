-- 0016: días de grabación. El paso "Grabar" solo cae en fin de semana (180 min);
-- planificar y editar siguen en los huecos de siempre. (Aplicada con un DO que parchea plan_today;
-- ver la conversación del 16 dic. Lógica equivalente en src/lib/plan.ts: REC_CAP y stepPhase.)
create or replace function rec_cap(d date) returns int language sql immutable set search_path = '' as $$
  select case when extract(isodow from d) in (6, 7) then 180 else 0 end
$$;
