export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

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
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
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
      bootrap_user: {
        Args: { p_auth: string; p_values: Json };
        Returns: undefined;
      };
      bootstrap_device: { Args: { p_values: Json }; Returns: undefined };
      create_device: {
        Args: { p_actor: string; p_values: Json };
        Returns: undefined;
      };
      create_profile: {
        Args: {
          p_actor: string;
          p_auth: string;
          p_operation: string;
          p_values: Json;
        };
        Returns: undefined;
      };
      delete_bundle: {
        Args: { p_actor: string; p_id: string };
        Returns: undefined;
      };
      delete_device: {
        Args: { p_actor: string; p_id: string; p_original: Json };
        Returns: undefined;
      };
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
          role: Database["public"]["Enums"]["role_enum"];
          status: Database["public"]["Enums"]["user_status_enum"];
          username: string;
        }[];
      };
      log_credentials: {
        Args: { p_actor: string; p_id: string; p_operation: string };
        Returns: undefined;
      };
      move_deployment: {
        Args: {
          p_actor: string;
          p_id: string;
          p_name: string;
          p_room: string;
          p_type: Database["public"]["Enums"]["deployment_type_enum"];
          p_x: number;
          p_y: number;
        };
        Returns: undefined;
      };
      place_bundle: {
        Args: {
          p_actor: string;
          p_bundle: string;
          p_name: string;
          p_room: string;
          p_type: Database["public"]["Enums"]["deployment_type_enum"];
          p_x: number;
          p_y: number;
        };
        Returns: string;
      };
      recover_user_provision: {
        Args: { p_actor: string; p_operation: string };
        Returns: string;
      };
      remove_bundle_deployment: {
        Args: { p_actor: string; p_bundle: string };
        Returns: undefined;
      };
      save_bundle: {
        Args: {
          p_actor: string;
          p_device_ids: string[];
          p_expected_updated_at?: string;
          p_id?: string;
          p_name: string;
          p_user_ids: string[];
        };
        Returns: string;
      };
      swap_deployments: {
        Args: { p_actor: string; p_first: string; p_second: string };
        Returns: undefined;
      };
      update_device: {
        Args: {
          p_actor: string;
          p_id: string;
          p_original: Json;
          p_values: Json;
        };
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
        | "DEVICE_STATUS_CHANGED"
        | "BUNDLE_CREATED"
        | "BUNDLE_UPDATED"
        | "BUNDLE_DELETED"
        | "DEPLOYMENT_CREATED"
        | "DEPLOYMENT_UPDATED"
        | "DEPLOYMENT_DELETED"
        | "DEVICE_DELETED";
      user_status_enum: "ACTIVE" | "INACTIVE";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
        "DEVICE_STATUS_CHANGED",
        "BUNDLE_CREATED",
        "BUNDLE_UPDATED",
        "BUNDLE_DELETED",
        "DEPLOYMENT_CREATED",
        "DEPLOYMENT_UPDATED",
        "DEPLOYMENT_DELETED",
        "DEVICE_DELETED",
      ],
      user_status_enum: ["ACTIVE", "INACTIVE"],
    },
  },
} as const;
