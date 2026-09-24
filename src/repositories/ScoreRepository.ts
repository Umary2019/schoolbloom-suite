import { delay, getDb, mutate } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import type { ID, Score, ScoreSubmission } from "@/types";
import type { ScoreRepository } from "./types";

export class MockScoreRepository implements ScoreRepository {
  async getSubmissions(): Promise<ScoreSubmission[]> {
    return [...getDb().submissions];
  }

  async getScores(submissionId: ID): Promise<Score[]> {
    return getDb().scores.filter((s) => s.submissionId === submissionId);
  }

  async saveScores(submission: ScoreSubmission, scores: Score[]): Promise<void> {
    await delay();
    mutate((db) => {
      const subIdx = db.submissions.findIndex((s) => s.id === submission.id);
      if (subIdx >= 0) db.submissions[subIdx] = submission;
      else db.submissions.push(submission);

      scores.forEach((incoming) => {
        const idx = db.scores.findIndex((s) => s.id === incoming.id);
        if (idx >= 0) db.scores[idx] = incoming;
        else db.scores.push(incoming);
      });
    });
  }
}

export class SupabaseScoreRepository implements ScoreRepository {
  async getSubmissions(): Promise<ScoreSubmission[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("score_submissions").select("*");
    if (error) throw error;
    return (data as ScoreSubmission[]) ?? [];
  }

  async getScores(submissionId: ID): Promise<Score[]> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase.from as any)("scores")
      .select("*")
      .eq("submission_id", submissionId);
    if (error) throw error;
    return (data as Score[]) ?? [];
  }

  async saveScores(submission: ScoreSubmission, scores: Score[]): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error: subErr } = await (supabase.from as any)("score_submissions").upsert(submission);
    if (subErr) throw subErr;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error: scoreErr } = await (supabase.from as any)("scores").upsert(scores);
    if (scoreErr) throw scoreErr;
  }
}
