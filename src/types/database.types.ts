/**
 * Supabase Database TypeScript Definitions.
 *
 * This file is prepared for schema generation via the Supabase CLI:
 * `supabase gen types typescript --project-id smxyprskasfyhrceenhh > src/types/database.types.ts`
 *
 * Current state: Schema foundation ready for migration.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: Record<
      string,
      {
        Row: Record<string, unknown>;
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: {
          foreignKeyName: string;
          columns: string[];
          isOneToOne: boolean;
          referencedRelation: string;
          referencedColumns: string[];
        }[];
      }
    >;
    Views: Record<
      string,
      {
        Row: Record<string, unknown>;
        Relationships: unknown[];
      }
    >;
    Functions: Record<
      string,
      {
        Args: Record<string, unknown>;
        Returns: unknown;
      }
    >;
    Enums: Record<string, unknown>;
    CompositeTypes: Record<string, unknown>;
  };
}
