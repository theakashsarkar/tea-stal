import { redirect } from "react-router"
import { Form, useActionData, useNavigation } from "react-router"
import { Button } from "~/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { sessionStorage, verifyPassword } from "~/lib/auth.server"
import type { Route } from "./+types/login"

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData()
  const password = String(formData.get("password") ?? "")

  if (!verifyPassword(password)) {
    return { error: "Wrong password." } as const
  }

  const session = await sessionStorage.getSession()
  session.set("ok", true)
  return redirect("/", {
    headers: { "Set-Cookie": await sessionStorage.commitSession(session) },
  })
}

export default function Login() {
  const actionData = useActionData<typeof action>()
  const navigation = useNavigation()
  const submitting = navigation.state === "submitting"

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-center text-xl">Tea Stall</CardTitle>
        </CardHeader>
        <CardContent>
          <Form method="post" className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoFocus
                required
              />
              {actionData?.error ? (
                <p className="text-destructive text-sm">{actionData.error}</p>
              ) : null}
            </div>
            <Button
              type="submit"
              className="h-12 w-full text-base"
              disabled={submitting}
            >
              {submitting ? "Checking..." : "Enter"}
            </Button>
          </Form>
        </CardContent>
      </Card>
    </main>
  )
}
