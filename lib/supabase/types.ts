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
          items_snapshot: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          user_id?: string | null;
          title: string;
          items_snapshot: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          user_id?: string | null;
          title?: string;
          items_snapshot?: Json;
          created_at?: string;
        };
        Relationships: [];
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
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
