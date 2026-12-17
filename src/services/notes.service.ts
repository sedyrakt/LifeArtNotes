
import { getDatabase } from '../database';

export type NoteCategory =
  | 'general'
  | 'expense'
  | 'purchase'
  | 'reminder'
  | 'other';

export interface NoteInput {
  title: string;
  note_date: string;
  category: NoteCategory;
  description?: string;
  amount?: number | null;
  observation?: string;
}

export interface NoteRecord extends NoteInput {
  id: number;
  created_at: string;
  updated_at: string;
}

function validateNote(input: NoteInput) {
  if (!input.title.trim()) {
    throw new Error('Ampidiro ny titre.');
  }

  if (!input.note_date) {
    throw new Error('Ampidiro ny daty.');
  }

  if (
    input.amount != null &&
    (!Number.isFinite(input.amount) || input.amount < 0)
  ) {
    throw new Error('Montant invalide.');
  }

  if (
    input.category === 'expense' &&
    (!input.amount || input.amount <= 0)
  ) {
    throw new Error('Ampidiro ny montant de dépense.');
  }
}

export async function getNotes(
  search = '',
  category?: NoteCategory,
): Promise<NoteRecord[]> {
  const db = await getDatabase();
  const term = `%${search.trim()}%`;

  if (category) {
    return db.getAllAsync<NoteRecord>(
      `SELECT * FROM notes
       WHERE category = ?
         AND (title LIKE ? OR description LIKE ?)
       ORDER BY note_date DESC, id DESC`,
      category,
      term,
      term,
    );
  }

  return db.getAllAsync<NoteRecord>(
    `SELECT * FROM notes
     WHERE title LIKE ? OR description LIKE ?
     ORDER BY note_date DESC, id DESC`,
    term,
    term,
  );
}

export async function getNoteById(id: number) {
  const db = await getDatabase();

  return db.getFirstAsync<NoteRecord>(
    'SELECT * FROM notes WHERE id = ?',
    id,
  );
}

export async function createNote(input: NoteInput) {
  validateNote(input);

  const db = await getDatabase();
  const now = new Date().toISOString();

  const result = await db.runAsync(
    `INSERT INTO notes (
      title, note_date, category, description,
      amount, observation, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    input.title.trim(),
    input.note_date,
    input.category,
    input.description?.trim() ?? '',
    input.amount ?? null,
    input.observation?.trim() ?? '',
    now,
    now,
  );

  return result.lastInsertRowId;
}

export async function updateNote(id: number, input: NoteInput) {
  validateNote(input);

  const db = await getDatabase();

  await db.runAsync(
    `UPDATE notes SET
      title = ?, note_date = ?, category = ?,
      description = ?, amount = ?, observation = ?,
      updated_at = ?
     WHERE id = ?`,
    input.title.trim(),
    input.note_date,
    input.category,
    input.description?.trim() ?? '',
    input.amount ?? null,
    input.observation?.trim() ?? '',
    new Date().toISOString(),
    id,
  );
}

export async function deleteNote(id: number) {
  const db = await getDatabase();

  await db.runAsync(
    'DELETE FROM notes WHERE id = ?',
    id,
  );
}

export async function getTotalExpenses(): Promise<number> {
  const db = await getDatabase();

  const result = await db.getFirstAsync<{ total: number }>(
    `SELECT COALESCE(SUM(amount), 0) AS total
     FROM notes
     WHERE category = 'expense'`,
  );

  return result?.total ?? 0;
}
