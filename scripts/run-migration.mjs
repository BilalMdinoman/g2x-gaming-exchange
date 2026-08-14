// Runs a SQL file against Supabase via the Management API.
// Usage: node scripts/run-migration.mjs <path-to-sql>
import { readFileSync } from "node:fs";

const REF = process.env.SUPABASE_REF;
const TOKEN = process.env.SUPABASE_PAT;
const file = process.argv[2];

if (!REF || !TOKEN || !file) {
  console.error("Missing SUPABASE_REF, SUPABASE_PAT, or file arg");
  process.exit(2);
}

const query = readFileSync(file, "utf8");

const res = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${TOKEN}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ query }),
});

const text = await res.text();
console.log(`HTTP ${res.status}`);
console.log(text.slice(0, 1500));
process.exit(res.ok ? 0 : 1);
