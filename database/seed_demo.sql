BEGIN;

INSERT INTO roles (role_name) VALUES
    ('player'),
    ('host'),
    ('gor_manager'),
    ('admin')
ON CONFLICT (role_name) DO NOTHING;

INSERT INTO users (name, email, password_hash, phone_number, created_at) VALUES
    ('Fajar Nugroho',  'fajar@mail.com',  '$2b$10$f1contohhash', '081234567807', (NOW() - INTERVAL '25 days')::timestamp),
    ('Gita Maharani',  'gita@mail.com',   '$2b$10$g2contohhash', '081234567808', (NOW() - INTERVAL '22 days')::timestamp),
    ('Hendra Kusuma',  'hendra@mail.com', '$2b$10$h3contohhash', '081234567809', (NOW() - INTERVAL '20 days')::timestamp),
    ('Intan Permata',  'intan@mail.com',  '$2b$10$i4contohhash', '081234567810', (NOW() - INTERVAL '18 days')::timestamp),
    ('Kevin Saputra',  'kevin@mail.com',  '$2b$10$k5contohhash', '081234567811', (NOW() - INTERVAL '15 days')::timestamp),
    ('Maya Sari',      'maya@mail.com',   '$2b$10$m6contohhash', '081234567812', (NOW() - INTERVAL '14 days')::timestamp),
    ('Rizky Pratama',  'rizky@mail.com',  '$2b$10$r7contohhash', '081234567813', (NOW() - INTERVAL '12 days')::timestamp),
    ('Nadia Putri',    'nadia@mail.com',  '$2b$10$n8contohhash', '081234567814', (NOW() - INTERVAL '10 days')::timestamp)
ON CONFLICT (email) DO NOTHING;

INSERT INTO user_roles (user_id, role_id)
SELECT u.user_id, r.role_id
FROM (VALUES
    ('fajar@mail.com',  'player'),
    ('fajar@mail.com',  'host'),
    ('gita@mail.com',   'player'),
    ('hendra@mail.com', 'player'),
    ('intan@mail.com',  'player'),
    ('kevin@mail.com',  'player'),
    ('maya@mail.com',   'player'),
    ('rizky@mail.com',  'player'),
    ('nadia@mail.com',  'player')
) AS v(email, role_name)
JOIN users u ON u.email = v.email
JOIN roles r ON r.role_name = v.role_name
ON CONFLICT (user_id, role_id) DO NOTHING;

INSERT INTO courts (gor_id, court_number, floor_type, hourly_price)
SELECT g.gor_id, v.court_number, v.floor_type, v.hourly_price
FROM (VALUES
    ('A1', 'Carpet', 60000.00),
    ('A2', 'Carpet', 60000.00),
    ('A3', 'Carpet', 60000.00),
    ('A4', 'Carpet', 60000.00),
    ('A5', 'Carpet', 60000.00),
    ('A6', 'Carpet', 60000.00),
    ('B1', 'Carpet', 60000.00),
    ('B2', 'Carpet', 60000.00),
    ('B3', 'Carpet', 60000.00),
    ('B4', 'Carpet', 60000.00),
    ('B5', 'Carpet', 60000.00),
    ('B6', 'Carpet', 60000.00),
    ('C1', 'Vinyl',  45000.00),
    ('C2', 'Vinyl',  45000.00),
    ('C3', 'Vinyl',  45000.00),
    ('C4', 'Vinyl',  45000.00),
    ('C5', 'Vinyl',  45000.00),
    ('C6', 'Vinyl',  45000.00)
) AS v(court_number, floor_type, hourly_price)
CROSS JOIN (
    SELECT gor_id FROM gor WHERE gor_name = 'GOR Platinum' ORDER BY gor_id ASC LIMIT 1
) g
ON CONFLICT (gor_id, court_number) DO NOTHING;

-- ============================================================================
-- 3. Tambahan Event di GOR Platinum (10 events: 8 open mendatang + 2 completed)
--    + 8 sparring_details + 2 tournament_details
-- ============================================================================
INSERT INTO events (
    host_id, gor_id, title, event_type, description, rules,
    max_participants, court_fee, shuttlecock_fee, other_fee, status, created_at
)
SELECT
    u.user_id, g.gor_id, v.title, v.event_type, v.description, v.rules,
    v.max_participants, v.court_fee, v.shuttlecock_fee, v.other_fee, v.status, v.created_at
