// Connection settings shared by the app pool and `npm run db:init`.
//
// Cloud MySQL needs TLS:
//   DB_SSL=true                    → verify the server with the system CA list (TiDB Cloud, PlanetScale…)
//   DB_SSL=true + DB_SSL_CA=<PEM>  → verify with the provider's own CA certificate (Aiven)
export function sslOptions() {
  if (process.env.DB_SSL !== 'true') return undefined;
  // Some dashboards store multi-line values with literal "\n" — turn them back into newlines
  const ca = process.env.DB_SSL_CA?.replace(/\\n/g, '\n').trim();
  return ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: true };
}

export function connectionOptions() {
  return {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    charset: 'utf8mb4', // needed for Hindi (Devanagari) text
    ssl: sslOptions(),
  };
}
