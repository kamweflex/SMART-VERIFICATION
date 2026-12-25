import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const sslMode = (process.env['SQL_SSL'] || '').trim().toLowerCase();
    const useSsl = sslMode === 'true' || sslMode === '1' || sslMode === 'require';
    global._postgresPool = new Pool({
      host: process.env['SQL_HOST'],
      port: process.env['SQL_PORT'] ? Number(process.env['SQL_PORT']) : undefined,
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      ssl: useSsl ? { rejectUnauthorized: true } : undefined,
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err.message);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export { pool };
export const db = drizzle(pool, { schema });
