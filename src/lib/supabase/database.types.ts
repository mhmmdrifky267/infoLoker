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

export type CvDocumentRow = {
  id: string;
  applicant_id: string;
  storage_key: string;
  original_filename_encrypted: string;
  mime_type: string;
  file_size: number;
  checksum_sha256: string;
  virus_scan_status: string;
  created_at: string;
};

export type AuditLogRow = {
  id: string;
  actor_user_id: string;
  action: string;
  target_type: string;
  target_id: string;
  ip_hash: string;
  user_agent: string;
  created_at: string;
};

export type ApplicationRow = {
  id: string;
  applicant_id: string;
  cv_document_id: string;
  job_id: string;
  job_slug: string;
  job_title: string;
  company_name: string;
  full_name: string;
  email: string;
  phone_encrypted: string;
  city_name: string;
  cover_note_encrypted: string | null;
  screening_answers_encrypted: string | null;
  status: string;
  applied_at: string;
  updated_at: string;
  company_id: string | null;
  employer_job_id: string | null;
};

export type CompanyRow = {
  id: string;
  owner_user_id: string;
  name: string;
  slug: string;
  entity_type: string;
  industry_code: string;
  city_name: string;
  province_name: string;
  website_url: string | null;
  address: string | null;
  nib_hash: string | null;
  npwp_hash: string | null;
  verification_tier: string;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CompanyVerificationDocumentRow = {
  id: string;
  company_id: string;
  document_type: string;
  storage_key: string;
  original_filename_encrypted: string;
  mime_type: string;
  file_size: number;
  checksum_sha256: string;
  review_status: string;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
};

export type AppAdminRow = {
  user_id: string;
  created_at: string;
};

export type JobRow = {
  id: string;
  company_id: string;
  title: string;
  slug: string;
  industry_code: string;
  city_name: string;
  province_name: string;
  work_mode: string;
  employment_type: string;
  salary_min: number | null;
  salary_max: number | null;
  salary_visibility: string;
  description_sanitized: string;
  status: string;
  moderation_note: string | null;
  moderated_by: string | null;
  moderated_at: string | null;
  source_type: string;
  source_name: string;
  external_url: string | null;
  expires_at: string | null;
  published_at: string | null;
  created_at: string;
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
      cv_documents: {
        Row: CvDocumentRow;
        Insert: {
          id?: string;
          applicant_id: string;
          storage_key: string;
          original_filename_encrypted: string;
          mime_type: string;
          file_size: number;
          checksum_sha256: string;
          virus_scan_status?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          applicant_id?: string;
          storage_key?: string;
          original_filename_encrypted?: string;
          mime_type?: string;
          file_size?: number;
          checksum_sha256?: string;
          virus_scan_status?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      audit_logs: {
        Row: AuditLogRow;
        Insert: {
          id: string;
          actor_user_id: string;
          action: string;
          target_type: string;
          target_id: string;
          ip_hash: string;
          user_agent: string;
          created_at: string;
        };
        Update: {
          id?: string;
          actor_user_id?: string;
          action?: string;
          target_type?: string;
          target_id?: string;
          ip_hash?: string;
          user_agent?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      applications: {
        Row: ApplicationRow;
        Insert: {
          id?: string;
          applicant_id: string;
          cv_document_id: string;
          job_id: string;
          job_slug: string;
          job_title: string;
          company_name: string;
          full_name: string;
          email: string;
          phone_encrypted: string;
          city_name: string;
          cover_note_encrypted?: string | null;
          screening_answers_encrypted?: string | null;
          status?: string;
          applied_at?: string;
          updated_at?: string;
          company_id?: string | null;
          employer_job_id?: string | null;
        };
        Update: {
          status?: string;
          updated_at?: string;
          company_id?: string | null;
          employer_job_id?: string | null;
        };
        Relationships: [];
      };
      companies: {
        Row: CompanyRow;
        Insert: {
          id?: string;
          owner_user_id: string;
          name: string;
          slug: string;
          entity_type: string;
          industry_code: string;
          city_name: string;
          province_name: string;
          website_url?: string | null;
          address?: string | null;
          nib_hash?: string | null;
          npwp_hash?: string | null;
          verification_tier?: string;
          verified_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          slug?: string;
          entity_type?: string;
          industry_code?: string;
          city_name?: string;
          province_name?: string;
          website_url?: string | null;
          address?: string | null;
          nib_hash?: string | null;
          npwp_hash?: string | null;
          verification_tier?: string;
          verified_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      company_verification_documents: {
        Row: CompanyVerificationDocumentRow;
        Insert: {
          id?: string;
          company_id: string;
          document_type: string;
          storage_key: string;
          original_filename_encrypted: string;
          mime_type: string;
          file_size: number;
          checksum_sha256: string;
          review_status?: string;
          review_note?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
        };
        Update: {
          document_type?: string;
          review_status?: string;
          review_note?: string | null;
          reviewed_at?: string | null;
        };
        Relationships: [];
      };
      app_admins: {
        Row: AppAdminRow;
        Insert: {
          user_id: string;
          created_at?: string;
        };
        Update: {
          created_at?: string;
        };
        Relationships: [];
      };
      jobs: {
        Row: JobRow;
        Insert: {
          id?: string;
          company_id: string;
          title: string;
          slug: string;
          industry_code: string;
          city_name: string;
          province_name: string;
          work_mode: string;
          employment_type: string;
          salary_min?: number | null;
          salary_max?: number | null;
          salary_visibility?: string;
          description_sanitized: string;
          status?: string;
          source_type?: string;
          source_name: string;
          external_url?: string | null;
          expires_at?: string | null;
          published_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          slug?: string;
          industry_code?: string;
          city_name?: string;
          province_name?: string;
          work_mode?: string;
          employment_type?: string;
          salary_min?: number | null;
          salary_max?: number | null;
          salary_visibility?: string;
          description_sanitized?: string;
          status?: string;
          source_name?: string;
          external_url?: string | null;
          expires_at?: string | null;
          published_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_app_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      review_company_verification: {
        Args: {
          document_id: string;
          decision: string;
          note?: string | null;
        };
        Returns: undefined;
      };
      update_application_status: {
        Args: {
          application_id: string;
          next_status: string;
        };
        Returns: undefined;
      };
      submit_job_for_review: {
        Args: { job_id: string };
        Returns: undefined;
      };
      close_employer_job: {
        Args: { job_id: string };
        Returns: undefined;
      };
      review_job_moderation: {
        Args: {
          job_id: string;
          decision: string;
          note?: string | null;
        };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
