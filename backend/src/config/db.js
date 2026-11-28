import mysql from 'mysql2/promise';

// A pool reuses connections instead of opening a new one per request.
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  charset: 'utf8mb4', // needed for Hindi (Devanagari) text
  waitForConnections: true,
  connectionLimit: 10,
  // Cloud MySQL providers (Aiven, TiDB, etc.) usually require SSL
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
});

export default pool;
