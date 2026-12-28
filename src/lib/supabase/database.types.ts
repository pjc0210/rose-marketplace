export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      listing_tags: {
        Row: {
          listing_id: string;
          tag_id: string;
        };
        ComputedFields: never;
        Insert: {
          listing_id: string;
          tag_id: string;
        };
        Update: {
          listing_id?: string;
          tag_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "listing_tags_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listing_tags_tag_id_fkey";
            columns: ["tag_id"];
            isOneToOne: false;
            referencedRelation: "tags";
            referencedColumns: ["id"];
          },
        ];
      };
      listings: {
        Row: {
          category: Database["public"]["Enums"]["item_category"];
          condition: Database["public"]["Enums"]["item_condition"];
          created_on: string;
          description: string;
          expires_at: string;
          id: string;
          price_cents: number;
          removed_at: string | null;
          removed_by: string | null;
          seller_id: string;
          status: Database["public"]["Enums"]["listing_status"];
          status_before_hidden:
            Database["public"]["Enums"]["listing_status"] | null;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          category: Database["public"]["Enums"]["item_category"];
          condition: Database["public"]["Enums"]["item_condition"];
          created_on?: string;
          description: string;
          expires_at?: string;
          id?: string;
          price_cents: number;
          removed_at?: string | null;
          removed_by?: string | null;
          seller_id?: string;
          status?: Database["public"]["Enums"]["listing_status"];
          status_before_hidden?:
            Database["public"]["Enums"]["listing_status"] | null;
          title: string;
        };
        Update: {
          category?: Database["public"]["Enums"]["item_category"];
          condition?: Database["public"]["Enums"]["item_condition"];
          created_on?: string;
          description?: string;
          expires_at?: string;
          id?: string;
          price_cents?: number;
          removed_at?: string | null;
          removed_by?: string | null;
          seller_id?: string;
          status?: Database["public"]["Enums"]["listing_status"];
          status_before_hidden?:
            Database["public"]["Enums"]["listing_status"] | null;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "listings_removed_by_fkey";
            columns: ["removed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listings_seller_id_fkey";
            columns: ["seller_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      photos: {
        Row: {
          id: string;
          listing_id: string;
          position: number;
          storage_path: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          listing_id: string;
          position: number;
          storage_path: string;
        };
        Update: {
          id?: string;
          listing_id?: string;
          position?: number;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "photos_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_on: string;
          email: string;
          id: string;
          name: string;
          role: Database["public"]["Enums"]["user_role"];
        };
        ComputedFields: never;
        Insert: {
          created_on?: string;
          email: string;
          id: string;
          name: string;
          role?: Database["public"]["Enums"]["user_role"];
        };
        Update: {
          created_on?: string;
          email?: string;
          id?: string;
          name?: string;
          role?: Database["public"]["Enums"]["user_role"];
        };
        Relationships: [];
      };
      reports: {
        Row: {
          created_on: string;
          id: string;
          listing_id: string;
          reason: string;
          reporter_id: string;
          status: Database["public"]["Enums"]["report_status"];
        };
        ComputedFields: never;
        Insert: {
          created_on?: string;
          id?: string;
          listing_id: string;
          reason: string;
          reporter_id?: string;
          status?: Database["public"]["Enums"]["report_status"];
        };
        Update: {
          created_on?: string;
          id?: string;
          listing_id?: string;
          reason?: string;
          reporter_id?: string;
          status?: Database["public"]["Enums"]["report_status"];
        };
        Relationships: [
          {
            foreignKeyName: "reports_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reports_reporter_id_fkey";
            columns: ["reporter_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      tags: {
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
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      dismiss_reports: { Args: { p_listing_id: string }; Returns: undefined };
      remove_listing: { Args: { p_listing_id: string }; Returns: undefined };
      restore_listing: { Args: { p_listing_id: string }; Returns: undefined };
      save_listing: {
        Args: {
          p_category: Database["public"]["Enums"]["item_category"];
          p_condition: Database["public"]["Enums"]["item_condition"];
          p_description: string;
          p_id?: string;
          p_photos: string[];
          p_price_cents: number;
          p_tags: string[];
          p_title: string;
        };
        Returns: string;
      };
    };
    Enums: {
      item_category:
        | "furniture"
        | "appliances"
        | "electronics"
        | "textbooks"
        | "kitchen"
        | "decor"
        | "clothing"
        | "sports"
        | "transportation"
        | "other";
      item_condition: "new" | "like_new" | "good" | "fair" | "poor";
      listing_status: "active" | "pending" | "sold" | "hidden" | "removed";
      report_status: "open" | "dismissed" | "upheld";
      user_role: "user" | "admin";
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      item_category: [
        "furniture",
        "appliances",
        "electronics",
        "textbooks",
        "kitchen",
        "decor",
        "clothing",
        "sports",
        "transportation",
        "other",
      ],
      item_condition: ["new", "like_new", "good", "fair", "poor"],
      listing_status: ["active", "pending", "sold", "hidden", "removed"],
      report_status: ["open", "dismissed", "upheld"],
      user_role: ["user", "admin"],
    },
  },
} as const;
