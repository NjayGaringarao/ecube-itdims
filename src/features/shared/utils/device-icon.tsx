import { Armchair, Headphones, Keyboard, Monitor, Mouse, RobotArm, Router, Webcam, type LucideProps } from "lucide-react";
import { cn } from "@/utils/style";

const deviceIcons = {
  Machine: Monitor,
  Mouse,
  Keyboard,
  Headset: Headphones,
  Webcam,
  Chair: Armchair,
  "Network Device": Router,
  Other: RobotArm,
};

type DeviceIconProps = LucideProps & { type: string };

export function DeviceIcon({ type, className, ...props }: DeviceIconProps) {
  const Icon = deviceIcons[type as keyof typeof deviceIcons] ?? RobotArm;
  return <Icon className={cn("size-6 text-background", className)} {...props} />;
}
