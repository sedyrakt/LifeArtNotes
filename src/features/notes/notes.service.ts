
import { notesRepository } from './notes.repository';
import type { Note, NoteInput } from '../../types';

const categories = [
  'general',
  'expense',
  'purchase',
  'reminder',
  'other',
];

function validate(input: NoteInput): string | null {
  if (!input.title?.trim()) return 'Ampidiro ny titre.';
  if (!input.note_date) return 'Ampidiro ny date.';
  if (!categories.includes(input.category)) return 'Catégorie invalide.';

  if (
    input.amount !== null &&
    input.amount !== undefined &&
    (!Number.isFinite(input.amount) || input.amount < 0)
  ) {
    return 'Montant invalide.';
  }

  if (input.category === 'expense' && !(Number(input.amount) > 0)) {
    return 'Ampidiro ny montant de la dépense.';
  }

  return null;
}

export const notesService = {
  async create(input: NoteInput): Promise<number> {
    const error = validate(input);
    if (error) throw new Error(error);

    return notesRepository.create(input);
  },

  async update(id: number, input: NoteInput): Promise<void> {
    const error = validate(input);
    if (error) throw new Error(error);

    const existing = await notesRepository.getById(id);
    if (!existing) throw new Error('Note introuvable.');

    await notesRepository.update(id, input);
  },

  getById(id: number): Promise<Note | null> {
    return notesRepository.getById(id);
  },

  getAll(search = '', category?: string): Promise<Note[]> {
    return notesRepository.getAll(search, category);
  },

  async delete(id: number): Promise<void> {
    const existing = await notesRepository.getById(id);
    if (!existing) throw new Error('Note introuvable.');

    await notesRepository.delete(id);
  },

  getExpenseTotal(fromDate?: string, toDate?: string): Promise<number> {
    return notesRepository.getExpenseTotal(fromDate, toDate);
  },
};
