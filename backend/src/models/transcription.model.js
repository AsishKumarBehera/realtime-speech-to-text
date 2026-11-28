import pool from '../config/db.js';

// All SQL lives here. `?` placeholders prevent SQL injection.

export async function findAll({ search = '', limit = 50, offset = 0 } = {}) {
  const like = `%${search}%`;
  const [rows] = await pool.query(
    `SELECT * FROM transcriptions
     WHERE title LIKE ? OR text LIKE ?
     ORDER BY created_at DESC
     LIMIT ? OFFSET ?`,
    [like, like, limit, offset]
  );
  return rows;
}

export async function findById(id) {
  const [rows] = await pool.query('SELECT * FROM transcriptions WHERE id = ?', [id]);
  return rows[0] || null;
}

export async function create({ title, text, language, duration_sec }) {
  const [result] = await pool.query(
    `INSERT INTO transcriptions (title, text, language, duration_sec)
     VALUES (?, ?, ?, ?)`,
    [title || 'Untitled', text, language || 'hi-en', duration_sec || 0]
  );
  return findById(result.insertId);
}

export async function update(id, { title, text, language }) {
  // COALESCE keeps the old value when a field is not sent
  const [result] = await pool.query(
    `UPDATE transcriptions
     SET title = COALESCE(?, title),
         text = COALESCE(?, text),
         language = COALESCE(?, language)
     WHERE id = ?`,
    [title ?? null, text ?? null, language ?? null, id]
  );
  return result.affectedRows ? findById(id) : null;
}

export async function remove(id) {
  const [result] = await pool.query('DELETE FROM transcriptions WHERE id = ?', [id]);
  return result.affectedRows > 0;
}
