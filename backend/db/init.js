// Creates the database (if missing) and runs schema.sql.
// Usage: npm run db:init
import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env;

let conn;
try {
  conn = await mysql.createConnection({
    host: DB_HOST,
    port: Number(DB_PORT) || 3306,
    user: DB_USER,
    password: DB_PASSWORD,
    multipleStatements: true,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
  });
} catch (err) {
  console.error(`Could not connect to MySQL as "${DB_USER}": ${err.message}`);
  console.error('Check DB_USER / DB_PASSWORD in backend/.env');
  process.exit(1);
}

try {
  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await conn.query(`USE \`${DB_NAME}\``);
  const schema = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');
  await conn.query(schema);
  console.log(`Database "${DB_NAME}" is ready.`);
} catch (err) {
  console.error('DB init failed:', err.message);
  process.exitCode = 1;
} finally {
  await conn.end();
}
