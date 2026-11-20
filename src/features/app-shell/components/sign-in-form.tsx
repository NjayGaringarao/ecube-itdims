"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signIn } from "../actions/auth";
import { Label } from "@/components/ui/label";

export function SignInForm() {
  const [state, action, pending] = useActionState(signIn, { error: "" });

  return (
    <form action={action} className="flex flex-col gap-4">
      <Label className="-mb-2">Username</Label>
      <Input
        name="username"
        aria-label="Username"
        autoComplete="username"
        required
        placeholder="ndelacruz"
      />
      <Label className="-mb-2">Password</Label>
      <Input
        name="password"
        aria-label="Password"
        autoComplete="current-password"
        required
        type="password"
        placeholder="p@ssw0rd1234"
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
        className="text-lg self-end w-full md:w-1/2 mt-3"
      >
        {pending ? "Signing in…" : "Sign In"}
      </Button>
    </form>
  );
}
