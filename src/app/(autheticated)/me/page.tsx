import { MeProvider } from "@/features/me/context/me-provider";
import { MeWorkspace } from "@/features/me/components/me-workspace";

export default function MePage() {
  return (
    <MeProvider>
      <MeWorkspace />
    </MeProvider>
  );
}
