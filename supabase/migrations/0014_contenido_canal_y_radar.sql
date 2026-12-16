-- 0014: Mi canal reescrito con formatos (sin viñetas) y la hoja de ruta pasa al Radar
do $$
declare u uuid := (select id from auth.users order by created_at limit 1);
begin
  update canal_sections set sort = 0, emoji = '🎯', title = 'De qué va', layout = 'texto', body =
'Soy Alba, tengo 24 años y en el canal enseño cómo intento tenerlo todo en orden sin dejar de pasármelo bien.
Es lifestyle con aspiración, pero de verdad: alguien organizada, que lo tiene bajo control y está a gusto consigo misma. La idea es que quien me vea piense «yo también puedo tener esta vida».
No soy «la chica tranquila», no hablo de política y Málaga no es el centro de todo. Lo geek (ser ingeniera, Nook) sale de pasada, como un guiño.'
  where user_id = u and title = 'Nicho';

  update canal_sections set sort = 1, emoji = '🧭', title = 'Metas y ritmo', layout = 'fichas', body =
'Ahora: llegar a 1.000 suscriptores
Después: unos 5.000 entre finales de 2027 y principios de 2028
Ritmo: un vídeo cada 1-2 semanas, los miércoles, y un Short a la semana
Plan B: si no llego, un vídeo al mes y listo
Lo que importa: ganar confianza, construir mi marca, aprender a editar y ser constante
La regla: es un hobby, así que todo es flexible'
  where user_id = u and title = 'Mi canal';

  update canal_sections set sort = 2, layout = 'fichas', body =
'Organización y hogar: mis sistemas, resets, la casa (Nook sale de pasada)
Hobbies y lectura: leer, manualidades, pintar
Viajes y aventuras: diarios de viaje contados por días'
  where user_id = u and title = 'Pilares';

  update canal_sections set sort = 3, layout = 'sino', body =
'+ Productividad, pero con diversión
+ Viajes y aventuras
+ Un toque de whimsy (menos que Aloma Bye o Irene Nortes)
+ Planos bonitos y música que acompaña
- Mojigata o «mis días de calma»
- Frases Mr. Wonderful: «crear con mis manos», «cuidar tus días»
- Caótico, sin hilo (como Sara Martínez)
- Vender todo el rato (como Fernanda Ramírez)
- Llenarlo de ropa y compras (como Almu Carrión)
- Contenido básico, sin nada mío (como Andrea Alonso)'
  where user_id = u and title = 'Tono';

  update canal_sections set sort = 4, emoji = coalesce(emoji, '🎬'), layout = 'pasos', body =
'Gancho: lo mejor del vídeo en los primeros segundos
Intro: qué vamos a hacer hoy
Bloque 1 (40 %): transición con música, acción y una reflexión corta
Bloque 2 (30 %): igual, otro momento del día o del plan
Momento corazón (opcional): hacia el 70 %, algo personal
Bloque 3 (30 %): el último tramo
Cierre: cómo me he quedado y despedida
* Entre 10 y 15 minutos. La voz en off ordena lo grabado; con muchos planos bonitos salgo menos a cámara.'
  where user_id = u and title = 'Esqueleto de vídeo';

  update canal_sections set sort = 5, layout = 'checklist', body =
'¿El título lleva alguna palabra que la gente busca?
¿Cuenta una emoción o una historia, sin sonar a guía?
Si es una serie, ¿mantiene el mismo título y estilo?
Miniatura: foto bonita con 2-3 palabras grandes, o una foto sin texto muy cuidada
Shorts: sin la marca de agua de TikTok
* Referencias: Irene Nortes y Aloma Bye (títulos con emoción), Chiara Lucía (sencillo, tipo «November in Paris») y Rain McNeil (serie con título fijo).'
  where user_id = u and title = 'Títulos y miniaturas';

  update canal_sections set sort = 6, layout = 'etiquetas', body =
'Reset de estación o de mes
Una tarde creando
Diario de viaje por días
A cámara con guion (1-2 al año)
Wishlist de temporada
Compras con presupuesto (200-300 €)
Short: hauls
Short: recetas
Short: trocitos de los vídeos largos
* Más adelante, quizá juegos en un canal secundario.'
  where user_id = u and title = 'Formatos';

  update canal_sections set sort = 7, emoji = coalesce(emoji, '📌'), layout = 'checklist', body =
'Cambiar la descripción del canal (aún dice 20 años y estudiante, y sale el ukelele)
Quitar la marca de agua de TikTok en los próximos Shorts'
  where user_id = u and title = 'Pendiente del canal';

  delete from canal_sections where user_id = u and title in ('Me gustan menos', 'Hoja de ruta (dic 2026)');

  -- La hoja de ruta de diciembre, ahora en el Radar
  if not exists (select 1 from radar_items where user_id = u) then
    insert into radar_items (user_id, week, kind, title, url, why, angle, metric, source) values
    (u, '2026-12-14', 'tema', 'Vuelta a la rutina y resets', 'https://youtu.be/7jsVswRkMeM',
     'En canales pequeños de España es lo que mejor está funcionando en estas fechas.', 'Graba tu vuelta a la rutina la semana del 4 de enero: gimnasio, organización y cómo arrancas el año.', 'ainhoa mrtnz: 4,2 veces su media', 'vidiq'),
    (u, '2026-12-14', 'tema', 'Productividad y buenos hábitos', null,
     'Las búsquedas de «productividad» y «buenos hábitos» van subiendo, sobre todo en España.', 'Tu vídeo de año nuevo cae justo en el momento: usa esas palabras en el título.', 'Búsquedas en subida', 'vidiq'),
    (u, '2026-12-14', 'formato', '«Mi primer día en…» en viajes', 'https://youtu.be/-E_vd-ggsF0',
     'Los títulos de primer día en un sitio rinden muchísimo más que los de «vlog de viaje».', 'Úsalo para la serie de Londres: «mi primer día en Londres» y seguir por días.', 'KANNRROK: 74 veces su media', 'vidiq'),
    (u, '2026-12-14', 'formato', 'Un día conmigo, con hora concreta', 'https://youtu.be/bUz-PZ9Gi4A',
     'Ponerle una hora al título («levantándome a las 6») lo hace mucho más clicable.', 'Un día tuyo de oficina o de teletrabajo, con la hora a la que empiezas.', 'Aida Pedrajas: 11 veces su media', 'vidiq'),
    (u, '2026-12-14', 'formato', 'Libros de temporada', 'https://youtu.be/da4m9DYMztc',
     'Las recomendaciones de libros por estación funcionan muy bien en canales de lectura y lifestyle.', 'Libros para leer en primavera, con tu estética y algún plano leyendo.', 'Lucía Periáñez: 21 veces su media', 'vidiq'),
    (u, '2026-12-14', 'creadora', 'Clara Alcaraz', 'https://www.youtube.com/channel/UCeLoVnFZWVHUJ89fLe3Kg2A',
     'Tiene un canal de tu tamaño y crece muy rápido con reading vlogs y lifestyle cozy.', 'Mira qué títulos y miniaturas usa en los vídeos que más le crecen.', '+68 % de suscriptores en 30 días', 'vidiq');
  end if;
end $$;
