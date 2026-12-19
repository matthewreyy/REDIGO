CREATE TABLE users (
    user_id        SERIAL PRIMARY KEY,
    name           VARCHAR(100) NOT NULL,
    email          VARCHAR(100) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    phone_number   VARCHAR(20)  NOT NULL,
    created_at     TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE TABLE roles (
    role_id    SERIAL PRIMARY KEY,
    role_name  VARCHAR(30) NOT NULL UNIQUE
               CHECK (role_name IN ('player', 'host', 'gor_manager', 'admin'))
);

CREATE TABLE user_roles (
    user_id  INT NOT NULL REFERENCES users(user_id),
    role_id  INT NOT NULL REFERENCES roles(role_id),
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE gor (
    gor_id         SERIAL PRIMARY KEY,
    manager_id     INT NOT NULL REFERENCES users(user_id),
    gor_name       VARCHAR(100) NOT NULL,
    address        TEXT NOT NULL,
    city           VARCHAR(50) NOT NULL,
    phone_contact  VARCHAR(20)
);

CREATE TABLE courts (
    court_id      SERIAL PRIMARY KEY,
    gor_id        INT NOT NULL REFERENCES gor(gor_id),
    court_number  VARCHAR(10) NOT NULL,
    floor_type    VARCHAR(30),
    hourly_price  NUMERIC(12,2) NOT NULL CHECK (hourly_price >= 0),
    UNIQUE (gor_id, court_number)
);

CREATE TABLE events (
    event_id          SERIAL PRIMARY KEY,
    host_id           INT NOT NULL REFERENCES users(user_id),
    gor_id            INT NOT NULL REFERENCES gor(gor_id),
    title             VARCHAR(150) NOT NULL,
    event_type        VARCHAR(20)  NOT NULL CHECK (event_type IN ('sparring', 'tournament')),
    description       TEXT NOT NULL,
    rules             TEXT,
    max_participants  INT NOT NULL CHECK (max_participants > 0),
    court_fee         NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (court_fee >= 0),
    shuttlecock_fee   NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (shuttlecock_fee >= 0),
    other_fee         NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (other_fee >= 0),
    status            VARCHAR(20) NOT NULL DEFAULT 'open'
                      CHECK (status IN ('open', 'full', 'completed', 'cancelled')),
    created_at        TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE court_schedules (
    schedule_id  SERIAL PRIMARY KEY,
    court_id     INT NOT NULL REFERENCES courts(court_id),
    event_id     INT REFERENCES events(event_id), -- NULL jika slot belum dipakai kegiatan
    date         DATE NOT NULL,
    start_time   TIME NOT NULL,
    end_time     TIME NOT NULL,
    status       VARCHAR(20) NOT NULL DEFAULT 'available'
                 CHECK (status IN ('available', 'booked', 'maintenance')),
    UNIQUE (court_id, date, start_time),
    CHECK (end_time > start_time),
    CHECK (event_id IS NULL OR status = 'booked')
);

CREATE TABLE sparring_details (
    sparring_id         SERIAL PRIMARY KEY,
    event_id            INT NOT NULL UNIQUE REFERENCES events(event_id),
    match_format        VARCHAR(30) NOT NULL
                        CHECK (match_format IN (
                            'Tunggal Putra', 'Tunggal Putri',
                            'Ganda Putra', 'Ganda Putri', 'Ganda Campuran'
                        )),
    target_skill_level  VARCHAR(20)
                        CHECK (target_skill_level IN (
                            'Beginner', 'Intermediate', 'Advanced', 'All Level'
                        )),
    rally_point_system  INT NOT NULL CHECK (rally_point_system IN (15, 21, 30))
);

CREATE TABLE tournament_details (
    tournament_id     SERIAL PRIMARY KEY,
    event_id          INT NOT NULL UNIQUE REFERENCES events(event_id),
    category          VARCHAR(50) NOT NULL,
    bracket_type      VARCHAR(30) NOT NULL
                      CHECK (bracket_type IN (
                          'single_elimination', 'round_robin', 'double_elimination'
                      )),
    registration_fee  NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (registration_fee >= 0),
    prize_pool        NUMERIC(12,2) CHECK (prize_pool >= 0)
);

CREATE TABLE registrations (
    registration_id      SERIAL PRIMARY KEY,
    event_id             INT NOT NULL REFERENCES events(event_id),
    player_id            INT NOT NULL REFERENCES users(user_id),
    registration_date    TIMESTAMP NOT NULL DEFAULT NOW(),
    registration_status  VARCHAR(20) NOT NULL DEFAULT 'registered'
                         CHECK (registration_status IN ('registered', 'confirmed', 'cancelled'))
);

-- Satu pemain hanya boleh punya satu pendaftaran aktif per kegiatan (yang cancelled boleh daftar ulang)
CREATE UNIQUE INDEX uq_active_registration
    ON registrations (event_id, player_id)
    WHERE registration_status <> 'cancelled';

CREATE TABLE cost_splits (
    split_id         SERIAL PRIMARY KEY,
    registration_id  INT NOT NULL UNIQUE REFERENCES registrations(registration_id),
    amount_due       NUMERIC(12,2) NOT NULL CHECK (amount_due >= 0),
    created_at       TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE payments (
    payment_id       SERIAL PRIMARY KEY,
    registration_id  INT NOT NULL REFERENCES registrations(registration_id),
    amount_paid      NUMERIC(12,2) NOT NULL CHECK (amount_paid > 0),
    payment_method   VARCHAR(30) NOT NULL CHECK (payment_method IN ('QRIS', 'Transfer Bank', 'Tunai')),
    payment_status   VARCHAR(20) NOT NULL DEFAULT 'pending'
                     CHECK (payment_status IN ('pending', 'verified', 'rejected')),
    payment_date     TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE level_ratings (
    rating_id            SERIAL PRIMARY KEY,
    rater_id             INT NOT NULL REFERENCES users(user_id),
    rated_user_id        INT NOT NULL REFERENCES users(user_id),
    event_id             INT NOT NULL REFERENCES events(event_id),
    skill_score          INT NOT NULL CHECK (skill_score BETWEEN 1 AND 5),
    sportsmanship_score  INT NOT NULL CHECK (sportsmanship_score BETWEEN 1 AND 5),
    notes                TEXT,
    created_at           TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (rater_id, rated_user_id, event_id),
    CHECK (rater_id <> rated_user_id)
);

CREATE TABLE host_requests (
    request_id   SERIAL PRIMARY KEY,
    user_id      INT NOT NULL REFERENCES users(user_id),
    reason       TEXT,
    status       VARCHAR(20) NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'approved', 'rejected')),
    reviewed_by  INT REFERENCES users(user_id),
    created_at   TIMESTAMP NOT NULL DEFAULT NOW(),
    reviewed_at  TIMESTAMP
);

-- Satu user hanya boleh punya satu pengajuan host yang masih pending
CREATE UNIQUE INDEX uq_pending_host_request
    ON host_requests (user_id)
    WHERE status = 'pending';

-- Satu lapangan tidak boleh punya dua slot (status apa pun) yang rentang waktunya bentrok
CREATE OR REPLACE FUNCTION fn_slot_no_overlap()
RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM court_schedules
        WHERE court_id = NEW.court_id
          AND date = NEW.date
          AND schedule_id IS DISTINCT FROM NEW.schedule_id
          AND start_time < NEW.end_time
          AND NEW.start_time < end_time
    ) THEN
        RAISE EXCEPTION 'Jadwal lapangan bertabrakan';
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER trg_slot_no_overlap
BEFORE INSERT OR UPDATE ON court_schedules
FOR EACH ROW EXECUTE FUNCTION fn_slot_no_overlap();

-- Turnamen wajib dibayar penuh dan tidak boleh menggunakan metode Tunai
CREATE OR REPLACE FUNCTION fn_validate_tournament_full_payment()
RETURNS TRIGGER
LANGUAGE plpgsql AS $$
DECLARE
    v_event_type VARCHAR(20);
    v_amount_due NUMERIC(12,2);
BEGIN
    SELECT e.event_type, cs.amount_due
    INTO v_event_type, v_amount_due
    FROM registrations r
    JOIN events e       ON e.event_id = r.event_id
    JOIN cost_splits cs ON cs.registration_id = r.registration_id
    WHERE r.registration_id = NEW.registration_id;

    IF v_event_type = 'tournament' THEN
        IF NEW.payment_method = 'Tunai' THEN
            RAISE EXCEPTION 'Pembayaran turnamen tidak mendukung metode Tunai (hanya QRIS atau Transfer Bank)';
        END IF;

        IF NEW.amount_paid <> v_amount_due THEN
            RAISE EXCEPTION 'Pembayaran turnamen wajib dibayar penuh sebesar % (tidak dapat dicicil)', v_amount_due;
        END IF;
    END IF;

    RETURN NEW;
END $$;

CREATE TRIGGER trg_validate_tournament_full_payment
BEFORE INSERT OR UPDATE ON payments
FOR EACH ROW EXECUTE FUNCTION fn_validate_tournament_full_payment();


INSERT INTO users (name, email, password_hash, phone_number, created_at) VALUES
 ('Andi Pratama',   'andi@mail.com',   '$2b$10$k1contohhash', '081234567801', '2026-10-01 09:00:00'),
 ('Budi Santoso',   'budi@mail.com',   '$2b$10$q7contohhash', '081234567802', '2026-10-02 10:15:00'),
 ('Citra Lestari',  'citra@mail.com',  '$2b$10$a3contohhash', '081234567803', '2026-10-03 14:30:00'),
 ('Dewi Anggraini', 'dewi@mail.com',   '$2b$10$m9contohhash', '081234567804', '2026-10-04 08:45:00'),
 ('Eko Wijaya',     'eko@mail.com',    '$2b$10$z2contohhash', '081234567805', '2026-10-05 16:20:00'),
 ('Admin Redigo',   'admin@redigo.id', '$2b$10$w5contohhash', '081234567806', '2026-09-30 08:00:00');

INSERT INTO roles (role_name) VALUES
 ('player'), ('host'), ('gor_manager'), ('admin');

INSERT INTO user_roles (user_id, role_id) VALUES
 (1, 1), (2, 1), (2, 2), (3, 1), (4, 3), (5, 1), (6, 4);

INSERT INTO gor (manager_id, gor_name, address, city, phone_contact) VALUES
 (4, 'GOR Platinum', 'Araya Mansion', 'Malang', '0341000001');

INSERT INTO courts (gor_id, court_number, floor_type, hourly_price) VALUES
 (1, 'A1', 'Carpet', 60000),
 (1, 'A2', 'Carpet', 60000),
 (1, 'A3', 'Carpet', 60000),
 (1, 'A4', 'Carpet', 60000),
 (1, 'A5', 'Carpet', 60000),
 (1, 'A6', 'Carpet', 60000),
 (1, 'B1', 'Carpet', 60000),
 (1, 'B2', 'Carpet', 60000),
 (1, 'B3', 'Carpet', 60000),
 (1, 'B4', 'Carpet', 60000),
 (1, 'B5', 'Carpet', 60000),
 (1, 'B6', 'Carpet', 60000),
 (1, 'C1', 'Vinyl',  45000),
 (1, 'C2', 'Vinyl',  45000),
 (1, 'C3', 'Vinyl',  45000),
 (1, 'C4', 'Vinyl',  45000),
 (1, 'C5', 'Vinyl',  45000),
 (1, 'C6', 'Vinyl',  45000);

INSERT INTO events (host_id, gor_id, title, event_type, description, rules,
                    max_participants, court_fee, shuttlecock_fee, other_fee, status, created_at) VALUES
 (2, 1, 'Sparring Sabtu Malam', 'sparring', 'Sparring ganda campuran level menengah',
  'Bawa raket sendiri, kok disediakan', 4, 100000, 40000, 0, 'completed', '2026-11-01 10:00:00'),
 (2, 1, 'Platinum Cup Pemula', 'tournament', 'Turnamen ganda putra untuk pemula',
  'Hanya pemain level pemula', 16, 0, 0, 0, 'open', '2026-11-10 11:00:00'),
  (2, 1, 'Malang Mixed Open Series', 'tournament', 'Turnamen ganda campuran terbuka se-Malang',
  'Format gugur tunggal, wajib hadir 30 menit sebelum jadwal', 12, 0, 0, 0, 'open', '2026-11-15 10:00:00');

INSERT INTO court_schedules (court_id, event_id, date, start_time, end_time, status) VALUES
 (1, 1,    '2026-11-14', '19:00', '21:00', 'booked'),
 (2, NULL, '2026-12-13', '08:00', '10:00', 'available'),
 (1, 2,    '2026-12-12', '08:00', '09:00', 'booked'),
 (1, 2,    '2026-12-12', '09:00', '10:00', 'booked'),
 (1, 2,    '2026-12-12', '10:00', '11:00', 'booked'),
 (1, 2,    '2026-12-12', '11:00', '12:00', 'booked'),
 (2, 3,    '2026-12-26', '08:00', '12:00', 'booked');

INSERT INTO sparring_details (event_id, match_format, target_skill_level, rally_point_system) VALUES
 (1, 'Ganda Campuran', 'Intermediate', 21);

INSERT INTO tournament_details (event_id, category, bracket_type, registration_fee, prize_pool) VALUES
 (2, 'Ganda Putra Pemula', 'single_elimination', 300000, 1000000),
 (3, 'Ganda Campuran Open', 'single_elimination', 350000, 1500000);

INSERT INTO registrations (event_id, player_id, registration_date, registration_status) VALUES
 (1, 1, '2026-11-02 08:10:00', 'confirmed'),
 (1, 3, '2026-11-02 09:30:00', 'confirmed'),
 (1, 5, '2026-11-03 13:00:00', 'confirmed');

-- (100000 + 40000 + 0) / 4 peserta pada kuota = 35000
INSERT INTO cost_splits (registration_id, amount_due, created_at) VALUES
 (1, 35000, '2026-11-02 08:10:00'),
 (2, 35000, '2026-11-02 09:30:00'),
 (3, 35000, '2026-11-03 13:00:00');

INSERT INTO payments (registration_id, amount_paid, payment_method, payment_status, payment_date) VALUES
 (1, 35000, 'QRIS',  'verified', '2026-11-12 19:05:00'),
 (2, 20000, 'Tunai', 'verified', '2026-11-14 18:50:00'),
 (2, 10000, 'QRIS',  'pending',  '2026-11-15 09:20:00');

INSERT INTO level_ratings (rater_id, rated_user_id, event_id, skill_score, sportsmanship_score, notes, created_at) VALUES
 (1, 3, 1, 4, 5, 'Permainan rapi dan sopan',             '2026-11-14 21:30:00'),
 (3, 1, 1, 4, 4, 'Smash kuat, perlu perbaikan footwork', '2026-11-14 21:35:00'),
 (5, 1, 1, 3, 4, 'Konsisten di reli panjang',            '2026-11-14 21:40:00');

-- Tambahan dataset (melengkapi host_requests, sparring open, jadwal mendatang, variasi status & pembayaran)
INSERT INTO host_requests (user_id, reason, status, reviewed_by, created_at, reviewed_at) VALUES
 (1, 'Rutin mengadakan sparring mingguan di area Tidar', 'pending',  NULL, '2026-12-18 10:00:00', NULL),
 (2, 'Koordinator komunitas badminton kampus',            'approved', 6,    '2026-10-03 09:00:00', '2026-10-03 15:00:00'),
 (5, 'Ingin mencoba membuat turnamen mini',               'rejected', 6,    '2026-12-10 11:00:00', '2026-12-11 08:30:00');

INSERT INTO events (host_id, gor_id, title, event_type, description, rules,
                    max_participants, court_fee, shuttlecock_fee, other_fee, status, created_at) VALUES
 (2, 1, 'Sparring Kamis Malam Araya', 'sparring', 'Sparring santai ganda putra',
  'Wajib hadir 15 menit sebelum jadwal', 8, 120000, 40000, 0, 'open', '2026-12-18 12:00:00');

INSERT INTO sparring_details (event_id, match_format, target_skill_level, rally_point_system) VALUES
 (4, 'Ganda Putra', 'All Level', 21);

INSERT INTO court_schedules (court_id, event_id, date, start_time, end_time, status) VALUES
 (3,  4,    '2026-12-24', '19:00', '21:00', 'booked'),
 (3,  NULL, '2026-12-27', '16:00', '18:00', 'available'),
 (4,  NULL, '2026-12-27', '18:00', '20:00', 'available'),
 (13, NULL, '2026-12-28', '08:00', '10:00', 'available'),
 (5,  NULL, '2026-12-29', '08:00', '12:00', 'maintenance');

INSERT INTO registrations (event_id, player_id, registration_date, registration_status) VALUES
 (4, 1, '2026-12-18 14:00:00', 'registered'),
 (4, 3, '2026-12-18 15:00:00', 'cancelled'),
 (3, 5, '2026-12-18 16:00:00', 'confirmed');

INSERT INTO cost_splits (registration_id, amount_due, created_at) VALUES
 (4, 20000,  '2026-12-18 14:00:00'),
 (5, 20000,  '2026-12-18 15:00:00'),
 (6, 350000, '2026-12-18 16:00:00');

INSERT INTO payments (registration_id, amount_paid, payment_method, payment_status, payment_date) VALUES
 (4, 20000,  'Transfer Bank', 'rejected', '2026-12-18 14:30:00'),
 (6, 350000, 'Transfer Bank', 'verified', '2026-12-18 16:15:00');


-- Rekap jumlah peserta aktif dan sisa kuota
CREATE VIEW v_event_quota AS
SELECT e.event_id, e.title, e.event_type, e.max_participants,
       COUNT(r.registration_id) AS total_registered,
       e.max_participants - COUNT(r.registration_id) AS remaining_quota
FROM events e
LEFT JOIN registrations r
       ON r.event_id = e.event_id
      AND r.registration_status <> 'cancelled'
GROUP BY e.event_id, e.title, e.event_type, e.max_participants;

-- Status pembayaran dan sisa tagihan tiap peserta
CREATE VIEW v_payment_status AS
SELECT t.*,
       t.amount_due - t.total_verified AS remaining_due,
       CASE
           WHEN t.total_verified >= t.amount_due THEN 'Lunas'
           ELSE 'Belum lunas'
       END AS payment_state
FROM (
    SELECT r.registration_id, e.event_id, e.title, u.name AS player_name, s.amount_due,
           COALESCE(SUM(CASE WHEN p.payment_status = 'verified' THEN p.amount_paid END), 0) AS total_verified,
           COALESCE(SUM(CASE WHEN p.payment_status = 'pending'  THEN p.amount_paid END), 0) AS pending_amount
    FROM registrations r
    JOIN events e       ON e.event_id = r.event_id
    JOIN users u        ON u.user_id = r.player_id
    JOIN cost_splits s  ON s.registration_id = r.registration_id
    LEFT JOIN payments p ON p.registration_id = r.registration_id
    WHERE r.registration_status <> 'cancelled'
    GROUP BY r.registration_id, e.event_id, e.title, u.name, s.amount_due
) t;

-- Riwayat pemakaian lapangan
CREATE VIEW v_court_usage_history AS
SELECT g.gor_name, c.court_number, cs.date, cs.start_time, cs.end_time,
       cs.status, e.title AS event_title, e.event_type
FROM court_schedules cs
JOIN courts c ON c.court_id = cs.court_id
JOIN gor g    ON g.gor_id = c.gor_id
LEFT JOIN events e ON e.event_id = cs.event_id
ORDER BY g.gor_id, cs.date, cs.start_time, c.court_number;

-- Ringkasan rata-rata rating dan saran level pemain
CREATE VIEW v_player_rating_summary AS
SELECT u.user_id, u.name, COUNT(*) AS total_ratings,
       ROUND(AVG(lr.skill_score), 2) AS avg_skill,
       ROUND(AVG(lr.sportsmanship_score), 2) AS avg_sportsmanship,
       CASE
           WHEN AVG(lr.skill_score) < 2.5 THEN 'Beginner'
           WHEN AVG(lr.skill_score) < 4   THEN 'Intermediate'
           ELSE 'Advanced'
       END AS suggested_level
FROM level_ratings lr
JOIN users u ON u.user_id = lr.rated_user_id
GROUP BY u.user_id, u.name;

CREATE VIEW v_event_cost_recap AS
SELECT e.event_id, e.title, e.event_type,
       CASE
           WHEN e.event_type = 'tournament' THEN COALESCE(td.registration_fee, 0) * e.max_participants
           ELSE e.court_fee + e.shuttlecock_fee + e.other_fee
       END AS total_cost,
       COUNT(ps.registration_id) AS total_participants,
       COALESCE(SUM(ps.amount_due), 0)     AS total_billed,
       COALESCE(SUM(ps.total_verified), 0) AS total_collected,
       COALESCE(SUM(ps.remaining_due), 0)  AS total_outstanding
FROM events e
LEFT JOIN tournament_details td ON td.event_id = e.event_id
LEFT JOIN v_payment_status ps   ON ps.event_id = e.event_id
GROUP BY e.event_id, e.title, e.event_type,
         e.court_fee, e.shuttlecock_fee, e.other_fee,
         e.max_participants, td.registration_fee;

CREATE VIEW v_event_listing AS
SELECT e.event_id, e.title, e.event_type, g.gor_name, g.city,
       MIN(cs.date) AS event_date, MIN(cs.start_time) AS start_time, MAX(cs.end_time) AS end_time,
       sd.target_skill_level, q.remaining_quota,
       CASE
           WHEN e.event_type = 'tournament' THEN COALESCE(td.registration_fee, 0)
           ELSE ROUND((e.court_fee + e.shuttlecock_fee + e.other_fee) / e.max_participants, 2)
       END AS fee_per_player
FROM events e
JOIN gor g                    ON g.gor_id = e.gor_id
JOIN court_schedules cs       ON cs.event_id = e.event_id
JOIN v_event_quota q          ON q.event_id = e.event_id
LEFT JOIN sparring_details sd ON sd.event_id = e.event_id
LEFT JOIN tournament_details td ON td.event_id = e.event_id
WHERE e.status = 'open'
GROUP BY e.event_id, e.title, e.event_type, g.gor_name, g.city,
         sd.target_skill_level, q.remaining_quota,
         e.court_fee, e.shuttlecock_fee, e.other_fee, e.max_participants,
         td.registration_fee;



-- TX-REG-01 dan TX-SPL-01: daftar peserta, cek kuota, buat tagihan peserta
CREATE OR REPLACE PROCEDURE sp_register_player(
    p_event_id  INT,
    p_player_id INT
)
LANGUAGE plpgsql AS $$
DECLARE
    v_max        INT;
    v_status     VARCHAR(20);
    v_event_type VARCHAR(20);
    v_total      NUMERIC(12,2);
    v_reg_fee    NUMERIC(12,2);
    v_amount_due NUMERIC(12,2);
    v_count      INT;
    v_reg_id     INT;
BEGIN
    SELECT max_participants, status, event_type, court_fee + shuttlecock_fee + other_fee
    INTO v_max, v_status, v_event_type, v_total
    FROM events
    WHERE event_id = p_event_id
    FOR UPDATE;

    IF v_status IS NULL OR v_status <> 'open' THEN
        RAISE EXCEPTION 'Kegiatan tidak dibuka untuk pendaftaran';
    END IF;

    SELECT COUNT(*) INTO v_count
    FROM registrations
    WHERE event_id = p_event_id
      AND registration_status <> 'cancelled';

    IF v_count >= v_max THEN
        RAISE EXCEPTION 'Kuota peserta sudah penuh';
    END IF;

    IF v_event_type = 'tournament' THEN
        SELECT COALESCE(registration_fee, 0) INTO v_reg_fee
        FROM tournament_details
        WHERE event_id = p_event_id;
        v_amount_due := v_reg_fee;
    ELSE
        v_amount_due := ROUND(v_total / v_max, 2);
    END IF;

    INSERT INTO registrations (event_id, player_id)
    VALUES (p_event_id, p_player_id)
    RETURNING registration_id INTO v_reg_id;

    INSERT INTO cost_splits (registration_id, amount_due)
    VALUES (v_reg_id, v_amount_due);

    IF v_count + 1 >= v_max THEN
        UPDATE events SET status = 'full' WHERE event_id = p_event_id;
    END IF;
END $$;

-- TX-EVT-01 dan TX-SCH-02: buat kegiatan sparring dan pesan slot pertama
CREATE OR REPLACE PROCEDURE sp_create_sparring_event(
    p_host_id     INT,
    p_gor_id      INT,
    p_schedule_id INT,
    p_title       VARCHAR,
    p_description TEXT,
    p_rules       TEXT,
    p_max         INT,
    p_format      VARCHAR,
    p_level       VARCHAR,
    p_rally       INT,
    p_court_fee   NUMERIC,
    p_shuttle     NUMERIC,
    p_other       NUMERIC
)
LANGUAGE plpgsql AS $$
DECLARE
    v_event_id    INT;
    v_slot_status VARCHAR(20);
    v_slot_gor    INT;
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM user_roles ur
        JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = p_host_id
          AND r.role_name IN ('host', 'admin')
    ) THEN
        RAISE EXCEPTION 'Pengguna bukan host atau admin';
    END IF;

    -- Kunci baris slot agar tidak dipesan bersamaan
    SELECT cs.status, c.gor_id INTO v_slot_status, v_slot_gor
    FROM court_schedules cs
    JOIN courts c ON c.court_id = cs.court_id
    WHERE cs.schedule_id = p_schedule_id
    FOR UPDATE OF cs;

    IF v_slot_status IS NULL OR v_slot_status <> 'available' THEN
        RAISE EXCEPTION 'Slot lapangan tidak tersedia';
    ELSIF v_slot_gor <> p_gor_id THEN
        RAISE EXCEPTION 'Slot bukan milik GOR kegiatan';
    END IF;

    INSERT INTO events (host_id, gor_id, title, event_type, description, rules,
                        max_participants, court_fee, shuttlecock_fee, other_fee)
    VALUES (p_host_id, p_gor_id, p_title, 'sparring', p_description, p_rules,
            p_max, p_court_fee, p_shuttle, p_other)
    RETURNING event_id INTO v_event_id;

    INSERT INTO sparring_details (event_id, match_format, target_skill_level, rally_point_system)
    VALUES (v_event_id, p_format, p_level, p_rally);

    UPDATE court_schedules
    SET status = 'booked', event_id = v_event_id
    WHERE schedule_id = p_schedule_id;
END $$;

-- TX-EVT-02 dan TX-SCH-02: buat kegiatan turnamen dengan biaya pendaftaran flat
CREATE OR REPLACE PROCEDURE sp_create_tournament_event(
    p_host_id          INT,
    p_gor_id           INT,
    p_schedule_id      INT,
    p_title            VARCHAR,
    p_description      TEXT,
    p_rules            TEXT,
    p_max              INT,
    p_category         VARCHAR,
    p_bracket          VARCHAR,
    p_registration_fee NUMERIC,
    p_prize_pool       NUMERIC
)
LANGUAGE plpgsql AS $$
DECLARE
    v_event_id    INT;
    v_slot_status VARCHAR(20);
    v_slot_gor    INT;
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM user_roles ur
        JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = p_host_id
          AND r.role_name IN ('host', 'admin')
    ) THEN
        RAISE EXCEPTION 'Pengguna bukan host atau admin';
    END IF;

    SELECT cs.status, c.gor_id INTO v_slot_status, v_slot_gor
    FROM court_schedules cs
    JOIN courts c ON c.court_id = cs.court_id
    WHERE cs.schedule_id = p_schedule_id
    FOR UPDATE OF cs;

    IF v_slot_status IS NULL OR v_slot_status <> 'available' THEN
        RAISE EXCEPTION 'Slot lapangan tidak tersedia';
    ELSIF v_slot_gor <> p_gor_id THEN
        RAISE EXCEPTION 'Slot bukan milik GOR kegiatan';
    END IF;

    INSERT INTO events (host_id, gor_id, title, event_type, description, rules,
                        max_participants, court_fee, shuttlecock_fee, other_fee)
    VALUES (p_host_id, p_gor_id, p_title, 'tournament', p_description, p_rules,
            p_max, 0, 0, 0)
    RETURNING event_id INTO v_event_id;

    INSERT INTO tournament_details (event_id, category, bracket_type, registration_fee, prize_pool)
    VALUES (v_event_id, p_category, p_bracket, p_registration_fee, p_prize_pool);

    UPDATE court_schedules
    SET status = 'booked', event_id = v_event_id
    WHERE schedule_id = p_schedule_id;