FROM (VALUES
    -- 8 Event Mendatang (status = 'open')
    ('budi@mail.com',  'Sparring Pemula Pagi Ceria',          'sparring',
     'Sparring santai pagi hari khusus pemula dengan rotasi pasangan adil di GOR Platinum.',
     'Sepatu non-marking wajib dipakai, kok disediakan host.',
     8,  120000.00, 40000.00, 0.00,     'open', (NOW() - INTERVAL '3 days')::timestamp),

    ('budi@mail.com',  'Mabar Menengah Malam Araya',          'sparring',
     'Sesi sparring ganda putra tempo cepat untuk pemain level menengah.',
     'Sistem reli 21 poin, minimal 3 game per peserta.',
     8,  120000.00, 60000.00, 20000.00, 'open', (NOW() - INTERVAL '3 days')::timestamp),

    ('fajar@mail.com', 'Advanced Rally Challenge Platinum',   'sparring',
     'Sparring kompetitif intensitas tinggi di lapangan karpet untuk pemain level lanjut.',
     'Minimal pengalaman turnamen komunitas, wajib hadir 15 menit sebelumnya.',
     6,  130000.00, 80000.00, 0.00,     'open', (NOW() - INTERVAL '2 days')::timestamp),

    ('fajar@mail.com', 'Singles Fun Drill Pagi',              'sparring',
     'Latihan dan sparring tunggal putra dengan format cepat 15 poin.',
     'Bawa raket cadangan, rotasi lawan setiap 2 set.',
     6,  90000.00,  60000.00, 0.00,     'open', (NOW() - INTERVAL '2 days')::timestamp),

    ('budi@mail.com',  'Ladies Night Sparring Platinum',      'sparring',
     'Sesi mabar ganda putri ramah pemula di GOR Platinum Malang.',
     'Ramah pemula, kok disediakan, fokus sportivitas dan fun rally.',
     8,  110000.00, 50000.00, 0.00,     'open', (NOW() - INTERVAL '2 days')::timestamp),

    ('fajar@mail.com', 'Weekend All-Level Mabar Platinum',    'sparring',
     'Mabar akhir pekan terbuka untuk semua level dengan pembagian pasangan seimbang.',
     'Sistem poin 21, dilarang merokok di area lapangan.',
     10, 130000.00, 70000.00, 0.00,     'open', (NOW() - INTERVAL '1 day')::timestamp),

    ('budi@mail.com',  'Malang Smash Open Cup',               'tournament',
     'Turnamen ganda putra terbuka se-Malang Raya di GOR Platinum berhadiah total 2,5 juta.',
     'Sistem gugur tunggal, pembayaran wajib lunas via QRIS/Transfer Bank.',
     16, 0.00,      0.00,     0.00,     'open', (NOW() - INTERVAL '4 days')::timestamp),

    ('fajar@mail.com', 'Platinum Mixed Doubles Invitational', 'tournament',
     'Turnamen ganda campuran kelas menengah dengan format setengah kompetisi.',
     'Wajib daftar ulang 30 menit sebelum pertandingan pertama.',
     12, 0.00,      0.00,     0.00,     'open', (NOW() - INTERVAL '4 days')::timestamp),

    -- 2 Event Selesai (status = 'completed') untuk History & Player Rankings
    ('budi@mail.com',  'Sparring Akhir Pekan Platinum',       'sparring',
     'Sesi sparring lintas level akhir pekan yang telah selesai dilaksanakan.',
     'Main sportif, rating terbuka bagi seluruh peserta setelah sesi berakhir.',
     8,  120000.00, 80000.00, 0.00,     'completed', (NOW() - INTERVAL '9 days')::timestamp),

    ('fajar@mail.com', 'Sparring Komunitas Araya Vol. 1',     'sparring',
     'Sparring komunitas Araya level menengah yang telah selesai dilaksanakan.',
     'Rotasi ganda setiap selesai satu set 21 poin.',
     8,  100000.00, 60000.00, 0.00,     'completed', (NOW() - INTERVAL '6 days')::timestamp)
) AS v(
    host_email, title, event_type, description, rules,
    max_participants, court_fee, shuttlecock_fee, other_fee, status, created_at
)
JOIN users u ON u.email = v.host_email
CROSS JOIN (
    SELECT gor_id FROM gor WHERE gor_name = 'GOR Platinum' ORDER BY gor_id ASC LIMIT 1
) g
WHERE NOT EXISTS (
    SELECT 1 FROM events e WHERE e.title = v.title
);

INSERT INTO sparring_details (event_id, match_format, target_skill_level, rally_point_system)
SELECT e.event_id, v.match_format, v.target_skill_level, v.rally_point_system
FROM (VALUES
    ('Sparring Pemula Pagi Ceria',        'Ganda Campuran', 'Beginner',     21),
    ('Mabar Menengah Malam Araya',        'Ganda Putra',    'Intermediate', 21),
    ('Advanced Rally Challenge Platinum', 'Ganda Putra',    'Advanced',     21),
    ('Singles Fun Drill Pagi',            'Tunggal Putra',  'Intermediate', 15),
    ('Ladies Night Sparring Platinum',    'Ganda Putri',    'Beginner',     21),
    ('Weekend All-Level Mabar Platinum',  'Ganda Campuran', 'All Level',    21),
    ('Sparring Akhir Pekan Platinum',     'Ganda Campuran', 'All Level',    21),
    ('Sparring Komunitas Araya Vol. 1',   'Ganda Putra',    'Intermediate', 21)
) AS v(title, match_format, target_skill_level, rally_point_system)
JOIN events e ON e.title = v.title
ON CONFLICT (event_id) DO NOTHING;

