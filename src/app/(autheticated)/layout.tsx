import { Button } from "@/components/ui/button"
import { LayoutGrid, LogOut } from "lucide-react"
import Image from "next/image"


const AuthenticatedLayout = ({ children }: LayoutProps<"/">) => {
  return (
    <div className="h-full min-h-128 overflow-hidden bg-background flex flex-col">
      
      {/** App Shell */}
      <div className="h-16 px-6 bg-surface shadow flex flex-row items-center justify-between">
        {/** Logo */}
        <div className="flex flex-row items-center gap-2">
          
          <Image
            alt="logo"
            src="/ecube.png"
            width={128}
            height={128}
            className="w-10 h-10"
          />
          <div className="flex flex-col">
          <h1 className="text-xl font-mono font-black -mb-1 text-primary">ECUBE</h1>
          <p className="text-sm text-muted-foreground">IT Device Inventory Management System</p>

          </div>
        </div>

        {/** Options */}
        <div className="flex flex-row gap-4 items-center">
          <Button variant="outline" size="lg">
            <LayoutGrid className="size-6" />
          </Button>

          <Button variant="outline" size="lg">
            <LogOut className="size-6" />
          </Button>
        </div>
      </div>
      <div className="h-full flex flex-col overflow-hidden">{children}</div>
    </div>
  )
}

export default AuthenticatedLayout
