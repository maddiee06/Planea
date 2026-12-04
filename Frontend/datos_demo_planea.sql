-- =====================================================================
-- PLANEA - Datos de demostración para la exposición
-- ---------------------------------------------------------------------
-- Cómo ejecutarlo (pgAdmin):
--   1. Abre la base de datos "planea" > Query Tool.
--   2. Pega todo este archivo y ejecútalo (F5).
--   3. Reinicia Spring Boot en IntelliJ: al arrancar, DataInitializer
--      cifra con BCrypt la contraseña de los usuarios demo.
--
-- Qué agrega:
--   - 4 usuarios demo (contraseña: demo123) que crean planes.
--   - 19 planes con fechas desde el 6 de diciembre de 2026
--     (16 públicos y 3 privados: Pareja, Familia y Amigos).
--   - Inscripciones (incluye un plan COMPLETO) y algunos favoritos.
--
-- Se puede ejecutar más de una vez: no duplica nada
-- (busca usuarios por correo y planes por nombre).
-- No modifica ni borra los datos que ya existen.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Categorías (por si faltara alguna)
-- ---------------------------------------------------------------------
INSERT INTO categorias (nombre, icono)
SELECT v.nombre, v.icono
FROM (VALUES
    ('Juegos', '🎮'),
    ('Entretenimiento', '🎬'),
    ('Gastronomía', '🍳'),
    ('Naturaleza', '🌲'),
    ('Deportes', '🏅'),
    ('Música', '🎵')
) AS v(nombre, icono)
WHERE NOT EXISTS (SELECT 1 FROM categorias c WHERE c.nombre = v.nombre);

-- ---------------------------------------------------------------------
-- 2. Usuarios demo (rol USUARIO). La contraseña "demo123" se cifra sola
--    con BCrypt la próxima vez que arranque Spring Boot.
-- ---------------------------------------------------------------------
INSERT INTO usuarios (nombre, apellido, correo, password, fecha_nacimiento, descripcion, rol)
SELECT v.nombre, v.apellido, v.correo, 'demo123', v.nacimiento, v.descripcion, 'USUARIO'
FROM (VALUES
    ('Lucía',   'Torres Vega',     'lucia.torres@gmail.com',   '2001-03-14', 'Me encanta el cine, las bicis y organizar salidas con amigos.'),
    ('Diego',   'Ramírez Soto',    'diego.ramirez@gmail.com',  '1999-08-22', 'Futbolero, caminante y fan de la comida peruana.'),
    ('Valeria', 'Quispe Huamán',   'valeria.quispe@gmail.com', '2002-11-05', 'Música en vivo, playa y buenos planes de fin de semana.'),
    ('Jorge',   'Mendoza Ríos',    'jorge.mendoza@gmail.com',  '2000-06-30', 'Gamer de corazón y siempre listo para un partido de vóley.')
) AS v(nombre, apellido, correo, nacimiento, descripcion)
WHERE NOT EXISTS (SELECT 1 FROM usuarios u WHERE lower(u.correo) = v.correo);

-- ---------------------------------------------------------------------
-- 3. Planes (todas las fechas son posteriores al 5 de diciembre de 2026)
--    Columnas: nombre, categoría, creador (correo), descripción, lugar,
--              presupuesto (S/), fecha, hora, cupos, tipo, grupo privado
-- ---------------------------------------------------------------------
INSERT INTO planes (nombre, categoria_id, creador_id, descripcion, lugar, presupuesto, fecha, hora, cupos, tipo, grupo_privado)
SELECT v.nombre,
       (SELECT c.id FROM categorias c WHERE c.nombre = v.categoria),
       (SELECT u.id FROM usuarios u WHERE lower(u.correo) = v.creador),
       v.descripcion, v.lugar, v.presupuesto, v.fecha, v.hora, v.cupos, v.tipo, v.grupo
