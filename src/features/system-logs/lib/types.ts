import type { systemLogTypes } from "@/features/system-logs/constant/system-logs";

export type SystemLogType = (typeof systemLogTypes)[number];

export type LogMetadataValue =
  | string
  | number
  | boolean
  | null
  | LogMetadataValue[]
  | { [key: string]: LogMetadataValue };

export type SystemLog = {
  id: string;
  title: string;
  type: SystemLogType;
  metadata: Record<string, LogMetadataValue>;
  created_at: string;
};