INSERT INTO tournament_details (event_id, category, bracket_type, registration_fee, prize_pool)
SELECT e.event_id, v.category, v.bracket_type, v.registration_fee, v.prize_pool
FROM (VALUES
    ('Malang Smash Open Cup',               'Ganda Putra Open',        'single_elimination', 250000.00, 2500000.00),
    ('Platinum Mixed Doubles Invitational', 'Ganda Campuran Menengah', 'round_robin',        200000.00, 1500000.00)
) AS v(title, category, bracket_type, registration_fee, prize_pool)
JOIN events e ON e.title = v.title
ON CONFLICT (event_id) DO NOTHING;


INSERT INTO court_schedules (court_id, event_id, date, start_time, end_time, status)
SELECT c.court_id, e.event_id, v.slot_date, v.start_time, v.end_time, 'booked'
FROM (VALUES
    ('C1', 'Sparring Pemula Pagi Ceria',          (CURRENT_DATE + 1)::date,  TIME '08:00', TIME '10:00'),
    ('A4', 'Mabar Menengah Malam Araya',          (CURRENT_DATE + 2)::date,  TIME '19:00', TIME '21:00'),
    ('A1', 'Advanced Rally Challenge Platinum',   (CURRENT_DATE + 3)::date,  TIME '19:00', TIME '21:00'),
    ('C2', 'Singles Fun Drill Pagi',              (CURRENT_DATE + 4)::date,  TIME '07:00', TIME '09:00'),
    ('B1', 'Ladies Night Sparring Platinum',      (CURRENT_DATE + 6)::date,  TIME '18:00', TIME '20:00'),
    ('B2', 'Weekend All-Level Mabar Platinum',    (CURRENT_DATE + 8)::date,  TIME '16:00', TIME '18:00'),
    ('A2', 'Malang Smash Open Cup',               (CURRENT_DATE + 10)::date, TIME '08:00', TIME '13:00'),
    ('B3', 'Platinum Mixed Doubles Invitational', (CURRENT_DATE + 12)::date, TIME '09:00', TIME '14:00'),
    ('A5', 'Sparring Akhir Pekan Platinum',       (CURRENT_DATE - 5)::date,  TIME '18:00', TIME '20:00'),
    ('B4', 'Sparring Komunitas Araya Vol. 1',     (CURRENT_DATE - 2)::date,  TIME '19:00', TIME '21:00')
) AS v(court_number, event_title, slot_date, start_time, end_time)
CROSS JOIN (
    SELECT gor_id FROM gor WHERE gor_name = 'GOR Platinum' ORDER BY gor_id ASC LIMIT 1
) g
JOIN courts c ON c.gor_id = g.gor_id AND c.court_number = v.court_number
JOIN events e ON e.title = v.event_title
WHERE NOT EXISTS (
    SELECT 1 FROM court_schedules cs WHERE cs.event_id = e.event_id
)
  AND NOT EXISTS (
    SELECT 1 FROM court_schedules cs
    WHERE cs.court_id = c.court_id
      AND cs.date = v.slot_date
      AND cs.start_time < v.end_time
      AND v.start_time < cs.end_time
)
ON CONFLICT (court_id, date, start_time) DO NOTHING;

