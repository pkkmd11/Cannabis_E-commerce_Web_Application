import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '@shared/schema';
import { env, resolveDatabaseUrl } from './config';
import { sql as drizzleSql } from 'drizzle-orm';

const databaseUrl = resolveDatabaseUrl();

if (env.NEW_PG_DATABASE_URL?.trim()) {
  console.log('✓ Using New Supabase PostgreSQL database');
} else {
  console.log('Using Replit PostgreSQL database (fallback)');
}

// Create postgres connection
const sql = postgres(databaseUrl, { prepare: false });

// Create drizzle database instance
export const db = drizzle(sql, { schema });

export async function checkDatabaseReady(): Promise<void> {
  await db.execute(drizzleSql`select 1`);
}
