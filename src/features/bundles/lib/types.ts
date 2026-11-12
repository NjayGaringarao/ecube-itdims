export type BundleUser = { id: string; name: string; username: string };
export type BundleDevice = {
  id: string;
  type: string;
  brand: string;
  model: string;
  serial_no: string;
  bundle_id: string | null;
};
export type Bundle = {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
};
export type UserBundle = {
  id: string;
  user_id: string;
  bundle_id: string;
  created_at: string;
};
export type BundleWithRelations = Bundle & {
  users: BundleUser[];
  devices: BundleDevice[];
};
export type BundleDraft = {
  id: string;
  name: string;
  user_ids: string[];
  device_ids: string[];
  error: string;
};