INSERT INTO court_schedules (court_id, event_id, date, start_time, end_time, status)
SELECT c.court_id, NULL, v.slot_date, v.start_time, v.end_time, v.status
FROM (VALUES
    ('A6', (CURRENT_DATE + 1)::date,  TIME '16:00', TIME '18:00', 'available'),
    ('C4', (CURRENT_DATE + 1)::date,  TIME '19:00', TIME '21:00', 'available'),
    ('B5', (CURRENT_DATE + 2)::date,  TIME '08:00', TIME '10:00', 'available'),
    ('C5', (CURRENT_DATE + 3)::date,  TIME '15:00', TIME '17:00', 'available'),
    ('B6', (CURRENT_DATE + 4)::date,  TIME '19:00', TIME '21:00', 'available'),
    ('A3', (CURRENT_DATE + 5)::date,  TIME '19:00', TIME '21:00', 'available'),
    ('C6', (CURRENT_DATE + 5)::date,  TIME '08:00', TIME '10:00', 'maintenance'),
    ('A6', (CURRENT_DATE + 6)::date,  TIME '09:00', TIME '11:00', 'available'),
    ('C3', (CURRENT_DATE + 7)::date,  TIME '07:00', TIME '09:00', 'available'),
    ('B5', (CURRENT_DATE + 7)::date,  TIME '18:00', TIME '20:00', 'available'),
    ('C4', (CURRENT_DATE + 8)::date,  TIME '18:00', TIME '20:00', 'available'),
    ('A5', (CURRENT_DATE + 9)::date,  TIME '19:00', TIME '21:00', 'available'),
    ('C5', (CURRENT_DATE + 9)::date,  TIME '09:00', TIME '11:00', 'maintenance'),
    ('B6', (CURRENT_DATE + 10)::date, TIME '16:00', TIME '18:00', 'available'),
    ('B4', (CURRENT_DATE + 11)::date, TIME '17:00', TIME '19:00', 'available'),
    ('C6', (CURRENT_DATE + 11)::date, TIME '10:00', TIME '12:00', 'maintenance'),
    ('C3', (CURRENT_DATE + 12)::date, TIME '18:00', TIME '20:00', 'available'),
    ('A1', (CURRENT_DATE + 13)::date, TIME '08:00', TIME '10:00', 'available'),
    ('C1', (CURRENT_DATE + 13)::date, TIME '19:00', TIME '21:00', 'available'),
    ('B1', (CURRENT_DATE + 14)::date, TIME '16:00', TIME '18:00', 'available')
) AS v(court_number, slot_date, start_time, end_time, status)
CROSS JOIN (
    SELECT gor_id FROM gor WHERE gor_name = 'GOR Platinum' ORDER BY gor_id ASC LIMIT 1
) g
JOIN courts c ON c.gor_id = g.gor_id AND c.court_number = v.court_number
WHERE NOT EXISTS (
    SELECT 1 FROM court_schedules cs
    WHERE cs.court_id = c.court_id
      AND cs.date = v.slot_date
      AND cs.start_time < v.end_time
      AND v.start_time < cs.end_time
)
ON CONFLICT (court_id, date, start_time) DO NOTHING;

