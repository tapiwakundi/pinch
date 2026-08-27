import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL: window.location.origin,
});

export const { useSession, signIn, signOut } = authClient;

export async function logOut() {
  await signOut();
  window.location.href = "/login";
}