END $$;

-- TX-EVT-03: ubah data kegiatan, hanya oleh pembuat atau admin
CREATE OR REPLACE PROCEDURE sp_update_event(
    p_actor_id    INT,
    p_event_id    INT,
    p_title       VARCHAR,
    p_description TEXT,
    p_rules       TEXT
)
LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM events WHERE event_id = p_event_id AND host_id = p_actor_id
    ) AND NOT EXISTS (
        SELECT 1
        FROM user_roles ur
        JOIN roles r ON r.role_id = ur.role_id
        WHERE ur.user_id = p_actor_id
          AND r.role_name = 'admin'
    ) THEN
        RAISE EXCEPTION 'Hanya pembuat kegiatan atau admin yang dapat mengubah kegiatan';
    END IF;

    UPDATE events
    SET title = p_title, description = p_description, rules = p_rules
    WHERE event_id = p_event_id;
END $$;

-- TX-PAY-01: verifikasi pembayaran (mendukung cicilan, total terverifikasi tidak boleh melebihi tagihan)
CREATE OR REPLACE PROCEDURE sp_verify_payment(
    p_payment_id INT
)
LANGUAGE plpgsql AS $$
DECLARE
    v_reg      INT;
    v_amount   NUMERIC(12,2);
    v_due      NUMERIC(12,2);
    v_verified NUMERIC(12,2);
