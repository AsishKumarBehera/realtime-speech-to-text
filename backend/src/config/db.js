import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { connectionOptions } from './dbOptions.js';

// A pool reuses connections instead of opening a new one per request.
const pool = mysql.createPool({
  ...connectionOptions(),
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  enableKeepAlive: true, // cloud databases drop idle connections
});

/**
 * Creates the tables if they don't exist yet (safe to run on every start).
 * This means a fresh cloud database needs no manual setup.
 */
export async function ensureSchema() {
  const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../db/schema.sql');
  const sql = await fs.readFile(file, 'utf8');
  for (const statement of sql.split(';').map((s) => s.trim()).filter(Boolean)) {
    await pool.query(statement);
  }
}

export default pool;
