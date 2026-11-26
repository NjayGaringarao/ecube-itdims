export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      borrow: {
        Row: {
          id: string;
          receiving_bundle_id: string;
          source_bundle_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          receiving_bundle_id: string;
          source_bundle_id?: string | null;
        };
        Update: {
          id?: string;
          receiving_bundle_id?: string;
          source_bundle_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "borrow_receiving_bundle_id_fkey";
            columns: ["receiving_bundle_id"];
            isOneToOne: false;
            referencedRelation: "bundle";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "borrow_source_bundle_id_fkey";
            columns: ["source_bundle_id"];
            isOneToOne: false;
            referencedRelation: "bundle";
            referencedColumns: ["id"];
          },
        ];
      };
      bundle: {
        Row: {
          created_at: string;
          deployment_id: string | null;
          id: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          deployment_id?: string | null;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          deployment_id?: string | null;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bundle_deployment_fk";
            columns: ["deployment_id"];
            isOneToOne: true;
            referencedRelation: "deployment";
            referencedColumns: ["id"];
          },
        ];
      };
      deployment: {
        Row: {
          coordinate_x: number;
          coordinate_y: number;
          id: string;
          name: string;
          room_id: string;
          type: Database["public"]["Enums"]["deployment_type_enum"];
        };
        ComputedFields: never;
        Insert: {
          coordinate_x: number;
          coordinate_y: number;
          id?: string;
          name: string;
          room_id: string;
          type: Database["public"]["Enums"]["deployment_type_enum"];
        };
        Update: {
          coordinate_x?: number;
          coordinate_y?: number;
          id?: string;
          name?: string;
          room_id?: string;
          type?: Database["public"]["Enums"]["deployment_type_enum"];
        };
        Relationships: [
          {
            foreignKeyName: "deployment_room_fk";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "room";
            referencedColumns: ["id"];
          },
        ];
      };
      device: {
        Row: {
          brand: string | null;
          bundle_id: string | null;
          condition: Database["public"]["Enums"]["device_condition_enum"];
          id: string;
          model: string | null;
          serial_no: string | null;
          status: Database["public"]["Enums"]["device_status_enum"];
          type: Database["public"]["Enums"]["device_type_enum"];
        };
        ComputedFields: never;
        Insert: {
          brand?: string | null;
          bundle_id?: string | null;
          condition: Database["public"]["Enums"]["device_condition_enum"];
          id: string;
          model?: string | null;
          serial_no?: string | null;
          status?: Database["public"]["Enums"]["device_status_enum"];
          type: Database["public"]["Enums"]["device_type_enum"];
        };
        Update: {
          brand?: string | null;
          bundle_id?: string | null;
          condition?: Database["public"]["Enums"]["device_condition_enum"];
          id?: string;
          model?: string | null;
          serial_no?: string | null;
          status?: Database["public"]["Enums"]["device_status_enum"];
          type?: Database["public"]["Enums"]["device_type_enum"];
        };
        Relationships: [
          {
            foreignKeyName: "device_bundle_fk";
            columns: ["bundle_id"];
            isOneToOne: false;
            referencedRelation: "bundle";
            referencedColumns: ["id"];
          },
        ];
      };
      device_borrow: {
        Row: {
          borrow_id: string;
          created_at: string;
          device_id: string;
          id: string;
          request_id: string;
          resolved_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          borrow_id: string;
          created_at?: string;
          device_id: string;
          id?: string;
          request_id: string;
          resolved_at?: string | null;
        };
        Update: {
          borrow_id?: string;
          created_at?: string;
          device_id?: string;
          id?: string;
          request_id?: string;
          resolved_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "device_borrow_borrow_fk";
            columns: ["borrow_id"];
            isOneToOne: false;
            referencedRelation: "borrow";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "device_borrow_device_fk";
            columns: ["device_id"];
            isOneToOne: false;
            referencedRelation: "device";
            referencedColumns: ["id"];
          },
        ];
      };
      file: {
        Row: {
          bucket: string;
          created_at: string;
          id: string;
          mime_type: string;
          original_name: string;
          path: string;
          size_bytes: number;
          uploaded_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          bucket: string;
          created_at?: string;
          id?: string;
          mime_type: string;
          original_name: string;
          path: string;
          size_bytes: number;
          uploaded_by?: string | null;
        };
        Update: {
          bucket?: string;
          created_at?: string;
          id?: string;
          mime_type?: string;
          original_name?: string;
          path?: string;
          size_bytes?: number;
          uploaded_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "file_uploader_fk";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "user";
            referencedColumns: ["id"];
          },
        ];
      };
      room: {
        Row: {
          id: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          name: string;
        };
        Update: {
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      sticker_print_candidate: {
        Row: {
          added_by: string;
          copies: number;
          created_at: string;
          device_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          added_by: string;
          copies?: number;
          created_at?: string;
          device_id: string;
          updated_at?: string;
        };
        Update: {
          added_by?: string;
          copies?: number;
          created_at?: string;
          device_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sticker_print_candidate_added_by_fk";
            columns: ["added_by"];
            isOneToOne: false;
            referencedRelation: "user";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sticker_print_candidate_device_fk";
            columns: ["device_id"];
            isOneToOne: true;
            referencedRelation: "device";
            referencedColumns: ["id"];
          },
        ];
      };
      system_log: {
        Row: {
          created_at: string;
          id: string;
          metadata: NonNullable<Json>;
          title: string;
          type: Database["public"]["Enums"]["system_log_type_enum"];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          metadata?: NonNullable<Json>;
          title: string;
          type: Database["public"]["Enums"]["system_log_type_enum"];
        };
        Update: {
          created_at?: string;
          id?: string;
          metadata?: NonNullable<Json>;
          title?: string;
          type?: Database["public"]["Enums"]["system_log_type_enum"];
        };
        Relationships: [];
      };
      user: {
        Row: {
          auth_id: string;
          id: string;
          name: string;
          picture_file_id: string | null;
          role: Database["public"]["Enums"]["role_enum"];
          status: Database["public"]["Enums"]["user_status_enum"];
        };
        ComputedFields: never;
        Insert: {
          auth_id: string;
          id: string;
          name: string;
          picture_file_id?: string | null;
          role: Database["public"]["Enums"]["role_enum"];
          status?: Database["public"]["Enums"]["user_status_enum"];
        };
        Update: {
          auth_id?: string;
          id?: string;
          name?: string;
          picture_file_id?: string | null;
          role?: Database["public"]["Enums"]["role_enum"];
          status?: Database["public"]["Enums"]["user_status_enum"];
        };
        Relationships: [
          {
            foreignKeyName: "user_picture_fk";
            columns: ["picture_file_id"];
            isOneToOne: false;
            referencedRelation: "file";
            referencedColumns: ["id"];
          },
        ];
      };
      user_bundle: {
        Row: {
          bundle_id: string;
          created_at: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          bundle_id: string;
          created_at?: string;
          id?: string;
          user_id: string;
        };
        Update: {
          bundle_id?: string;
          created_at?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_bundle_bundle_fk";
            columns: ["bundle_id"];
            isOneToOne: false;
            referencedRelation: "bundle";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_bundle_user_fk";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      add_print_candidates: { Args: { p_actor: string; p_devices: string[] }; Returns: Json };
      available_device_counts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          count: number;
          type: Database["public"]["Enums"]["device_type_enum"];
        }[];
      };
      begin_me_credentials: {
        Args: {
          p_actor: string;
          p_auth: string;
          p_email?: string;
          p_kind: string;
          p_operation: string;
        };
        Returns: string;
      };
      bundle_workspace: {
        Args: {
          p_actor: string;
          p_after?: string;
          p_filter?: string;
          p_limit?: number;
          p_query?: string;
          p_selected?: string;
        };
        Returns: Json;
      };
      claim_file_cleanup: { Args: { p_owner?: string }; Returns: Json };
      clear_print_candidates: { Args: { p_actor: string }; Returns: number };
      confirm_sticker_print: {
        Args: { p_actor: string; p_batch: string; p_items: Json };
        Returns: undefined;
      };
      create_borrow: {
        Args: {
          p_actor: string;
          p_devices: string[];
          p_id: string;
          p_receiving: string;
          p_source?: string;
        };
        Returns: string;
      };
      create_device: { Args: { p_actor: string; p_values: Json }; Returns: undefined };
      create_profile: {
        Args: { p_actor: string; p_auth: string; p_operation: string; p_values: Json };
        Returns: undefined;
      };
      delete_bundle: { Args: { p_actor: string; p_values: Json }; Returns: string };
      delete_device: {
        Args: { p_actor: string; p_id: string; p_original: Json };
        Returns: undefined;
      };
      edit_placement: { Args: { p_actor: string; p_values: Json }; Returns: string };
      export_bundles: {
        Args: { p_actor: string; p_filter?: string; p_limit?: number; p_query?: string };
        Returns: Json;
      };
      export_devices: {
        Args: {
          p_actor: string;
          p_availability?: string;
          p_limit?: number;
          p_query?: string;
          p_status?: Database["public"]["Enums"]["device_status_enum"];
          p_type?: Database["public"]["Enums"]["device_type_enum"];
        };
        Returns: Json;
      };
      export_system_logs: {
        Args: {
          p_end?: string;
          p_limit?: number;
          p_query?: string;
          p_sort?: string;
          p_start?: string;
          p_types?: Database["public"]["Enums"]["system_log_type_enum"][];
        };
        Returns: Json;
      };
      finish_file_cleanup: {
        Args: { p_deleted: boolean; p_id: string; p_token: string };
        Returns: undefined;
      };
      finish_me_credentials: {
        Args: { p_actor: string; p_auth: string; p_operation: string; p_state: string };
        Returns: undefined;
      };
      get_file_upload: {
        Args: { p_actor: string; p_auth: string; p_id: string; p_managed?: boolean };
        Returns: Json;
      };
      get_my_bundle_room_map: { Args: { p_bundle_id: string }; Returns: Json };
      list_borrowable_devices: { Args: { p_source?: string }; Returns: Json };
      list_devices: {
        Args: {
          p_after?: string;
          p_availability?: string;
          p_limit?: number;
          p_query?: string;
          p_status?: Database["public"]["Enums"]["device_status_enum"];
          p_type?: Database["public"]["Enums"]["device_type_enum"];
        };
        Returns: {
          brand: string;
          bundle_id: string;
          bundle_name: string;
          condition: Database["public"]["Enums"]["device_condition_enum"];
          id: string;
          model: string;
          serial_no: string;
          status: Database["public"]["Enums"]["device_status_enum"];
          type: Database["public"]["Enums"]["device_type_enum"];
        }[];
      };
      list_my_bundles: {
        Args: { p_after?: string; p_limit?: number };
        Returns: {
          borrowed_in: Json;
          borrowed_out: Json;
          deployment: Json;
          devices: Json;
          id: string;
          name: string;
        }[];
      };
      list_print_candidates: {
        Args: { p_actor: string; p_limit?: number; p_offset?: number; p_query?: string };
        Returns: Json;
      };
      list_system_logs: {
        Args: {
          p_after_at?: string;
          p_after_id?: string;
          p_limit?: number;
          p_query?: string;
          p_sort?: string;
          p_types?: Database["public"]["Enums"]["system_log_type_enum"][];
        };
        Returns: {
          created_at: string;
          id: string;
          metadata: NonNullable<Json>;
          title: string;
          type: Database["public"]["Enums"]["system_log_type_enum"];
        }[];
        SetofOptions: {
          from: "*";
          to: "system_log";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      list_users: {
        Args: {
          p_after?: string;
          p_id?: string;
          p_limit?: number;
          p_query?: string;
          p_role?: Database["public"]["Enums"]["role_enum"];
          p_status?: Database["public"]["Enums"]["user_status_enum"];
        };
        Returns: {
          id: string;
          name: string;
          picture_file_id: string;
          role: Database["public"]["Enums"]["role_enum"];
          status: Database["public"]["Enums"]["user_status_enum"];
          username: string;
        }[];
      };
      log_credentials: {
        Args: { p_actor: string; p_id: string; p_kind: string; p_operation: string };
        Returns: undefined;
      };
      move_deployment: { Args: { p_actor: string; p_values: Json }; Returns: string };
      place_bundle: { Args: { p_actor: string; p_values: Json }; Returns: string };
      prepare_file_upload: {
        Args: {
          p_actor: string;
          p_auth: string;
          p_bucket: string;
          p_extension: string;
          p_mime: string;
          p_name: string;
          p_size: number;
          p_target?: string;
        };
        Returns: Json;
      };
      provision_user: {
        Args: { p_auth: string; p_source: string; p_values: Json };
        Returns: undefined;
      };
      record_application_backup: { Args: { p_counts: Json; p_omitted: Json }; Returns: undefined };
      record_inventory_export: {
        Args: {
          p_entity: string;
          p_filters: Json;
          p_record_count: number;
          p_search_applied: boolean;
        };
        Returns: undefined;
      };
      record_system_logs_export: {
        Args: {
          p_category: string;
          p_end?: string;
          p_record_count: number;
          p_search_applied: boolean;
          p_sort: string;
          p_start?: string;
        };
        Returns: undefined;
      };
      recover_user_provision: { Args: { p_actor: string; p_operation: string }; Returns: string };
      remove_bundle_deployment: { Args: { p_actor: string; p_values: Json }; Returns: string };
      remove_print_candidates: {
        Args: { p_actor: string; p_devices: string[] };
        Returns: string[];
      };
      replace_user_picture: {
        Args: {
          p_actor: string;
          p_auth: string;
          p_operation: string;
          p_original?: string;
          p_target: string;
          p_upload: string;
          p_verified: Json;
        };
        Returns: string;
      };
      resolve_borrow: { Args: { p_actor: string; p_id: string }; Returns: string };
      restore_application: {
        Args: {
          p_bundles: Json;
          p_deployments: Json;
          p_devices: Json;
          p_package_fingerprint: string;
          p_rooms: Json;
          p_users: Json;
        };
        Returns: Json;
      };
      save_bundle: { Args: { p_actor: string; p_values: Json }; Returns: string };
      save_me_profile: {
        Args: {
          p_actor: string;
          p_auth: string;
          p_intent: string;
          p_name: string;
          p_operation?: string;
          p_original: Json;
          p_upload?: string;
          p_verified?: Json;
        };
        Returns: undefined;
      };
      search_active_borrow: { Args: Record<PropertyKey, never>; Returns: Json };
      search_bundles: {
        Args: {
          p_include_unallocated: boolean;
          p_query: string;
          p_require_eligible_devices: boolean;
        };
        Returns: Json;
      };
      set_file_upload_expiry: {
        Args: {
          p_actor: string;
          p_auth: string;
          p_expires: string;
          p_id: string;
          p_managed?: boolean;
        };
        Returns: undefined;
      };
      swap_deployments: { Args: { p_actor: string; p_values: Json }; Returns: string };
      update_device: {
        Args: { p_actor: string; p_id: string; p_original: Json; p_values: Json };
        Returns: undefined;
      };
      update_print_candidate_copies: {
        Args: { p_actor: string; p_copies: number; p_device: string };
        Returns: undefined;
      };
      update_profile: {
        Args: {
          p_actor: string;
          p_id: string;
          p_operation: string;
          p_original: Json;
          p_values: Json;
        };
        Returns: undefined;
      };
    };
    Enums: {
      deployment_type_enum: "WORKSTATION" | "NETWORK";
      device_condition_enum: "NEW" | "GOOD" | "FAIR" | "POOR";
      device_status_enum: "INVENTORY" | "FOR_DISPOSAL" | "DISPOSED";
      device_type_enum:
        | "MACHINE"
        | "KEYBOARD"
        | "MOUSE"
        | "HEADSET"
        | "WEBCAM"
        | "ROUTER"
        | "SWITCH"
        | "FIREWALL"
        | "LOAD_BALANCER"
        | "CHAIR"
        | "NETWORK_CABINET"
        | "PSU";
      role_enum: "EXECUTIVE" | "TL" | "IT" | "AGENT";
      system_log_type_enum:
        | "USER_CREATED"
        | "USER_UPDATED"
        | "USER_DISABLED"
        | "DEVICE_CREATED"
        | "DEVICE_UPDATED"
        | "DEVICE_DELETED"
        | "BORROW_CREATED"
        | "BORROW_RESOLVED"
        | "DEVICE_STATUS_CHANGED"
        | "BUNDLE_CREATED"
        | "BUNDLE_UPDATED"
        | "BUNDLE_DELETED"
        | "DEPLOYMENT_CREATED"
        | "DEPLOYMENT_UPDATED"
        | "DEPLOYMENT_DELETED"
        | "STICKER_BATCH_PRINTED"
        | "SYSTEM_LOGS_EXPORTED"
        | "DEVICES_EXPORTED"
        | "BUNDLES_EXPORTED"
        | "APPLICATION_BACKED_UP"
        | "SYSTEM_RESTORED";
      user_status_enum: "ACTIVE" | "INACTIVE";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      deployment_type_enum: ["WORKSTATION", "NETWORK"],
      device_condition_enum: ["NEW", "GOOD", "FAIR", "POOR"],
      device_status_enum: ["INVENTORY", "FOR_DISPOSAL", "DISPOSED"],
      device_type_enum: [
        "MACHINE",
        "KEYBOARD",
        "MOUSE",
        "HEADSET",
        "WEBCAM",
        "ROUTER",
        "SWITCH",
        "FIREWALL",
        "LOAD_BALANCER",
        "CHAIR",
        "NETWORK_CABINET",
        "PSU",
      ],
      role_enum: ["EXECUTIVE", "TL", "IT", "AGENT"],
      system_log_type_enum: [
        "USER_CREATED",
        "USER_UPDATED",
        "USER_DISABLED",
        "DEVICE_CREATED",
        "DEVICE_UPDATED",
        "DEVICE_DELETED",
        "BORROW_CREATED",
        "BORROW_RESOLVED",
        "DEVICE_STATUS_CHANGED",
        "BUNDLE_CREATED",
        "BUNDLE_UPDATED",
        "BUNDLE_DELETED",
        "DEPLOYMENT_CREATED",
        "DEPLOYMENT_UPDATED",
        "DEPLOYMENT_DELETED",
        "STICKER_BATCH_PRINTED",
        "SYSTEM_LOGS_EXPORTED",
        "DEVICES_EXPORTED",
        "BUNDLES_EXPORTED",
        "APPLICATION_BACKED_UP",
        "SYSTEM_RESTORED",
      ],
      user_status_enum: ["ACTIVE", "INACTIVE"],
    },
  },
} as const;
