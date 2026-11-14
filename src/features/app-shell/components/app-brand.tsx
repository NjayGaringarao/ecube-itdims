import Image from "next/image";
import Link from "next/link";

export function AppBrand() {
  return (
    <Link
      href="https://ecubebpo.solutions/"
      target="_blank"
      rel="noopener noreferrer"
      className="flex min-w-0 items-center gap-2 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label="eCube Official Website"
    >
      <Image
        alt="eCube Solutions"
        src="/ecube.png"
        width={128}
        height={128}
        className="size-10 shrink-0"
        loading="eager"
      />
      <div className="min-w-0">
        <p className="-mb-1 font-mono text-xl font-black text-primary">ECUBE</p>
        <p className="hidden truncate text-sm text-muted-foreground sm:block">
          IT Device Inventory Management System
        </p>
      </div>
    </Link>
  );
}
