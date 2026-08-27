import "./load-env.js";
import { createDb, type Database } from "@pinch/db";

const url = process.env.DATABASE_URL;

if (!url) {
  throw new Error("DATABASE_URL is required");
}

export const db: Database = createDb(url);
