import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";

import * as schema from "./schema";
import * as relations from "./relations";

const sqlite = new Database(process.env.DB_PATH ?? "sqlite.db");

export const db = drizzle(sqlite, {
  schema: { ...schema, ...relations },
});


/*
# بعد از هر تغییر در schema.ts
npx drizzle-kit generate

# اعمال migration روی دیتابیس
npx drizzle-kit migrate / push

# پر کردن دیتابیس
npm run seed
*/