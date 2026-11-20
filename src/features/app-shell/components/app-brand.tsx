import Image from "next/image";
import React from "react";

const AppBrand = () => {
  return (
    <div className="w-full py-4 flex flex-col gap-2 border-b border-border">
      <div className="flex items-end gap-1">
        <Image src="/ecube.png" alt="eCube" width={60} height={60} />
        <div>
          <p className="text-xl font-semibold text-primary">ECUBE</p>
          <p
            className="text-[12px] text-muted-foreground"
            style={{ lineHeight: "1.2" }}
          >
            IT Devices Inventory Management System
          </p>
        </div>
      </div>
      <p className="text-[9px] text-muted-foreground/50" >Made by NJ Garingarao For Ecube BPO Solutions</p>
    </div>
  );
};

export default AppBrand;
