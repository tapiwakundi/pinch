import { config } from "dotenv";
import { resolve } from "node:path";

const envPath = resolve(import.meta.dirname, "../../../.env");
config({ path: envPath, override: true });