FROM (VALUES
    -- ===== PÚBLICOS =====
    ('Torneo de Catan y Juegos de Mesa', 'Juegos', 'bradley@gmail.com',
     'Tarde de estrategia, risas y pizza. Habrá Catan, Carcassonne y Dixit; no necesitas experiencia, explicamos las reglas.',
     'Café Lúdico El Tablero, Miraflores', 15.0, '2026-12-06', '17:00', 12, 'publico', ''),

    ('Noche de Cine al Aire Libre', 'Entretenimiento', 'lucia.torres@gmail.com',
     'Proyección de un clásico bajo las estrellas. Trae tu manta, tus snacks favoritos y ganas de pasarla bien.',
     'Parque de la Reserva, Cercado de Lima', 0.0, '2026-12-08', '19:30', 40, 'publico', ''),

    ('Cata de Café de Especialidad', 'Gastronomía', 'cris@gmail.com',
     'Degustación guiada de cuatro cafés peruanos de altura, maridados con postres artesanales.',
     'Origen Tostadores, Barranco', 38.0, '2026-12-10', '16:00', 10, 'publico', ''),

    ('Pichanga de Fútbol 7', 'Deportes', 'diego.ramirez@gmail.com',
     'Partido amistoso de fútbol 7. Armamos equipos en la cancha; trae camiseta clara y oscura.',
     'Complejo Deportivo La Bombonera, Surco', 12.0, '2026-12-12', '20:00', 14, 'publico', ''),

    ('Caminata a las Lomas de Lachay', 'Naturaleza', 'diego.ramirez@gmail.com',
     'Ruta de trekking de dificultad baja entre neblina y vegetación de lomas. Incluye transporte desde Lima.',
     'Reserva Nacional Lomas de Lachay, Huaral', 25.0, '2026-12-13', '06:30', 20, 'publico', ''),

    ('Concierto Acústico en el Parque', 'Música', 'valeria.quispe@gmail.com',
     'Músicos locales tocan covers acústicos de rock y pop latino. Ambiente tranquilo, ideal para ir con amigos.',
     'Parque Kennedy, Miraflores', 0.0, '2026-12-14', '18:00', 60, 'publico', ''),

    ('Taller de Cerámica Artesanal', 'Entretenimiento', 'ana@gmail.com',
     'Aprende a modelar tu propia taza de arcilla con una ceramista. Grupo pequeño; los materiales están incluidos.',
     'Taller Barro Vivo, Barranco', 40.0, '2026-12-17', '16:00', 4, 'publico', ''),

    ('Taller de Cocina Navideña', 'Gastronomía', 'ana@gmail.com',
     'Preparamos juntos panetón casero, chocolate caliente y un pavo al horno. Nos llevamos lo que cocinemos.',
     'Cocina Abierta, San Isidro', 45.0, '2026-12-19', '15:00', 12, 'publico', ''),

    ('Maratón de Videojuegos Retro', 'Juegos', 'maddi@gmail.com',
     'Tarde de clásicos: Mario Kart, Street Fighter y Smash Bros. Mini torneo con premios simbólicos.',
     'Arcade Point, Jesús María', 20.0, '2026-12-20', '14:00', 16, 'publico', ''),

    ('Paseo en Bicicleta por la Costa Verde', 'Deportes', 'lucia.torres@gmail.com',
     'Recorrido en bici por el malecón hasta Barranco, con parada para desayunar. Ritmo suave para todos.',
     'Malecón de Miraflores (Parque del Amor)', 0.0, '2026-12-27', '07:00', 25, 'publico', ''),

    ('Recibimiento de Año Nuevo en la Playa', 'Entretenimiento', 'cris@gmail.com',
     'Despedimos el año frente al mar con música, fogata y cuenta regresiva. Cada uno trae algo para compartir.',
     'Playa Asia, Cañete', 35.0, '2026-12-31', '21:00', 40, 'publico', ''),

    ('Noche de Stand-Up Comedy', 'Entretenimiento', 'bradley@gmail.com',
     'Show de comedia con cinco comediantes emergentes. Entrada general; nos sentamos juntos en el grupo.',
     'Teatro Ricardo Blume, Jesús María', 30.0, '2027-01-08', '20:30', 30, 'publico', ''),

    ('Día de Playa en Punta Hermosa', 'Naturaleza', 'valeria.quispe@gmail.com',
     'Salida a la playa con clase de surf opcional para principiantes. Salimos juntos en bus desde Lima.',
     'Playa Señoritas, Punta Hermosa', 20.0, '2027-01-16', '09:00', 18, 'publico', ''),

    ('Feria de Comida Peruana', 'Gastronomía', 'diego.ramirez@gmail.com',
     'Recorremos los puestos de la feria probando anticuchos, ceviche y picarones. Cada uno paga lo que consume.',
     'Parque de la Exposición, Cercado de Lima', 25.0, '2027-01-23', '12:00', 50, 'publico', ''),

    ('Clase de Salsa para Principiantes', 'Música', 'cris@gmail.com',
     'Clase grupal de salsa desde cero con profesor. No necesitas pareja; rotamos durante la clase.',
     'Academia Son de Lima, Lince', 18.0, '2027-01-30', '19:00', 20, 'publico', ''),

    ('Torneo de Vóley Playa', 'Deportes', 'jorge.mendoza@gmail.com',
     'Torneo relámpago de vóley playa en parejas mixtas. Habrá agua, frutas y muchas ganas de competir.',
     'Playa Agua Dulce, Chorrillos', 10.0, '2027-02-06', '10:00', 16, 'publico', ''),

    -- ===== PRIVADOS (solo accesibles con el enlace) =====
    ('Aniversario: cena romántica', 'Gastronomía', 'bradley@gmail.com',
     'Cena por nuestro aniversario en un restaurante con vista al mar. Reserva confirmada para dos.',
     'Restaurante Mérito, Barranco', 150.0, '2026-12-18', '20:00', 2, 'privado', 'Pareja'),

    ('Escape Room con amigos', 'Juegos', 'lucia.torres@gmail.com',
     'Reto de escape room temático de misterio. Tenemos 60 minutos para salir; luego vamos por unas hamburguesas.',
     'Escape Lima, Miraflores', 50.0, '2026-12-21', '18:00', 6, 'privado', 'Amigos'),

    ('Cena de Navidad en familia', 'Gastronomía', 'maddi@gmail.com',
     'Nochebuena con toda la familia: cada uno trae un plato, intercambio de regalos y chocolatada.',
     'Casa de la familia Panta, Lima', 60.0, '2026-12-24', '21:00', 10, 'privado', 'Familia')
) AS v(nombre, categoria, creador, descripcion, lugar, presupuesto, fecha, hora, cupos, tipo, grupo)
WHERE NOT EXISTS (SELECT 1 FROM planes p WHERE p.nombre = v.nombre);

