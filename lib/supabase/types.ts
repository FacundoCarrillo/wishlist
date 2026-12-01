export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      products: {
        Row: {
          id: string;
          url: string;
          title: string;
          image_url: string | null;
          store_domain: string;
          current_price: number;
          currency: string;
          last_checked_at: string;
          consecutive_failures: number;
          last_error: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          url: string;
          title: string;
          image_url?: string | null;
          store_domain: string;
          current_price: number;
          currency?: string;
          last_checked_at?: string;
          consecutive_failures?: number;
          last_error?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          url?: string;
          title?: string;
          image_url?: string | null;
          store_domain?: string;
          current_price?: number;
          currency?: string;
          last_checked_at?: string;
          consecutive_failures?: number;
          last_error?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      price_history: {
        Row: {
          id: string;
          product_id: string;
          price: number;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          price: number;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          price?: number;
          recorded_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "price_history_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      wishlist_items: {
        Row: {
          id: string;
          user_id: string;
          product_id: string;
          collection_name: string;
          target_price: number | null;
          alert_email: string | null;
          alert_whatsapp: string | null;
          notify_installments: boolean;
          last_notified_price: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          product_id: string;
          collection_name?: string;
          target_price?: number | null;
          alert_email?: string | null;
          alert_whatsapp?: string | null;
          notify_installments?: boolean;
          last_notified_price?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          product_id?: string;
          collection_name?: string;
          target_price?: number | null;
          alert_email?: string | null;
          alert_whatsapp?: string | null;
          notify_installments?: boolean;
          last_notified_price?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "wishlist_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      shared_lists: {
        Row: {
          id: string;
          slug: string;
          user_id: string | null;
          title: string;
          event_type: string;
          event_date: string | null;
          cover_theme: string;
          welcome_message: string | null;
          has_shipping_address: boolean;
          surprise_mode: boolean;
          items_snapshot: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          user_id?: string | null;
          title: string;
          event_type?: string;
          event_date?: string | null;
          cover_theme?: string;
          welcome_message?: string | null;
          has_shipping_address?: boolean;
          surprise_mode?: boolean;
          items_snapshot: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          user_id?: string | null;
          title?: string;
          event_type?: string;
          event_date?: string | null;
          cover_theme?: string;
          welcome_message?: string | null;
          has_shipping_address?: boolean;
          surprise_mode?: boolean;
          items_snapshot?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      shared_list_claims: {
        Row: {
          id: string;
          list_slug: string;
          item_id: string;
          claim_type: string;
          guest_name: string;
          guest_message: string | null;
          contribution_amount: number | null;
          currency: string;
          is_anonymous: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          list_slug: string;
          item_id: string;
          claim_type: string;
          guest_name: string;
          guest_message?: string | null;
          contribution_amount?: number | null;
          currency?: string;
          is_anonymous?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          list_slug?: string;
          item_id?: string;
          claim_type?: string;
          guest_name?: string;
          guest_message?: string | null;
          contribution_amount?: number | null;
          currency?: string;
          is_anonymous?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shared_list_claims_list_slug_fkey";
            columns: ["list_slug"];
            isOneToOne: false;
            referencedRelation: "shared_lists";
            referencedColumns: ["slug"];
          },
        ];
      };
      shared_list_addresses: {
        Row: {
          list_slug: string;
          shipping_address: string;
          created_at: string;
        };
        Insert: {
          list_slug: string;
          shipping_address: string;
          created_at?: string;
        };
        Update: {
          list_slug?: string;
          shipping_address?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shared_list_addresses_list_slug_fkey";
            columns: ["list_slug"];
            isOneToOne: false;
            referencedRelation: "shared_lists";
            referencedColumns: ["slug"];
          },
        ];
      };
      outbound_clicks: {
        Row: {
          id: string;
          product_id: string | null;
          store_domain: string;
          destination_url: string;
          clicked_at: string;
        };
        Insert: {
          id?: string;
          product_id?: string | null;
          store_domain: string;
          destination_url: string;
          clicked_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string | null;
          store_domain?: string;
          destination_url?: string;
          clicked_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "outbound_clicks_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      upsert_user_wishlist_product: {
        Args: {
          p_url: string;
          p_title: string;
          p_image_url?: string | null;
          p_store_domain: string;
          p_price: number;
          p_currency?: string;
          p_collection_name?: string;
          p_target_price?: number | null;
          p_alert_email?: string | null;
          p_alert_whatsapp?: string | null;
          p_notify_installments?: boolean;
        };
        Returns: Json;
      };
      claim_shared_list_gift: {
        Args: {
          p_slug: string;
          p_item_id: string;
          p_claim_type: string;
          p_guest_name: string;
          p_guest_message?: string | null;
          p_contribution_amount?: number | null;
          p_currency?: string;
          p_is_anonymous?: boolean;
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
}
