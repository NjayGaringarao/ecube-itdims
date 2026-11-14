"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signIn } from "../actions/auth";

export function SignInForm() {
  const [state, action, pending] = useActionState(signIn, { error: "" });

  return (
    <form action={action} className="flex flex-col gap-4">
      <Input
        name="username"
        aria-label="Username"
        autoComplete="username"
        required
        className="h-12 p-4 text-lg"
        placeholder="username"
      />
      <Input
        name="password"
        aria-label="Password"
        autoComplete="current-password"
        required
        type="password"
        className="h-12 p-4 text-lg"
        placeholder="password"
      />
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button
        disabled={pending}
        type="submit"
        size="lg"
        className="text-lg self-end sm:w-1/2"
      >
        {pending ? "Signing in…" : "Sign In"}
      </Button>
    </form>
  );
}
