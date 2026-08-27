import type { auth } from "./auth.js";

export type SessionUser = typeof auth.$Infer.Session.user;

declare global {
  namespace Express {
    interface Request {
      user?: SessionUser;
    }
  }
}