INSERT INTO registrations (event_id, player_id, registration_date, registration_status)
SELECT e.event_id, u.user_id, v.reg_date, v.reg_status
FROM (VALUES
    -- Peserta Event Selesai #1: Sparring Akhir Pekan Platinum (8 confirmed)
    ('Sparring Akhir Pekan Platinum',       'andi@mail.com',   (NOW() - INTERVAL '8 days')::timestamp, 'confirmed'),
    ('Sparring Akhir Pekan Platinum',       'budi@mail.com',   (NOW() - INTERVAL '8 days')::timestamp, 'confirmed'),
    ('Sparring Akhir Pekan Platinum',       'citra@mail.com',  (NOW() - INTERVAL '8 days')::timestamp, 'confirmed'),
    ('Sparring Akhir Pekan Platinum',       'eko@mail.com',    (NOW() - INTERVAL '7 days')::timestamp, 'confirmed'),
    ('Sparring Akhir Pekan Platinum',       'fajar@mail.com',  (NOW() - INTERVAL '7 days')::timestamp, 'confirmed'),
    ('Sparring Akhir Pekan Platinum',       'gita@mail.com',   (NOW() - INTERVAL '7 days')::timestamp, 'confirmed'),
    ('Sparring Akhir Pekan Platinum',       'hendra@mail.com', (NOW() - INTERVAL '6 days')::timestamp, 'confirmed'),
    ('Sparring Akhir Pekan Platinum',       'intan@mail.com',  (NOW() - INTERVAL '6 days')::timestamp, 'confirmed'),

    -- Peserta Event Selesai #2: Sparring Komunitas Araya Vol. 1 (6 confirmed)
    ('Sparring Komunitas Araya Vol. 1',     'budi@mail.com',   (NOW() - INTERVAL '5 days')::timestamp, 'confirmed'),
    ('Sparring Komunitas Araya Vol. 1',     'fajar@mail.com',  (NOW() - INTERVAL '5 days')::timestamp, 'confirmed'),
    ('Sparring Komunitas Araya Vol. 1',     'kevin@mail.com',  (NOW() - INTERVAL '5 days')::timestamp, 'confirmed'),
    ('Sparring Komunitas Araya Vol. 1',     'maya@mail.com',   (NOW() - INTERVAL '4 days')::timestamp, 'confirmed'),
    ('Sparring Komunitas Araya Vol. 1',     'nadia@mail.com',  (NOW() - INTERVAL '4 days')::timestamp, 'confirmed'),
    ('Sparring Komunitas Araya Vol. 1',     'rizky@mail.com',  (NOW() - INTERVAL '4 days')::timestamp, 'confirmed'),

    -- Variasi Status Registrasi & Pembayaran untuk Budi Santoso (5 event mendatang)
    ('Advanced Rally Challenge Platinum',   'budi@mail.com',   (NOW() - INTERVAL '2 days')::timestamp, 'registered'), -- Unpaid / belum lunas
    ('Weekend All-Level Mabar Platinum',    'budi@mail.com',   (NOW() - INTERVAL '1 day')::timestamp,  'registered'), -- Cicilan verified + pending
    ('Platinum Mixed Doubles Invitational', 'budi@mail.com',   (NOW() - INTERVAL '2 days')::timestamp, 'confirmed'),  -- Turnamen lunas (verified)
    ('Singles Fun Drill Pagi',              'budi@mail.com',   (NOW() - INTERVAL '1 day')::timestamp,  'registered'), -- Pembayaran ditolak (rejected)
    ('Ladies Night Sparring Platinum',      'budi@mail.com',   (NOW() - INTERVAL '1 day')::timestamp,  'cancelled'),  -- Registrasi dibatalkan

    -- Variasi Status untuk Pemain Lain di Event Mendatang (14 registrasi)
    ('Mabar Menengah Malam Araya',          'andi@mail.com',   (NOW() - INTERVAL '2 days')::timestamp, 'registered'), -- Menunggu verifikasi (pending)
    ('Malang Smash Open Cup',               'andi@mail.com',   (NOW() - INTERVAL '2 days')::timestamp, 'registered'), -- Turnamen pending penuh
    ('Sparring Pemula Pagi Ceria',          'gita@mail.com',   (NOW() - INTERVAL '2 days')::timestamp, 'confirmed'),  -- Lunas (verified)
    ('Sparring Pemula Pagi Ceria',          'hendra@mail.com', (NOW() - INTERVAL '2 days')::timestamp, 'registered'), -- Cicilan verified + pending
    ('Sparring Pemula Pagi Ceria',          'intan@mail.com',  (NOW() - INTERVAL '1 day')::timestamp,  'registered'), -- Unpaid / belum lunas
    ('Mabar Menengah Malam Araya',          'citra@mail.com',  (NOW() - INTERVAL '2 days')::timestamp, 'confirmed'),  -- Lunas (verified)
    ('Mabar Menengah Malam Araya',          'kevin@mail.com',  (NOW() - INTERVAL '1 day')::timestamp,  'registered'), -- Pembayaran ditolak (rejected)
    ('Ladies Night Sparring Platinum',      'maya@mail.com',   (NOW() - INTERVAL '1 day')::timestamp,  'confirmed'),  -- Lunas (verified)
    ('Ladies Night Sparring Platinum',      'nadia@mail.com',  (NOW() - INTERVAL '1 day')::timestamp,  'registered'), -- Menunggu verifikasi (pending)
    ('Malang Smash Open Cup',               'fajar@mail.com',  (NOW() - INTERVAL '3 days')::timestamp, 'confirmed'),  -- Turnamen lunas (verified)
    ('Malang Smash Open Cup',               'kevin@mail.com',  (NOW() - INTERVAL '1 day')::timestamp,  'registered'), -- Turnamen belum lunas (unpaid)
    ('Advanced Rally Challenge Platinum',   'eko@mail.com',    (NOW() - INTERVAL '1 day')::timestamp,  'confirmed'),  -- Lunas (verified)
    ('Advanced Rally Challenge Platinum',   'rizky@mail.com',  (NOW() - INTERVAL '1 day')::timestamp,  'registered'), -- Menunggu verifikasi (pending)
    ('Weekend All-Level Mabar Platinum',    'citra@mail.com',  (NOW() - INTERVAL '1 day')::timestamp,  'cancelled')   -- Registrasi dibatalkan
) AS v(event_title, player_email, reg_date, reg_status)
JOIN events e ON e.title = v.event_title
JOIN users u  ON u.email = v.player_email
WHERE NOT EXISTS (
    SELECT 1 FROM registrations r
    WHERE r.event_id = e.event_id
      AND r.player_id = u.user_id
      AND (
          (v.reg_status <> 'cancelled' AND r.registration_status <> 'cancelled')
          OR (v.reg_status = 'cancelled' AND r.registration_status = 'cancelled')
      )
)
ON CONFLICT DO NOTHING;

-- Buat cost_splits otomatis sesuai rumus bisnis (flat fee turnamen / split kuota sparring)
INSERT INTO cost_splits (registration_id, amount_due, created_at)
SELECT
    r.registration_id,
    CASE
        WHEN e.event_type = 'tournament' THEN COALESCE(td.registration_fee, 0)
        ELSE ROUND((e.court_fee + e.shuttlecock_fee + e.other_fee) / e.max_participants, 2)
    END AS amount_due,
    r.registration_date
FROM registrations r
JOIN events e ON e.event_id = r.event_id
LEFT JOIN tournament_details td ON td.event_id = e.event_id
WHERE NOT EXISTS (
    SELECT 1 FROM cost_splits cs WHERE cs.registration_id = r.registration_id
)
ON CONFLICT (registration_id) DO NOTHING;


