/**
 * Formats PostgreSQL / Supabase errors into human-readable user messages.
 * Prevents raw database schema, SQL queries, or internal codes from leaking into the UI.
 */
export function formatSupabaseError(error: unknown, fallbackMessage?: string): string {
  if (!error) return fallbackMessage || "An unexpected error occurred.";

  if (typeof error === "string") return error;

  const err = error as {
    code?: string;
    message?: string;
    details?: string;
    hint?: string;
    status?: number;
  };

  // 1. Unique Key Violations (PostgreSQL 23505)
  if (err.code === "23505") {
    const msg = (err.message || "") + (err.details || "");
    if (msg.includes("admission_number")) {
      return "A student with this admission number already exists in this school.";
    }
    if (msg.includes("code") || msg.includes("subjects_code")) {
      return "A subject with this subject code already exists in this school.";
    }
    if (msg.includes("staff_number") || msg.includes("teachers_staff_number")) {
      return "A teacher with this staff number already exists.";
    }
    if (msg.includes("email")) {
      return "An account or contact with this email address already exists.";
    }
    if (msg.includes("school_memberships")) {
      return "This user already has a membership assigned in this school.";
    }
    if (msg.includes("assessment_components")) {
      return "An assessment component with this name already exists in this scheme.";
    }
    if (msg.includes("term_results") || msg.includes("subject_results")) {
      return "A result record already exists for this student in this term.";
    }
    if (msg.includes("result_comments")) {
      return "A comment with this role already exists for this result.";
    }
    return "A record with these unique details already exists.";
  }

  // 2. Check Constraint Violations (PostgreSQL 23514)
  if (err.code === "23514") {
    const msg = (err.message || "") + (err.details || "");
    if (msg.includes("status_check")) {
      return "Invalid status transition.";
    }
    if (msg.includes("max_score")) {
      return "Maximum score must be greater than zero.";
    }
    if (msg.includes("weight")) {
      return "Weight must be greater than zero.";
    }
    if (msg.includes("score")) {
      return "Score cannot be negative.";
    }
    return "The entered value violates a validation rule.";
  }

  // 3. Foreign Key Violations (PostgreSQL 23503)
  if (err.code === "23503") {
    const msg = (err.message || "") + (err.details || "");
    if (msg.includes("class_section_id")) {
      return "The selected class section does not exist or has been removed.";
    }
    if (msg.includes("subject_id")) {
      return "The selected subject does not exist or has been removed.";
    }
    if (msg.includes("teacher_id")) {
      return "The selected teacher does not exist or has been removed.";
    }
    if (msg.includes("guardian_id")) {
      return "The selected guardian does not exist or has been removed.";
    }
    if (msg.includes("student_id")) {
      return "The selected student does not exist or has been removed.";
    }
    if (msg.includes("assessment_scheme_id")) {
      return "The selected assessment scheme does not exist or has been removed.";
    }
    return "The referenced item could not be found or has been removed.";
  }

  // 4. Row-Level Security / Permission Denied (PostgreSQL 42501)
  if (
    err.code === "42501" ||
    err.message?.includes("permission denied") ||
    err.message?.includes("row-level security") ||
    err.message?.includes("violates row-level security policy")
  ) {
    return "Access denied: You do not have permission to modify or access this record in this school.";
  }

  // 5. Network / Connectivity Failures
  if (
    err.message?.includes("Failed to fetch") ||
    err.message?.includes("NetworkError") ||
    err.status === 0
  ) {
    return "Unable to connect to the server. Please check your network connection.";
  }

  // 6. Fallback clean message
  return (
    err.message || fallbackMessage || "An unexpected error occurred while processing your request."
  );
}
