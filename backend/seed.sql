INSERT INTO rooms (id, name, capacity, equipment, floor) VALUES
    (1, 'Коворкинг А', 8, ARRAY['Wi-Fi', 'экран'], 2),
    (2, 'Коворкинг Б', 12, ARRAY['Wi-Fi', 'проектор'], 2),
    (3, 'Переговорная', 4, ARRAY['экран'], 2),
    (4, 'Читальный зал', 20, ARRAY['Wi-Fi'], 1),
    (5, 'Проектная аудитория', 10, ARRAY['доска'], 3)
ON CONFLICT (id) DO NOTHING;

INSERT INTO "user" (id, name) VALUES (1, 'Демопользователь')
ON CONFLICT (id) DO NOTHING;

INSERT INTO bookings (id, user_id, room_id, date_reservation, start_time, end_time) VALUES
    (1, 1, 1, '2026-12-08', '12:00', '13:00'),
    (2, 1, 3, '2026-12-08', '14:00', '15:00')
ON CONFLICT (id) DO NOTHING;
