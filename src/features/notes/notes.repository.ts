
import { getDatabase } from '../../database';
import type { Note, NoteInput } from '../../types';

const now = () => new Date().toISOString();

export const notesRepository = {
  async create(input: NoteInput): Promise<number> {
    const db = await getDatabase();
    const date = now();

    const result = await db.runAsync(
      `INSERT INTO notes
       (title, note_date, category, description, amount,
        observation, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      input.title.trim(),
      input.note_date,
      input.category,
      input.description?.trim() || null,
      input.amount ?? null,
      input.observation?.trim() || null,
      date,
      date
    );

    return result.lastInsertRowId;
  },

  async getById(id: number): Promise<Note | null> {
    const db = await getDatabase();

    return db.getFirstAsync<Note>(
      'SELECT * FROM notes WHERE id = ?',
      id
    );
  },

  async getAll(search = '', category?: string): Promise<Note[]> {
    const db = await getDatabase();
    const term = `%${search.trim()}%`;

    if (category) {
      return db.getAllAsync<Note>(
        `SELECT * FROM notes
         WHERE category = ?
           AND (title LIKE ? OR description LIKE ? OR observation LIKE ?)
         ORDER BY note_date DESC, id DESC`,
        category,
        term,
        term,
        term
      );
    }

    return db.getAllAsync<Note>(
      `SELECT * FROM notes
       WHERE title LIKE ?
          OR description LIKE ?
          OR observation LIKE ?
       ORDER BY note_date DESC, id DESC`,
      term,
      term,
      term
    );
  },

  async update(id: number, input: NoteInput): Promise<void> {
    const db = await getDatabase();

    await db.runAsync(
      `UPDATE notes SET
       title = ?,
       note_date = ?,
       category = ?,
       description = ?,
       amount = ?,
       observation = ?,
       updated_at = ?
       WHERE id = ?`,
      input.title.trim(),
      input.note_date,
      input.category,
      input.description?.trim() || null,
      input.amount ?? null,
      input.observation?.trim() || null,
      now(),
      id
    );
  },

  async delete(id: number): Promise<void> {
    const db = await getDatabase();

    await db.runAsync('DELETE FROM notes WHERE id = ?', id);
  },

  async getExpenseTotal(fromDate?: string, toDate?: string): Promise<number> {
    const db = await getDatabase();

    let row: { total: number | null };

    if (fromDate && toDate) {
      row = await db.getFirstAsync<{ total: number | null }>(
        `SELECT SUM(amount) AS total FROM notes
         WHERE category = 'expense'
           AND note_date BETWEEN ? AND ?`,
        fromDate,
        toDate
      ) ?? { total: 0 };
    } else {
      row = await db.getFirstAsync<{ total: number | null }>(
        `SELECT SUM(amount) AS total FROM notes
         WHERE category = 'expense'`
      ) ?? { total: 0 };
    }

    return Number(row.total ?? 0);
  },
};
