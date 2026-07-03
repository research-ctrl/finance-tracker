// Runs one or more .sql files against the Supabase Postgres database.
// Credentials come from environment (PGHOST/PGPORT/PGUSER/PGPASSWORD/PGDATABASE),
// loaded via `node --env-file=.env`. The password is never printed.
//
//   node --env-file=.env scripts/push-db.mjs supabase/schema.sql supabase/seed.sql
import { readFileSync } from 'node:fs';
import pg from 'pg';

const { Client } = pg;

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('usage: node --env-file=.env scripts/push-db.mjs <file.sql> ...');
  process.exit(1);
}

const client = new Client({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT || 5432),
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE || 'postgres',
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 20000,
});

try {
  await client.connect();
  console.log('Connected to', process.env.PGHOST, 'as', process.env.PGUSER);
  for (const f of files) {
    const sql = readFileSync(f, 'utf8');
    process.stdout.write(`Running ${f} (${sql.length} chars)... `);
    await client.query(sql);
    console.log('ok');
  }
  const r = await client.query(
    `select
       (select count(*) from categories)  as categories,
       (select count(*) from vendors)     as vendors,
       (select count(*) from line_items)  as line_items,
       (select count(*) from edit_logs)   as edit_logs,
       (select coalesce(sum(amount_inr),0) from line_items where include_in_total) as future_cash`,
  );
  console.log('Verify:', r.rows[0]);
} catch (e) {
  console.error('ERROR:', e.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