-- ---------------------------------------------------------------------
-- 4. Inscripciones (nadie se inscribe a su propio plan ni supera los cupos)
--    "Taller de Cerámica Artesanal" queda COMPLETO (4 de 4).
-- ---------------------------------------------------------------------
INSERT INTO inscripciones (usuario_id, plan_id, estado, fecha_inscripcion)
SELECT u.id, p.id, 'CONFIRMADO', now()
FROM (VALUES
    ('maddi@gmail.com',          'Torneo de Catan y Juegos de Mesa'),
    ('lucia.torres@gmail.com',   'Torneo de Catan y Juegos de Mesa'),
    ('jorge.mendoza@gmail.com',  'Torneo de Catan y Juegos de Mesa'),
    ('cris@gmail.com',           'Torneo de Catan y Juegos de Mesa'),

    ('bradley@gmail.com',        'Noche de Cine al Aire Libre'),
    ('ana@gmail.com',            'Noche de Cine al Aire Libre'),
    ('valeria.quispe@gmail.com', 'Noche de Cine al Aire Libre'),
    ('diego.ramirez@gmail.com',  'Noche de Cine al Aire Libre'),
    ('maddi@gmail.com',          'Noche de Cine al Aire Libre'),

    ('ana@gmail.com',            'Cata de Café de Especialidad'),
    ('lucia.torres@gmail.com',   'Cata de Café de Especialidad'),
    ('valeria.quispe@gmail.com', 'Cata de Café de Especialidad'),

    ('jorge.mendoza@gmail.com',  'Pichanga de Fútbol 7'),
    ('bradley@gmail.com',        'Pichanga de Fútbol 7'),

    ('lucia.torres@gmail.com',   'Caminata a las Lomas de Lachay'),
    ('maddi@gmail.com',          'Caminata a las Lomas de Lachay'),
    ('valeria.quispe@gmail.com', 'Caminata a las Lomas de Lachay'),

    ('cris@gmail.com',           'Concierto Acústico en el Parque'),
    ('diego.ramirez@gmail.com',  'Concierto Acústico en el Parque'),
    ('jorge.mendoza@gmail.com',  'Concierto Acústico en el Parque'),

    ('maddi@gmail.com',          'Taller de Cerámica Artesanal'),
    ('cris@gmail.com',           'Taller de Cerámica Artesanal'),
    ('lucia.torres@gmail.com',   'Taller de Cerámica Artesanal'),
    ('valeria.quispe@gmail.com', 'Taller de Cerámica Artesanal'),

    ('bradley@gmail.com',        'Taller de Cocina Navideña'),
    ('diego.ramirez@gmail.com',  'Taller de Cocina Navideña'),

    ('jorge.mendoza@gmail.com',  'Maratón de Videojuegos Retro'),
    ('bradley@gmail.com',        'Maratón de Videojuegos Retro'),
    ('diego.ramirez@gmail.com',  'Maratón de Videojuegos Retro'),

    ('valeria.quispe@gmail.com', 'Paseo en Bicicleta por la Costa Verde'),
    ('ana@gmail.com',            'Paseo en Bicicleta por la Costa Verde'),

    ('maddi@gmail.com',          'Recibimiento de Año Nuevo en la Playa'),
    ('bradley@gmail.com',        'Recibimiento de Año Nuevo en la Playa'),
    ('lucia.torres@gmail.com',   'Recibimiento de Año Nuevo en la Playa'),
    ('diego.ramirez@gmail.com',  'Recibimiento de Año Nuevo en la Playa'),
    ('jorge.mendoza@gmail.com',  'Recibimiento de Año Nuevo en la Playa'),
    ('ana@gmail.com',            'Recibimiento de Año Nuevo en la Playa'),

    ('cris@gmail.com',           'Noche de Stand-Up Comedy'),
    ('maddi@gmail.com',          'Noche de Stand-Up Comedy'),

    ('lucia.torres@gmail.com',   'Día de Playa en Punta Hermosa'),
    ('jorge.mendoza@gmail.com',  'Día de Playa en Punta Hermosa'),

    ('ana@gmail.com',            'Feria de Comida Peruana'),
    ('valeria.quispe@gmail.com', 'Feria de Comida Peruana'),

    ('valeria.quispe@gmail.com', 'Clase de Salsa para Principiantes'),
    ('diego.ramirez@gmail.com',  'Clase de Salsa para Principiantes'),

    ('valeria.quispe@gmail.com', 'Torneo de Vóley Playa'),
    ('diego.ramirez@gmail.com',  'Torneo de Vóley Playa'),

    ('maddi@gmail.com',          'Aniversario: cena romántica'),
    ('maddi@gmail.com',          'Escape Room con amigos'),
    ('jorge.mendoza@gmail.com',  'Escape Room con amigos'),
    ('bradley@gmail.com',        'Cena de Navidad en familia')
) AS v(correo, plan)
JOIN usuarios u ON lower(u.correo) = v.correo
JOIN planes p   ON p.nombre = v.plan
WHERE p.creador_id <> u.id
  AND NOT EXISTS (SELECT 1 FROM inscripciones i WHERE i.usuario_id = u.id AND i.plan_id = p.id);

