
export type ID = number;

export type DateString = string;

export interface BaseEntity {
  id: ID;
  created_at: string;
  updated_at: string;
}

export interface SelectOption {
  label: string;
  value: string;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface SearchParams {
  query?: string;
  startDate?: DateString;
  endDate?: DateString;
  limit?: number;
  offset?: number;
}

export type PaymentMethod = 'especes' | 'cheque' | 'mvola';

export type FeedbackStatus =
  | 'pending'
  | 'in_progress'
  | 'completed';

export type NoteCategory =
  | 'general'
  | 'expense'
  | 'purchase'
  | 'reminder'
  | 'other';

export interface ServiceResult<T> {
  success: boolean;
  data?: T;
  message?: string;
}
