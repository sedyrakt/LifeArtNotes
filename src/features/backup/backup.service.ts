
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';

import { getDatabase } from '../../database';

import {
  BACKUP_FORMAT,
  BACKUP_TABLES,
  BACKUP_VERSION,
  validateBackup,
  type BackupPayload,
  type BackupTableName,
} from './backup.validation';

const INSERT_ORDER: BackupTableName[] = [
  'clients',
  'recouvrements',
  'banque_operations',
  'recipes',
  'recipe_modifications',
  'client_feedback',
  'notes',
  'app_settings',
];

const DELETE_ORDER: BackupTableName[] = [
  'recipe_modifications',
  'recouvrements',
  'banque_operations',
  'client_feedback',
  'notes',
  'recipes',
  'clients',
  'app_settings',
];

function createEmptyTables(): BackupPayload['tables'] {
  return {
    clients: [],
    recouvrements: [],
    banque_operations: [],
    recipes: [],
    recipe_modifications: [],
    client_feedback: [],
    notes: [],
    app_settings: [],
  };
}

export const backupService = {
  async createBackup(): Promise<string> {
    const db = await getDatabase();
    const tables = createEmptyTables();

    for (const table of BACKUP_TABLES) {
      const rows = await db.getAllAsync<Record<string, unknown>>(
        `SELECT * FROM "${table}"`
      );

      tables[table] = rows;
    }

    const payload: BackupPayload = {
      metadata: {
        format: BACKUP_FORMAT,
        version: BACKUP_VERSION,
        app: "LifeArtNotes",
        created_at: new Date().toISOString(),
      },
      tables,
    };

    const json = JSON.stringify(payload, null, 2);

    const directory = FileSystem.documentDirectory;
    if (!directory) {
      throw new Error('Dossier de stockage indisponible.');
    }

    const backupDirectory = `${directory}backups/`;
    const directoryInfo = await FileSystem.getInfoAsync(backupDirectory);

    if (!directoryInfo.exists) {
      await FileSystem.makeDirectoryAsync(backupDirectory, {
        intermediates: true,
      });
    }

    const date = new Date().toISOString().replace(/[:.]/g, '-');
    const fileUri = `${backupDirectory}LifeArtNotes-backup-${date}.json`;

    await FileSystem.writeAsStringAsync(fileUri, json, {
      encoding: FileSystem.EncodingType.UTF8,
    });

    return fileUri;
  },

  async shareBackup(): Promise<string> {
    const fileUri = await this.createBackup();
    const available = await Sharing.isAvailableAsync();

    if (!available) {
      return fileUri;
    }

    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/json',
      dialogTitle: 'Sauvegarder LifeArtNotes',
      UTI: 'public.json',
    });

    return fileUri;
  },

  async pickBackup(): Promise<BackupPayload | null> {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/json', 'application/octet-stream'],
      copyToCacheDirectory: true,
      multiple: false,
    });

    if (result.canceled || !result.assets?.length) {
      return null;
    }

    const fileUri = result.assets[0].uri;
    const content = await FileSystem.readAsStringAsync(fileUri, {
      encoding: FileSystem.EncodingType.UTF8,
    });

    let parsed: unknown;

    try {
      parsed = JSON.parse(content);
    } catch {
      throw new Error('Tsy JSON valide ilay fichier backup.');
    }

    if (!validateBackup(parsed)) {
      throw new Error('Backup invalide na tsy mifanaraka amin’ny LifeArtNotes.');
    }

    return parsed;
  },

  async restoreBackup(payload: BackupPayload): Promise<void> {
    if (!validateBackup(payload)) {
      throw new Error('Backup invalide.');
    }

    const db = await getDatabase();

    // Esorina vetivety ny foreign keys mba hahafahana
    // mamafa sy mamerina ny tables amin'ny filaharana marina.
    await db.execAsync('PRAGMA foreign_keys = OFF;');

    try {
      await db.withExclusiveTransactionAsync(async (transaction) => {
        for (const table of DELETE_ORDER) {
          await transaction.runAsync(`DELETE FROM "${table}"`);
        }

        for (const table of INSERT_ORDER) {
          const rows = payload.tables[table];

          for (const row of rows) {
            const columns = Object.keys(row);

            if (columns.length === 0) continue;

            // Miaro ny anaran'ny colonnes tsy ho SQL injection.
            for (const column of columns) {
              if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(column)) {
                throw new Error(`Colonne invalide : ${column}`);
              }
            }

            const columnSql = columns
              .map((column) => `"${column}"`)
              .join(', ');

            const placeholders = columns.map(() => '?').join(', ');

            const values = columns.map((column) => {
              const value = row[column];

              if (
                value === null ||
                typeof value === 'string' ||
                typeof value === 'number'
              ) {
                return value;
              }

              if (typeof value === 'boolean') {
                return value ? 1 : 0;
              }

              throw new Error(
                `Valeur non supportée dans ${table}.${column}`
              );
            });

            await transaction.runAsync(
              `INSERT INTO "${table}" (${columnSql})
               VALUES (${placeholders})`,
              ...values
            );
          }
        }
      });
    } finally {
      await db.execAsync('PRAGMA foreign_keys = ON;');
    }
  },

  async restoreFromFile(): Promise<boolean> {
    const payload = await this.pickBackup();

    if (!payload) return false;

    await this.restoreBackup(payload);
    return true;
  },
};
