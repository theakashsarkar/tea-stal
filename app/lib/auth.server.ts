import { createHash } from "node:crypto"
import { timingSafeEqual } from "node:crypto"
import { redirect } from "react-router"
import { createCookieSessionStorage } from "react-router"

export const sessionStorage = createCookieSessionStorage({
  cookie: {
    name: "__session",
    secrets: [process.env.SESSION_SECRET!],
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  },
})

export async function requireAuth(request: Request) {
  const session = await sessionStorage.getSession(request.headers.get("Cookie"))
  if (!session.has("ok")) {
    throw redirect("/login")
  }
  return session
}

export function verifyPassword(input: string): boolean {
  const expected = process.env.APP_PASSWORD
  if (!expected) return false
  const given = createHash("sha256").update(input).digest()
  const wanted = createHash("sha256").update(expected).digest()
  return timingSafeEqual(given, wanted)
}
