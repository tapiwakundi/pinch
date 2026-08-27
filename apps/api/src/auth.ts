import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { schema } from "@pinch/db";
import { db } from "./db.js";

const webOrigin = process.env.WEB_ORIGIN ?? "http://localhost:5173";

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL ?? webOrigin,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [webOrigin],
  logger: {
    level: "debug",
  },
  onAPIError: {
    onError(error) {
      console.error("Better Auth error:", error);
    },
  },
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    },
  },
});
