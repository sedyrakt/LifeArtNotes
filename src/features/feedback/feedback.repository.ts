
import { getDatabase } from '../../database';
import type { ClientFeedback, ClientFeedbackInput } from '../../types';

const now = () => new Date().toISOString();

export const feedbackRepository = {
  async create(input: ClientFeedbackInput): Promise<number> {
    const db = await getDatabase();
    const date = now();

    const result = await db.runAsync(
      `INSERT INTO client_feedback
       (client_id, feedback_date, client_name, product_name,
        feedback, identified_problem, improvement_suggestion,
        action_to_take, status, observation, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      input.client_id ?? null,
      input.feedback_date,
      input.client_name.trim(),
      input.product_name?.trim() || null,
      input.feedback?.trim() || null,
      input.identified_problem?.trim() || null,
      input.improvement_suggestion?.trim() || null,
      input.action_to_take?.trim() || null,
      input.status ?? 'pending',
      input.observation?.trim() || null,
      date,
      date
    );

    return result.lastInsertRowId;
  },

  async getById(id: number): Promise<ClientFeedback | null> {
    const db = await getDatabase();

    return db.getFirstAsync<ClientFeedback>(
      'SELECT * FROM client_feedback WHERE id = ?',
      id
    );
  },

  async getAll(search = '', status?: string): Promise<ClientFeedback[]> {
    const db = await getDatabase();
    const term = `%${search.trim()}%`;

    if (status) {
      return db.getAllAsync<ClientFeedback>(
        `SELECT * FROM client_feedback
         WHERE status = ?
           AND (
             client_name LIKE ?
             OR product_name LIKE ?
             OR feedback LIKE ?
             OR identified_problem LIKE ?
           )
         ORDER BY feedback_date DESC, id DESC`,
        status,
        term,
        term,
        term,
        term
      );
    }

    return db.getAllAsync<ClientFeedback>(
      `SELECT * FROM client_feedback
       WHERE client_name LIKE ?
          OR product_name LIKE ?
          OR feedback LIKE ?
          OR identified_problem LIKE ?
       ORDER BY feedback_date DESC, id DESC`,
      term,
      term,
      term,
      term
    );
  },

  async update(id: number, input: ClientFeedbackInput): Promise<void> {
    const db = await getDatabase();

    await db.runAsync(
      `UPDATE client_feedback SET
       client_id = ?,
       feedback_date = ?,
       client_name = ?,
       product_name = ?,
       feedback = ?,
       identified_problem = ?,
       improvement_suggestion = ?,
       action_to_take = ?,
       status = ?,
       observation = ?,
       updated_at = ?
       WHERE id = ?`,
      input.client_id ?? null,
      input.feedback_date,
      input.client_name.trim(),
      input.product_name?.trim() || null,
      input.feedback?.trim() || null,
      input.identified_problem?.trim() || null,
      input.improvement_suggestion?.trim() || null,
      input.action_to_take?.trim() || null,
      input.status ?? 'pending',
      input.observation?.trim() || null,
      now(),
      id
    );
  },

  async updateStatus(
    id: number,
    status: 'pending' | 'in_progress' | 'completed'
  ): Promise<void> {
    const db = await getDatabase();

    await db.runAsync(
      `UPDATE client_feedback
       SET status = ?, updated_at = ?
       WHERE id = ?`,
      status,
      now(),
      id
    );
  },

  async delete(id: number): Promise<void> {
    const db = await getDatabase();

    await db.runAsync(
      'DELETE FROM client_feedback WHERE id = ?',
      id
    );
  },

  async countByStatus(): Promise<{
    pending: number;
    in_progress: number;
    completed: number;
  }> {
    const db = await getDatabase();

    const rows = await db.getAllAsync<{
      status: string;
      total: number;
    }>(
      `SELECT status, COUNT(*) AS total
       FROM client_feedback
       GROUP BY status`
    );

    return {
      pending: rows.find((r) => r.status === 'pending')?.total ?? 0,
      in_progress: rows.find((r) => r.status === 'in_progress')?.total ?? 0,
      completed: rows.find((r) => r.status === 'completed')?.total ?? 0,
    };
  },
};
