// Hand-authored to mirror `supabase gen types typescript` output for this schema
// (the CLI needs a running DB/Docker, unavailable in this environment). Keep in
// sync with supabase/schema.sql + functions.sql. Threaded into the supabase
// client so every .from()/.rpc() call is typed at the boundary.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          user_id: string;
          display_name: string;
          marker_color: string | null;
          role: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          display_name: string;
          marker_color?: string | null;
          role?: string;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          display_name?: string;
          marker_color?: string | null;
          role?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      regions: {
        Row: { id: number; name: string; geom: unknown };
        Insert: { id?: number; name: string; geom: unknown };
        Update: { id?: number; name?: string; geom?: unknown };
        Relationships: [];
      };
      runs: {
        Row: {
          id: string;
          user_id: string;
          started_at: string;
          ended_at: string;
          distance_m: number;
          processed_at: string | null;
          points_credited: number;
        };
        Insert: {
          id?: string;
          user_id: string;
          started_at: string;
          ended_at: string;
          distance_m: number;
          processed_at?: string | null;
          points_credited?: number;
        };
        Update: {
          id?: string;
          user_id?: string;
          started_at?: string;
          ended_at?: string;
          distance_m?: number;
          processed_at?: string | null;
          points_credited?: number;
        };
        Relationships: [];
      };
      run_points: {
        Row: { run_id: string; ts: string; geom: unknown };
        Insert: { run_id: string; ts: string; geom: unknown };
        Update: { run_id?: string; ts?: string; geom?: unknown };
        Relationships: [
          {
            foreignKeyName: 'run_points_run_id_fkey';
            columns: ['run_id'];
            isOneToOne: false;
            referencedRelation: 'runs';
            referencedColumns: ['id'];
          },
        ];
      };
      region_scores: {
        Row: {
          region_id: number;
          user_id: string;
          date: string;
          distance_m: number;
          points: number;
        };
        Insert: {
          region_id: number;
          user_id: string;
          date: string;
          distance_m?: number;
          points?: number;
        };
        Update: {
          region_id?: number;
          user_id?: string;
          date?: string;
          distance_m?: number;
          points?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'region_scores_profile_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['user_id'];
          },
        ];
      };
      daily_region_winners: {
        Row: { region_id: number; date: string; user_id: string; points: number };
        Insert: { region_id: number; date: string; user_id: string; points: number };
        Update: { region_id?: number; date?: string; user_id?: string; points?: number };
        Relationships: [
          {
            foreignKeyName: 'daily_region_winners_profile_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['user_id'];
          },
        ];
      };
      organizers: {
        Row: {
          user_id: string;
          org_name: string;
          verified: boolean;
          kyc: Json | null;
          created_at: string;
        };
        Insert: {
          user_id: string;
          org_name: string;
          verified?: boolean;
          kyc?: Json | null;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          org_name?: string;
          verified?: boolean;
          kyc?: Json | null;
          created_at?: string;
        };
        Relationships: [];
      };
      marathons: {
        Row: {
          id: string;
          organizer_id: string;
          title: string;
          city: string;
          venue: string | null;
          geom: unknown | null;
          start_at: string;
          distances: Json;
          price_inr: number;
          capacity: number | null;
          banner_url: string | null;
          description: string | null;
          status: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          organizer_id: string;
          title: string;
          city: string;
          venue?: string | null;
          geom?: unknown | null;
          start_at: string;
          distances?: Json;
          price_inr?: number;
          capacity?: number | null;
          banner_url?: string | null;
          description?: string | null;
          status?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          organizer_id?: string;
          title?: string;
          city?: string;
          venue?: string | null;
          geom?: unknown | null;
          start_at?: string;
          distances?: Json;
          price_inr?: number;
          capacity?: number | null;
          banner_url?: string | null;
          description?: string | null;
          status?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      registrations: {
        Row: {
          id: string;
          marathon_id: string;
          user_id: string;
          ticket_type: string;
          amount_inr: number;
          status: string;
          contact_enc: string | null;
          emergency_enc: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          marathon_id: string;
          user_id: string;
          ticket_type: string;
          amount_inr: number;
          status?: string;
          contact_enc?: string | null;
          emergency_enc?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          marathon_id?: string;
          user_id?: string;
          ticket_type?: string;
          amount_inr?: number;
          status?: string;
          contact_enc?: string | null;
          emergency_enc?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'registrations_marathon_id_fkey';
            columns: ['marathon_id'];
            isOneToOne: false;
            referencedRelation: 'marathons';
            referencedColumns: ['id'];
          },
        ];
      };
      payments: {
        Row: {
          id: string;
          registration_id: string;
          provider: string;
          order_id: string | null;
          payment_id: string | null;
          signature: string | null;
          amount_inr: number;
          currency: string;
          status: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          registration_id: string;
          provider?: string;
          order_id?: string | null;
          payment_id?: string | null;
          signature?: string | null;
          amount_inr: number;
          currency?: string;
          status?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          registration_id?: string;
          provider?: string;
          order_id?: string | null;
          payment_id?: string | null;
          signature?: string | null;
          amount_inr?: number;
          currency?: string;
          status?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'payments_registration_id_fkey';
            columns: ['registration_id'];
            isOneToOne: true;
            referencedRelation: 'registrations';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      regions_as_geojson: {
        Args: Record<PropertyKey, never>;
        Returns: { id: number; name: string; geojson: string }[];
      };
      current_region_leaders: {
        Args: { p_date?: string };
        Returns: { region_id: number; user_id: string; points: number; distance_m: number }[];
      };
      process_run: { Args: { p_run_id: string }; Returns: number };
      confirm_free_rsvp: { Args: { p_registration_id: string }; Returns: undefined };
      snapshot_daily_winners: { Args: { p_date?: string }; Returns: number };
      insert_region: { Args: { p_name: string; p_geojson: string }; Returns: number };
      run_heatmap: {
        Args: { p_min_lng: number; p_min_lat: number; p_max_lng: number; p_max_lat: number };
        Returns: { lng: number; lat: number; weight: number }[];
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
}
