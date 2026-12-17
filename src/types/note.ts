
import type { BaseEntity, NoteCategory } from './common';

export interface Note extends BaseEntity {
  title: string;
  note_date: string;
  category: NoteCategory;
  description: string;
  amount: number | null;
  observation: string | null;
}

export interface NoteInput {
  title: string;
  note_date: string;
  category?: NoteCategory;
  description: string;
  amount?: number | null;
  observation?: string | null;
}
