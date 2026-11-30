import { execSync } from "node:child_process";
import pg from "pg";

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgres://postgres:postgres@localhost:5433/tea_stall_test";

export default async function () {
  // Create the throwaway test database if it doesn't exist yet.
  const adminUrl = TEST_DATABASE_URL.replace(/\/[^/]+$/, "/postgres");
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  const result = await client.query(
    "SELECT 1 FROM pg_database WHERE datname = 'tea_stall_test'",
  );
  if (result.rowCount === 0) {
    await client.query("CREATE DATABASE tea_stall_test");
  }
  await client.end();

  // Apply the current schema (throwaway DB - force push is fine here).
  execSync(`npx drizzle-kit push --force`, {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
  });
}