INSERT INTO payments (registration_id, amount_paid, payment_method, payment_status, payment_date)
SELECT r.registration_id, v.amount_paid, v.payment_method, v.payment_status, v.payment_date
FROM (VALUES
    -- Event Selesai #1: Sparring Akhir Pekan Platinum (amount_due = 25000, semua lunas)
    ('Sparring Akhir Pekan Platinum',       'andi@mail.com',   25000.00,  'QRIS',          'verified', (NOW() - INTERVAL '6 days')::timestamp),
    ('Sparring Akhir Pekan Platinum',       'budi@mail.com',   25000.00,  'Tunai',         'verified', (NOW() - INTERVAL '5 days')::timestamp),
    ('Sparring Akhir Pekan Platinum',       'citra@mail.com',  25000.00,  'Transfer Bank', 'verified', (NOW() - INTERVAL '6 days')::timestamp),
    ('Sparring Akhir Pekan Platinum',       'eko@mail.com',    25000.00,  'QRIS',          'verified', (NOW() - INTERVAL '6 days')::timestamp),
    ('Sparring Akhir Pekan Platinum',       'fajar@mail.com',  25000.00,  'QRIS',          'verified', (NOW() - INTERVAL '6 days')::timestamp),
    ('Sparring Akhir Pekan Platinum',       'gita@mail.com',   25000.00,  'Transfer Bank', 'verified', (NOW() - INTERVAL '6 days')::timestamp),
    ('Sparring Akhir Pekan Platinum',       'hendra@mail.com', 25000.00,  'Tunai',         'verified', (NOW() - INTERVAL '5 days')::timestamp),
    ('Sparring Akhir Pekan Platinum',       'intan@mail.com',  25000.00,  'QRIS',          'verified', (NOW() - INTERVAL '6 days')::timestamp),

    -- Event Selesai #2: Sparring Komunitas Araya Vol. 1 (amount_due = 20000, semua lunas)
    ('Sparring Komunitas Araya Vol. 1',     'budi@mail.com',   20000.00,  'QRIS',          'verified', (NOW() - INTERVAL '3 days')::timestamp),
    ('Sparring Komunitas Araya Vol. 1',     'fajar@mail.com',  20000.00,  'Transfer Bank', 'verified', (NOW() - INTERVAL '3 days')::timestamp),
    ('Sparring Komunitas Araya Vol. 1',     'kevin@mail.com',  20000.00,  'QRIS',          'verified', (NOW() - INTERVAL '3 days')::timestamp),
    ('Sparring Komunitas Araya Vol. 1',     'maya@mail.com',   20000.00,  'Tunai',         'verified', (NOW() - INTERVAL '2 days')::timestamp),
    ('Sparring Komunitas Araya Vol. 1',     'nadia@mail.com',  20000.00,  'QRIS',          'verified', (NOW() - INTERVAL '3 days')::timestamp),
    ('Sparring Komunitas Araya Vol. 1',     'rizky@mail.com',  20000.00,  'Transfer Bank', 'verified', (NOW() - INTERVAL '3 days')::timestamp),

    -- Pembayaran Budi Santoso pada Event Mendatang (cicilan verified+pending, lunas, rejected)
    ('Weekend All-Level Mabar Platinum',    'budi@mail.com',   10000.00,  'Tunai',         'verified', (NOW() - INTERVAL '18 hours')::timestamp),
    ('Weekend All-Level Mabar Platinum',    'budi@mail.com',   10000.00,  'QRIS',          'pending',  (NOW() - INTERVAL '6 hours')::timestamp),
    ('Platinum Mixed Doubles Invitational', 'budi@mail.com',   200000.00, 'QRIS',          'verified', (NOW() - INTERVAL '1 day')::timestamp),
    ('Singles Fun Drill Pagi',              'budi@mail.com',   25000.00,  'Transfer Bank', 'rejected', (NOW() - INTERVAL '12 hours')::timestamp),

    -- Pembayaran Pemain Lain pada Event Mendatang (antrean verifikasi Host Budi & Fajar)
    ('Mabar Menengah Malam Araya',          'andi@mail.com',   25000.00,  'QRIS',          'pending',  (NOW() - INTERVAL '5 hours')::timestamp),
    ('Malang Smash Open Cup',               'andi@mail.com',   250000.00, 'Transfer Bank', 'pending',  (NOW() - INTERVAL '4 hours')::timestamp),
    ('Sparring Pemula Pagi Ceria',          'gita@mail.com',   20000.00,  'QRIS',          'verified', (NOW() - INTERVAL '1 day')::timestamp),
    ('Sparring Pemula Pagi Ceria',          'hendra@mail.com', 10000.00,  'Tunai',         'verified', (NOW() - INTERVAL '20 hours')::timestamp),
    ('Sparring Pemula Pagi Ceria',          'hendra@mail.com', 10000.00,  'QRIS',          'pending',  (NOW() - INTERVAL '3 hours')::timestamp),
    ('Mabar Menengah Malam Araya',          'citra@mail.com',  25000.00,  'Transfer Bank', 'verified', (NOW() - INTERVAL '1 day')::timestamp),
    ('Mabar Menengah Malam Araya',          'kevin@mail.com',  25000.00,  'QRIS',          'rejected', (NOW() - INTERVAL '10 hours')::timestamp),
    ('Ladies Night Sparring Platinum',      'maya@mail.com',   20000.00,  'QRIS',          'verified', (NOW() - INTERVAL '16 hours')::timestamp),
    ('Ladies Night Sparring Platinum',      'nadia@mail.com',  20000.00,  'Transfer Bank', 'pending',  (NOW() - INTERVAL '2 hours')::timestamp),
    ('Malang Smash Open Cup',               'fajar@mail.com',  250000.00, 'QRIS',          'verified', (NOW() - INTERVAL '2 days')::timestamp),
    ('Advanced Rally Challenge Platinum',   'eko@mail.com',    35000.00,  'QRIS',          'verified', (NOW() - INTERVAL '14 hours')::timestamp),
    ('Advanced Rally Challenge Platinum',   'rizky@mail.com',  35000.00,  'Transfer Bank', 'pending',  (NOW() - INTERVAL '1 hour')::timestamp)
) AS v(event_title, player_email, amount_paid, payment_method, payment_status, payment_date)
JOIN events e ON e.title = v.event_title
JOIN users u  ON u.email = v.player_email
JOIN registrations r
  ON r.event_id = e.event_id
 AND r.player_id = u.user_id
 AND r.registration_status <> 'cancelled'
