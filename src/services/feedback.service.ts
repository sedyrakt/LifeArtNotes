
import { getDatabase } from '../database';

export type FeedbackStatus =
  | 'pending'
  | 'in_progress'
  | 'completed';

export interface FeedbackInput {
  client_id?: number | null;
  feedback_date: string;
  client_name: string;
  product_name?: string;
  feedback: string;
  identified_problem?: string;
  improvement_suggestion?: string;
  action_to_take?: string;
  status?: FeedbackStatus;
  observation?: string;
}

export interface FeedbackRecord extends FeedbackInput {
  id: number;
  created_at: string;
  updated_at: string;
}

export async function getFeedbacks(
  search = '',
): Promise<FeedbackRecord[]> {
  const db = await getDatabase();
  const term = `%${search.trim()}%`;

  return db.getAllAsync<FeedbackRecord>(
    `SELECT * FROM client_feedback
     WHERE client_name LIKE ?
        OR product_name LIKE ?
        OR feedback LIKE ?
        OR identified_problem LIKE ?
     ORDER BY feedback_date DESC, id DESC`,
    term,
    term,
    term,
    term,
  );
}

export async function getFeedbackById(id: number) {
  const db = await getDatabase();

  return db.getFirstAsync<FeedbackRecord>(
    'SELECT * FROM client_feedback WHERE id = ?',
    id,
  );
}

function validateFeedback(input: FeedbackInput) {
  if (!input.client_name.trim()) {
    throw new Error('Ampidiro ny anaran’ny client.');
  }

  if (!input.feedback.trim()) {
    throw new Error('Ampidiro ny retour client.');
  }

  if (!input.feedback_date) {
    throw new Error('Ampidiro ny daty.');
  }
}

export async function createFeedback(input: FeedbackInput) {
  validateFeedback(input);

  const db = await getDatabase();
  const now = new Date().toISOString();

  const result = await db.runAsync(
    `INSERT INTO client_feedback (
      client_id, feedback_date, client_name,
      product_name, feedback, identified_problem,
      improvement_suggestion, action_to_take,
      status, observation, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    input.client_id ?? null,
    input.feedback_date,
    input.client_name.trim(),
    input.product_name?.trim() ?? '',
    input.feedback.trim(),
    input.identified_problem?.trim() ?? '',
    input.improvement_suggestion?.trim() ?? '',
    input.action_to_take?.trim() ?? '',
    input.status ?? 'pending',
    input.observation?.trim() ?? '',
    now,
    now,
  );

  return result.lastInsertRowId;
}

export async function updateFeedback(
  id: number,
  input: FeedbackInput,
) {
  validateFeedback(input);

  const db = await getDatabase();

  await db.runAsync(
    `UPDATE client_feedback SET
      client_id = ?, feedback_date = ?, client_name = ?,
      product_name = ?, feedback = ?, identified_problem = ?,
      improvement_suggestion = ?, action_to_take = ?,
      status = ?, observation = ?, updated_at = ?
     WHERE id = ?`,
    input.client_id ?? null,
    input.feedback_date,
    input.client_name.trim(),
    input.product_name?.trim() ?? '',
    input.feedback.trim(),
    input.identified_problem?.trim() ?? '',
    input.improvement_suggestion?.trim() ?? '',
    input.action_to_take?.trim() ?? '',
    input.status ?? 'pending',
    input.observation?.trim() ?? '',
    new Date().toISOString(),
    id,
  );
}

export async function updateFeedbackStatus(
  id: number,
  status: FeedbackStatus,
) {
  const db = await getDatabase();

  await db.runAsync(
    `UPDATE client_feedback
     SET status = ?, updated_at = ?
     WHERE id = ?`,
    status,
    new Date().toISOString(),
    id,
  );
}

export async function deleteFeedback(id: number) {
  const db = await getDatabase();

  await db.runAsync(
    'DELETE FROM client_feedback WHERE id = ?',
    id,
  );
}
