-- A. Hasil view (sebelum procedure dijalankan)
SELECT * FROM v_event_quota ORDER BY event_id;
SELECT * FROM v_payment_status ORDER BY registration_id;
SELECT * FROM v_event_cost_recap ORDER BY event_id;
SELECT * FROM v_court_usage_history;
SELECT * FROM v_player_rating_summary ORDER BY user_id;
SELECT * FROM v_event_listing;

-- B. Procedure
CALL sp_register_player(2, 5);
CALL sp_register_player(2, 5);                       -- ganda: ditolak
SELECT registration_id, event_id, player_id, registration_status FROM registrations WHERE event_id = 2;
SELECT split_id, registration_id, amount_due FROM cost_splits WHERE registration_id = 4;

CALL sp_create_sparring_event(2, 1, 2, 'Sparring Minggu Pagi', 'Sparring ganda putra pemula',
     'Bawa raket sendiri', 6, 'Ganda Putra', 'Beginner', 21, 100000, 30000, 0);
SELECT event_id, title, status FROM events WHERE event_id = 3;
SELECT schedule_id, event_id, status FROM court_schedules WHERE schedule_id = 2;
CALL sp_create_sparring_event(2, 1, 1, 'Sparring Bentrok', 'Uji bentrok',
     NULL, 6, 'Ganda Putra', 'Beginner', 21, 100000, 30000, 0);   -- slot sudah booked
SELECT COUNT(*) AS event_bentrok FROM events WHERE title = 'Sparring Bentrok';

CALL sp_verify_payment(3);
SELECT registration_id, amount_due, total_verified, remaining_due, payment_state FROM v_payment_status WHERE registration_id = 2;
CALL sp_verify_payment(1);                           -- sudah diproses

CALL sp_add_rating(1, 1, 1, 5, 5, 'Menilai diri sendiri');
CALL sp_add_rating(3, 5, 1, 4, 4, 'Kerja sama baik');
CALL sp_add_rating(3, 5, 1, 4, 4, 'Dobel');
CALL sp_add_rating(3, 4, 1, 4, 4, 'Bukan peserta');

CALL sp_update_event(5, 1, 'Judul Baru', 'Deskripsi', 'Ketentuan');
CALL sp_update_event(2, 2, 'Platinum Cup Pemula 2026', 'Turnamen ganda putra untuk pemula', 'Hanya pemain level pemula');
SELECT event_id, title FROM events WHERE event_id = 2;

CALL sp_create_tournament_event(
    2, 1, 7, 'Mini Cup Minggu', 'Turnamen tunggal putra santai',
    'Sistem gugur satu set', 8, 'Tunggal Putra', 'single_elimination', 500000,
    50000, 40000, 0
);

-- C. Slot dan constraint
INSERT INTO court_schedules (court_id, date, start_time, end_time, status)
SELECT 3, DATE '2026-12-13', make_time(h, 0, 0), make_time(h + 1, 0, 0), 'available'
FROM generate_series(8, 10) AS h;
SELECT schedule_id, court_id, date, start_time, end_time, status FROM court_schedules WHERE court_id = 3 ORDER BY 1;

INSERT INTO court_schedules (court_id, date, start_time, end_time, status)
VALUES (1, '2026-11-14', '20:00', '22:00', 'available');           -- overlap: ditolak