BEGIN
    SELECT registration_id, amount_paid INTO v_reg, v_amount
    FROM payments
    WHERE payment_id = p_payment_id
      AND payment_status = 'pending'
    FOR UPDATE;

    IF v_reg IS NULL THEN
        RAISE EXCEPTION 'Pembayaran tidak ditemukan atau sudah diproses';
    END IF;

    SELECT amount_due INTO v_due
    FROM cost_splits
    WHERE registration_id = v_reg;

    SELECT COALESCE(SUM(amount_paid), 0) INTO v_verified
    FROM payments
    WHERE registration_id = v_reg
      AND payment_status = 'verified';

    IF v_verified + v_amount > v_due THEN
        RAISE EXCEPTION 'Total pembayaran melebihi tagihan peserta';
    END IF;

    UPDATE payments SET payment_status = 'verified' WHERE payment_id = p_payment_id;

    -- Jika sudah lunas dan status registrasi masih 'registered', otomatis konfirmasi
    IF v_verified + v_amount = v_due THEN
        UPDATE registrations
        SET registration_status = 'confirmed'
        WHERE registration_id = v_reg
          AND registration_status = 'registered';
    END IF;
END $$;

-- TX-RAT-01: tambah rating setelah kegiatan selesai
-- (rating ganda ditolak otomatis oleh constraint UNIQUE di level_ratings)
CREATE OR REPLACE PROCEDURE sp_add_rating(
    p_rater INT,
    p_rated INT,
    p_event INT,
    p_skill INT,
    p_sport INT,
    p_notes TEXT DEFAULT NULL
)
LANGUAGE plpgsql AS $$
BEGIN
    IF p_rater = p_rated THEN
        RAISE EXCEPTION 'Tidak boleh menilai diri sendiri';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM events WHERE event_id = p_event AND status = 'completed'
    ) THEN
        RAISE EXCEPTION 'Rating hanya untuk kegiatan yang sudah selesai';
    END IF;

    IF (
        SELECT COUNT(*)
        FROM registrations
        WHERE event_id = p_event
          AND player_id IN (p_rater, p_rated)
          AND registration_status <> 'cancelled'
    ) < 2 THEN
        RAISE EXCEPTION 'Penilai dan yang dinilai harus peserta kegiatan yang sama';
    END IF;

    INSERT INTO level_ratings (rater_id, rated_user_id, event_id, skill_score, sportsmanship_score, notes)
    VALUES (p_rater, p_rated, p_event, p_skill, p_sport, p_notes);
END $$;