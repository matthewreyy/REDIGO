// Maps PostgreSQL RAISE EXCEPTION (P0001) and integrity constraint errors to appropriate HTTP status codes

function mapUniqueViolation(err) {
  const constraint = String(err.constraint || '').toLowerCase();
  if (constraint.includes('users_email')) {
    return 'Alamat email tersebut sudah digunakan oleh akun lain.';
  }
  if (constraint.includes('courts_gor_id_court_number')) {
    return 'Nomor lapangan tersebut sudah terdaftar di GOR ini.';
  }
  if (constraint.includes('uq_active_registration')) {
    return 'Anda sudah terdaftar aktif pada kegiatan ini.';
  }
  if (constraint.includes('uq_pending_host_request')) {
    return 'Pengajuan role Host Anda masih menunggu konfirmasi Admin.';
  }
  if (constraint.includes('level_ratings')) {
    return 'Anda sudah memberikan rating untuk pemain ini pada kegiatan tersebut.';
  }
  if (constraint.includes('court_schedules')) {
    return 'Jadwal lapangan pada tanggal dan jam mulai tersebut sudah ada.';
  }
  return err.detail || err.message || 'Data duplikat terdeteksi.';
}

function mapCheckViolation(err) {
  const constraint = String(err.constraint || '').toLowerCase();
  const message = String(err.message || '').toLowerCase();
  if (constraint.includes('end_time') || message.includes('end_time')) {
    return 'Jam selesai harus lebih besar daripada jam mulai.';
  }
  if (constraint.includes('hourly_price') || message.includes('hourly_price')) {
    return 'Tarif per jam tidak boleh negatif.';
  }
  if (constraint.includes('event_id') || message.includes('event_id')) {
    return 'Slot yang terhubung ke event harus berstatus booked.';
  }
  if (constraint.includes('skill_score') || constraint.includes('sportsmanship')) {
    return 'Skor skill dan sportivitas harus berada di antara 1 sampai 5.';
  }
  if (constraint.includes('rater_id')) {
    return 'Tidak boleh menilai diri sendiri.';
  }
  return err.message || 'Data tidak memenuhi aturan validasi database.';
}

function handlePgError(err, res, fallbackMessage = 'Terjadi kesalahan pada server.') {
  if (err && typeof err.code === 'string') {
    if (err.code === 'P0001') {
      const msg = String(err.message || fallbackMessage);
      const lower = msg.toLowerCase();
      if (lower.includes('bertabrakan') || lower.includes('bentrok')) {
        return res.status(409).json({ error: msg });
      }
      if (
        lower.includes('hanya pembuat') ||
        lower.includes('bukan host') ||
        lower.includes('tidak berhak')
      ) {
        return res.status(403).json({ error: msg });
      }
      if (lower.includes('tidak ditemukan')) {
        return res.status(404).json({ error: msg });
      }
      return res.status(400).json({ error: msg });
    }

    if (err.code === '23505') {
      return res.status(409).json({ error: mapUniqueViolation(err) });
    }

    if (err.code === '23514') {
      return res.status(400).json({ error: mapCheckViolation(err) });
    }

    if (err.code === '23503') {
      return res.status(400).json({
        error: 'Referensi data terkait tidak ditemukan atau masih digunakan.',
      });
    }

    if (err.code === '23502' || err.code === '22P02') {
      return res.status(400).json({
        error: err.message || 'Format atau kelengkapan data tidak valid.',
      });
    }
  }

  console.error('[Backend Error]', err);
  return res.status(500).json({
    error: err?.message || fallbackMessage,
  });
}

module.exports = {
  handlePgError,
};
