"use client";

export type ScoreDraft = { scores: Record<string, number>; notes: string };

const keyFor = (judgeId: string, projectId: string) => `bhx-score:${judgeId}:${projectId}`;

/** Unsaved scores stay on the judge's phone until the server has them. */
export function readScoreDraft(judgeId: string, projectId: string): ScoreDraft | null {
  try {
    const raw = localStorage.getItem(keyFor(judgeId, projectId));
    return raw ? (JSON.parse(raw) as ScoreDraft) : null;
  } catch {
    return null;
  }
}

export function writeScoreDraft(judgeId: string, projectId: string, draft: ScoreDraft | null) {
  try {
    const key = keyFor(judgeId, projectId);
    if (draft) localStorage.setItem(key, JSON.stringify(draft));
    else localStorage.removeItem(key);
  } catch {
    // Private browsing: scores just won't survive a reload before saving.
  }
}
