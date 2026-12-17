
export const APP_CONFIG = {
  name: "Life's Art Notes",
  version: '1.0.0',
  databaseName: 'life_art_notes.db',
  currency: 'Ar',
  defaultDateFormat: 'dd/MM/yyyy',
} as const;

export const PAYMENT_METHODS = [
  { label: 'Espèces', value: 'especes' },
  { label: 'Chèque', value: 'cheque' },
  { label: 'Mvola', value: 'mvola' },
] as const;

export const FEEDBACK_STATUSES = [
  { label: 'En attente', value: 'pending' },
  { label: 'En cours', value: 'in_progress' },
  { label: 'Terminé', value: 'completed' },
] as const;

export const NOTE_CATEGORIES = [
  { label: 'Général', value: 'general' },
  { label: 'Dépense', value: 'expense' },
  { label: 'Achat', value: 'purchase' },
  { label: 'Rappel', value: 'reminder' },
  { label: 'Autre', value: 'other' },
] as const;
