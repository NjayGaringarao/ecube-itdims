// Access checks may redirect before page rendering.
export const instant = false;
import { SignInForm } from "@/features/app-shell/components/sign-in-form";
import { getActor } from "@/features/app-shell/lib/actor";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const SignInPage = async ({
  searchParams,
}: {
  searchParams: Promise<{ access?: string }>;
}) => {
  if (await getActor()) redirect("/dashboard");

  const { access } = await searchParams;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gradient-to-b from-background/50 to-background/90 p-4">
      {/** Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 font-mono text-4xl font-black uppercase"
      >
        <div className="absolute left-0 top-0 flex h-1/4 w-1/3 items-center justify-center border-r-4 border-b-4 border-primary bg-foreground/10 md:h-1/3" />
        <div className="absolute bottom-0 right-0 flex h-1/4 w-1/3 items-center justify-center border-l-4 border-t-4 border-primary bg-foreground/10" />
      </div>

      {/** Content */}
      <Card className="w-full max-w-lg bg-surface/10 shadow-md backdrop-blur-sm">
        <CardHeader className="border-b border-border">
          <CardTitle className="select-none text-2xl font-black text-primary">
            ECUBE
          </CardTitle>
          <p>IT Device Inventory Management System</p>
        </CardHeader>
        <CardContent>
          {access === "required" && (
            <p role="status" className="mb-4 text-sm">
              Sign in with an active account to continue.
            </p>
          )}
          <SignInForm />
        </CardContent>
      </Card>
    </div>
  );
};

export default function Page(props: {
  searchParams: Promise<{ access?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <p role="status" className="p-4">
          Loading…
        </p>
      }
    >
      <SignInPage {...props} />
    </Suspense>
  );
}
