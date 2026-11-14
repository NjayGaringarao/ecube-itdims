import { MeForm } from "./me-form";
import { MePasswordForm } from "./me-password-form";

export function MeWorkspace() {
  return (
    <main className="flex min-h-0 flex-1 flex-col items-center gap-6 overflow-y-auto p-4 md:p-6">
      <div className="flex flex-1 flex-col gap-6 w-full lg:max-w-4xl">
        <MeForm />
        <MePasswordForm />
      </div>
    </main>
  );
}