WHERE NOT EXISTS (
    SELECT 1 FROM payments p
    WHERE p.registration_id = r.registration_id
      AND p.amount_paid = v.amount_paid
      AND p.payment_method = v.payment_method
      AND p.payment_status = v.payment_status
);

INSERT INTO level_ratings (
    rater_id, rated_user_id, event_id, skill_score, sportsmanship_score, notes, created_at
)
SELECT
    u_rater.user_id, u_rated.user_id, e.event_id,
    v.skill_score, v.sportsmanship_score, v.notes, v.created_at
FROM (VALUES
    -- Event Selesai #1: Sparring Akhir Pekan Platinum
    ('budi@mail.com',   'fajar@mail.com',  'Sparring Akhir Pekan Platinum',    5, 5, 'Drive cepat, penempatan shuttlecock tajam, sangat suportif.',   (NOW() - INTERVAL '5 days')::timestamp),
    ('andi@mail.com',   'fajar@mail.com',  'Sparring Akhir Pekan Platinum',    5, 4, 'Dropshot sangat akurat dan defense rapat.',                     (NOW() - INTERVAL '5 days')::timestamp),
    ('fajar@mail.com',  'citra@mail.com',  'Sparring Akhir Pekan Platinum',    5, 5, 'Net play tenang dan komunikasi ganda sangat rapi.',             (NOW() - INTERVAL '5 days')::timestamp),
    ('budi@mail.com',   'citra@mail.com',  'Sparring Akhir Pekan Platinum',    4, 5, 'Pertahanan solid dan selalu tepat waktu.',                      (NOW() - INTERVAL '5 days')::timestamp),
    ('citra@mail.com',  'budi@mail.com',   'Sparring Akhir Pekan Platinum',    4, 5, 'Koordinasi ganda mantap dan fair play sepanjang sesi.',         (NOW() - INTERVAL '5 days')::timestamp),
    ('fajar@mail.com',  'budi@mail.com',   'Sparring Akhir Pekan Platinum',    4, 4, 'Servis dan lob konsisten di seluruh game.',                     (NOW() - INTERVAL '5 days')::timestamp),
    ('fajar@mail.com',  'andi@mail.com',   'Sparring Akhir Pekan Platinum',    4, 5, 'Rotasi depan-belakang makin rapi dan enerjik.',                 (NOW() - INTERVAL '5 days')::timestamp),
    ('citra@mail.com',  'eko@mail.com',    'Sparring Akhir Pekan Platinum',    3, 4, 'Stamina bagus dan enak diajak mabar.',                          (NOW() - INTERVAL '5 days')::timestamp),
    ('gita@mail.com',   'eko@mail.com',    'Sparring Akhir Pekan Platinum',    3, 5, 'Sabar membimbing rekan saat rotasi lapangan.',                  (NOW() - INTERVAL '5 days')::timestamp),
    ('andi@mail.com',   'intan@mail.com',  'Sparring Akhir Pekan Platinum',    3, 5, 'Pukulan clear bersih dan sangat komunikatif.',                  (NOW() - INTERVAL '5 days')::timestamp),
    ('citra@mail.com',  'intan@mail.com',  'Sparring Akhir Pekan Platinum',    3, 4, 'Konsisten di reli menengah.',                                   (NOW() - INTERVAL '5 days')::timestamp),
    ('budi@mail.com',   'gita@mail.com',   'Sparring Akhir Pekan Platinum',    2, 5, 'Semangat tinggi dan progres servis makin bagus.',               (NOW() - INTERVAL '5 days')::timestamp),
    ('citra@mail.com',  'gita@mail.com',   'Sparring Akhir Pekan Platinum',    2, 4, 'Antusias belajar footwork dasar.',                              (NOW() - INTERVAL '5 days')::timestamp),
    ('fajar@mail.com',  'hendra@mail.com', 'Sparring Akhir Pekan Platinum',    2, 4, 'Ramah dan kooperatif di lapangan.',                             (NOW() - INTERVAL '5 days')::timestamp),
    ('eko@mail.com',    'hendra@mail.com', 'Sparring Akhir Pekan Platinum',    2, 5, 'Sportif dan enak diajak sparring santai.',                      (NOW() - INTERVAL '5 days')::timestamp),

    -- Event Selesai #2: Sparring Komunitas Araya Vol. 1
    ('kevin@mail.com',  'fajar@mail.com',  'Sparring Komunitas Araya Vol. 1',  4, 5, 'Kontrol tempo permainan luar biasa.',                           (NOW() - INTERVAL '2 days')::timestamp),
    ('maya@mail.com',   'budi@mail.com',   'Sparring Komunitas Araya Vol. 1',  5, 5, 'Smash tajam dan sangat ramah terhadap rekan baru.',             (NOW() - INTERVAL '2 days')::timestamp),
    ('budi@mail.com',   'kevin@mail.com',  'Sparring Komunitas Araya Vol. 1',  4, 4, 'Refleks depan net cepat dan agresif.',                          (NOW() - INTERVAL '2 days')::timestamp),
    ('fajar@mail.com',  'kevin@mail.com',  'Sparring Komunitas Araya Vol. 1',  4, 5, 'Kerja sama tim solid dan sportif.',                             (NOW() - INTERVAL '2 days')::timestamp),
    ('budi@mail.com',   'rizky@mail.com',  'Sparring Komunitas Araya Vol. 1',  4, 4, 'Defense kuat dan stamina stabil sampai set akhir.',             (NOW() - INTERVAL '2 days')::timestamp),
    ('fajar@mail.com',  'rizky@mail.com',  'Sparring Komunitas Araya Vol. 1',  3, 5, 'Sangat suportif dan teratur saat rotasi.',                      (NOW() - INTERVAL '2 days')::timestamp),
    ('nadia@mail.com',  'maya@mail.com',   'Sparring Komunitas Araya Vol. 1',  3, 5, 'Penempatan bola cermat dan penuh semangat.',                    (NOW() - INTERVAL '2 days')::timestamp),
    ('maya@mail.com',   'nadia@mail.com',  'Sparring Komunitas Araya Vol. 1',  2, 5, 'Pemain baru yang sangat sopan dan cepat beradaptasi.',          (NOW() - INTERVAL '2 days')::timestamp)
) AS v(rater_email, rated_email, event_title, skill_score, sportsmanship_score, notes, created_at)
JOIN users u_rater ON u_rater.email = v.rater_email
JOIN users u_rated ON u_rated.email = v.rated_email
JOIN events e      ON e.title = v.event_title
ON CONFLICT (rater_id, rated_user_id, event_id) DO NOTHING;

