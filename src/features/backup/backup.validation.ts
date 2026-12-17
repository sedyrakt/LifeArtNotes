
export const BACKUP_FORMAT = 'LIFEART_NOTES_BACKUP';
export const BACKUP_VERSION = 1;

export const BACKUP_TABLES = [
  'clients',
  'recouvrements',
  'banque_operations',
  'recipes',
  'recipe_modifications',
  'client_feedback',
  'notes',
  'app_settings',
] as const;

export type BackupTableName = (typeof BACKUP_TABLES)[number];

export type BackupPayload = {
  metadata: {
    format: string;
    version: number;
    app: string;
    created_at: string;
  };
  tables: Record<BackupTableName, Record<string, unknown>[]>;
};

export function validateBackup(value: unknown): value is BackupPayload {
  if (!value || typeof value !== 'object') return false;

  const data = value as Partial<BackupPayload>;

  if (!data.metadata || !data.tables) return false;

  if (data.metadata.format !== BACKUP_FORMAT) return false;
  if (data.metadata.version !== BACKUP_VERSION) return false;
  if (typeof data.metadata.created_at !== 'string') return false;

  for (const table of BACKUP_TABLES) {
    if (!Array.isArray(data.tables[table])) return false;

    for (const row of data.tables[table]) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        return false;
      }
    }
  }

  return true;
}
