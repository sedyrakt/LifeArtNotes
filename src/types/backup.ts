
export interface BackupMetadata {
  application: string;
  version: string;
  databaseVersion: number;
  createdAt: string;
}

export interface BackupData {
  metadata: BackupMetadata;
  tables: {
    clients: unknown[];
    recouvrements: unknown[];
    banque_operations: unknown[];
    recipes: unknown[];
    recipe_modifications: unknown[];
    client_feedback: unknown[];
    notes: unknown[];
    app_settings: unknown[];
  };
}