INSERT INTO host_requests (user_id, reason, status, reviewed_by, created_at, reviewed_at)
SELECT u.user_id, v.reason, v.status, adm.user_id, v.created_at, v.reviewed_at
FROM (VALUES
    ('gita@mail.com',   'Koordinator komunitas Ladies Badminton Malang, rutin mabar mingguan di GOR Platinum.', 'pending',  FALSE, (NOW() - INTERVAL '2 days')::timestamp,  NULL::timestamp),
    ('hendra@mail.com', 'Ingin mengadakan sesi sparring pemula rutin setiap akhir pekan di GOR Platinum.',      'pending',  FALSE, (NOW() - INTERVAL '1 day')::timestamp,   NULL::timestamp),
    ('intan@mail.com',  'Pengurus UKM Bulutangkis kampus, berencana membuat turnamen mini di GOR Platinum.',    'pending',  FALSE, (NOW() - INTERVAL '6 hours')::timestamp, NULL::timestamp),
    ('fajar@mail.com',  'Penggerak komunitas badminton Araya Malang sejak 2024.',                               'approved', TRUE,  (NOW() - INTERVAL '20 days')::timestamp, (NOW() - INTERVAL '19 days')::timestamp)
) AS v(user_email, reason, status, has_reviewer, created_at, reviewed_at)
JOIN users u ON u.email = v.user_email
LEFT JOIN users adm ON v.has_reviewer = TRUE AND adm.email = 'admin@redigo.id'
WHERE NOT EXISTS (
    SELECT 1 FROM host_requests hr
    WHERE hr.user_id = u.user_id
      AND hr.status = v.status
)
ON CONFLICT DO NOTHING;

COMMIT;