-- ---------------------------------------------------------------------
-- 5. Favoritos
-- ---------------------------------------------------------------------
INSERT INTO favoritos (usuario_id, plan_id, fecha_agregado)
SELECT u.id, p.id, now()
FROM (VALUES
    ('maddi@gmail.com',          'Concierto Acústico en el Parque'),
    ('maddi@gmail.com',          'Día de Playa en Punta Hermosa'),
    ('maddi@gmail.com',          'Cata de Café de Especialidad'),
    ('bradley@gmail.com',        'Caminata a las Lomas de Lachay'),
    ('bradley@gmail.com',        'Feria de Comida Peruana'),
    ('cris@gmail.com',           'Torneo de Vóley Playa'),
    ('ana@gmail.com',            'Maratón de Videojuegos Retro'),
    ('lucia.torres@gmail.com',   'Clase de Salsa para Principiantes'),
    ('diego.ramirez@gmail.com',  'Torneo de Catan y Juegos de Mesa'),
    ('valeria.quispe@gmail.com', 'Noche de Stand-Up Comedy'),
    ('jorge.mendoza@gmail.com',  'Taller de Cocina Navideña')
) AS v(correo, plan)
JOIN usuarios u ON lower(u.correo) = v.correo
JOIN planes p   ON p.nombre = v.plan
WHERE NOT EXISTS (SELECT 1 FROM favoritos f WHERE f.usuario_id = u.id AND f.plan_id = p.id);

COMMIT;

-- ---------------------------------------------------------------------
-- Verificación: planes demo con su organizador y cupos ocupados
-- ---------------------------------------------------------------------
SELECT p.fecha, p.hora, p.nombre, c.nombre AS categoria, p.tipo,
       u.nombre || ' ' || u.apellido AS organiza,
       (SELECT count(*) FROM inscripciones i WHERE i.plan_id = p.id) || ' / ' || p.cupos AS cupos
FROM planes p
JOIN categorias c ON c.id = p.categoria_id
JOIN usuarios u   ON u.id = p.creador_id
WHERE p.fecha > '2026-12-05'
ORDER BY p.fecha, p.hora;
