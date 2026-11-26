import type {
  SystemLogCategory,
  SystemLogType,
} from "@/features/system-logs/constant/system-logs";

export type { SystemLogCategory, SystemLogType };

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
