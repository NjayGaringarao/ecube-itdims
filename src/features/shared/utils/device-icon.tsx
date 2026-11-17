import { Armchair, Headphones, Keyboard, Monitor, Mouse, PlugZap, RobotArm, Router, Webcam, Network, Shield, Server, type LucideProps } from "lucide-react";
import { cn } from "@/utils/style";

const deviceIcons = {
  MACHINE: Monitor, MOUSE: Mouse, KEYBOARD: Keyboard, HEADSET: Headphones,
  WEBCAM: Webcam, CHAIR: Armchair, ROUTER: Router, SWITCH: Network,
  FIREWALL: Shield, LOAD_BALANCER: Server, NETWORK_CABINET: Server,
  PSU: PlugZap,
};

type DeviceIconProps = LucideProps & { type: string };

export function DeviceIcon({ type, className, ...props }: DeviceIconProps) {
  const Icon = deviceIcons[type.toUpperCase().replace(/ /g, "_") as keyof typeof deviceIcons] ?? RobotArm;
  return <Icon className={cn("size-6 text-background", className)} {...props} />;
}
