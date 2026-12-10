export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ApplicantProfileRow = {
  user_id: string;
  full_name: string;
  phone_encrypted: string | null;
  city_name: string;
  province_name: string;
  headline: string | null;
  summary: string | null;
  skills: string[];
  updated_at: string;
};

export interface Database {
  public: {
    Tables: {
      applicant_profiles: {
        Row: ApplicantProfileRow;
        Insert: {
          user_id: string;
          full_name: string;
          phone_encrypted?: string | null;
          city_name: string;
          province_name: string;
          headline?: string | null;
          summary?: string | null;
          skills?: string[];
          updated_at?: string;
        };
        Update: {
          full_name?: string;
          phone_encrypted?: string | null;
          city_name?: string;
          province_name?: string;
          headline?: string | null;
          summary?: string | null;
          skills?: string[];
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
