import BundlesManagement from "@/features/bundles/components/bundles-management";
import { BundlesProvider } from "@/features/bundles/context/bundles-provider";

export default function BundlesPage() {
  return (
    <BundlesProvider>
      <BundlesManagement />
    </BundlesProvider>
  );
}
