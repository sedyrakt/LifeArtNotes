
/**
 * LIFE'S ART NOTES
 * DATABASE BACKUP & RESTORE SERVICE
 *
 * - Export SQLite vers JSON
 * - Import JSON
 * - Correction URI Android
 * - Lecture avec FileSystem + fallback fetch
 * - Validation stricte
 * - Restauration transactionnelle
 * - Offline 100%
 */

import * as SQLite from 'expo-sqlite';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';

import { getDatabase } from '../database';
import {
  DATABASE_NAME,
  DATABASE_VERSION,
} from '../database/schema';

// ======================================================
// CONSTANTES
// ======================================================

const BACKUP_FORMAT = 'LIFE_ART_NOTES_BACKUP';

const TABLES = [
  'schema_migrations',
  'clients',
  'recouvrements',
  'recouvrement_sequences',
  'recouvrement_depenses',
  'banque_operations',
  'recipes',
  'recipe_modifications',
  'client_feedback',
  'notes',
  'emballages',
  'app_settings',
] as const;

type TableName = typeof TABLES[number];

interface BackupTable {
  columns: string[];
  rows: Record<string, unknown>[];
}

interface BackupData {
  format: string;
  app: string;
  database: string;
  databaseVersion: number;
  createdAt: string;
  tables: Record<string, BackupTable>;
  statistics: {
    totalTables: number;
    totalRecords: number;
  };
}

// ======================================================
// HELPERS
// ======================================================

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error);
}

function isObject(
  value: unknown,
): value is Record<string, any> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );
}

function quoteIdentifier(value: string): string {
  if (!/^[a-zA-Z0-9_]+$/.test(value)) {
    throw new Error('Nom de colonne SQLite invalide.');
  }

  return `"${value}"`;
}

/**
 * Corrige les URI Android de type :
 * file://data/user/...
 *
 * En URI file, le chemin absolu Android
 * doit normalement commencer par :
 * file:///data/user/...
 */
function normalizeFileUri(uri: string): string {
  if (!uri || typeof uri !== 'string') {
    throw new Error('Adresse du fichier invalide.');
  }

  let normalized = uri.trim();

  if (normalized.startsWith('file://')) {
    const path = normalized.substring('file://'.length);

    if (path.startsWith('/')) {
      normalized = `file://${path}`;
    } else {
      normalized = `file:///${path}`;
    }
  }

  return normalized;
}

/**
 * Lecture robuste d'un fichier JSON Android.
 *
 * 1. Normalisation URI.
 * 2. Lecture expo-file-system.
 * 3. Fallback fetch si nécessaire.
 */
async function readBackupFile(uri: string): Promise<string> {
  const normalizedUri = normalizeFileUri(uri);

  let firstError: unknown = null;

  // Première méthode : Expo FileSystem
  try {
    const content = await FileSystem.readAsStringAsync(
      normalizedUri,
      {
        encoding: 'utf8',
      },
    );

    if (content && content.trim().length > 0) {
      return content;
    }

    throw new Error('Le fichier de sauvegarde est vide.');
  } catch (error) {
    firstError = error;
  }

  // Deuxième méthode : fetch
  try {
    const response = await fetch(normalizedUri);

    if (!response.ok) {
      throw new Error(
        `Impossible de lire le fichier (${response.status}).`,
      );
    }

    const content = await response.text();

    if (!content || content.trim().length === 0) {
      throw new Error('Le fichier de sauvegarde est vide.');
    }

    return content;
  } catch (fallbackError) {
    throw new Error(
      `Lecture du fichier impossible. ` +
      `FileSystem : ${getErrorMessage(firstError)}. ` +
      `Fetch : ${getErrorMessage(fallbackError)}`,
    );
  }
}

// ======================================================
// CREATE BACKUP DATA
// ======================================================

export async function createBackupData(): Promise<BackupData> {
  const db = await getDatabase();

  const tables: Record<string, BackupTable> = {};

  let totalRecords = 0;

  for (const tableName of TABLES) {
    const columnsInfo = await db.getAllAsync<{
      name: string;
    }>(
      `PRAGMA table_info(${quoteIdentifier(tableName)})`,
    );

    if (columnsInfo.length === 0) {
      throw new Error(
        `Table introuvable : ${tableName}`,
      );
    }

    const columns = columnsInfo.map(
      column => column.name,
    );

    const rows = await db.getAllAsync<Record<string, unknown>>(
      `SELECT * FROM ${quoteIdentifier(tableName)}`,
    );

    tables[tableName] = {
      columns,
      rows,
    };

    totalRecords += rows.length;
  }

  return {
    format: BACKUP_FORMAT,
    app: "LIFE'S ART NOTES",
    database: DATABASE_NAME,
    databaseVersion: DATABASE_VERSION,
    createdAt: new Date().toISOString(),
    tables,
    statistics: {
      totalTables: TABLES.length,
      totalRecords,
    },
  };
}

// ======================================================
// EXPORT JSON FILE
// ======================================================

export async function exportDatabaseBackup(): Promise<{
  fileUri: string;
  createdAt: string;
  totalRecords: number;
}> {
  try {
    const backup = await createBackupData();

    const json = JSON.stringify(
      backup,
      null,
      2,
    );

    if (!FileSystem.cacheDirectory) {
      throw new Error(
        'Répertoire temporaire indisponible.',
      );
    }

    const timestamp = backup.createdAt
      .replace(/[:.]/g, '-');

    const filename =
      `LIFE_ART_NOTES_BACKUP_${timestamp}.json`;

    const fileUri =
      `${FileSystem.cacheDirectory}${filename}`;

    await FileSystem.writeAsStringAsync(
      fileUri,
      json,
      {
        encoding: 'utf8',
      },
    );

    const fileInfo =
      await FileSystem.getInfoAsync(fileUri);

    if (!fileInfo.exists) {
      throw new Error(
        'Le fichier de sauvegarde n’a pas été créé.',
      );
    }

    const sharingAvailable =
      await Sharing.isAvailableAsync();

    if (!sharingAvailable) {
      throw new Error(
        'Le partage de fichiers n’est pas disponible sur cet appareil.',
      );
    }

    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/json',
      dialogTitle: 'Sauvegarder LIFE’S ART NOTES',
      UTI: 'public.json',
    });

    return {
      fileUri,
      createdAt: backup.createdAt,
      totalRecords: backup.statistics.totalRecords,
    };
  } catch (error) {
    throw new Error(
      `Erreur de sauvegarde : ${getErrorMessage(error)}`,
    );
  }
}

// ======================================================
// VALIDATE BACKUP
// ======================================================

function validateBackup(
  data: unknown,
): asserts data is BackupData {
  if (!isObject(data)) {
    throw new Error(
      'Le fichier sélectionné n’est pas un JSON valide.',
    );
  }

  if (data.format !== BACKUP_FORMAT) {
    throw new Error(
      'Format de sauvegarde non reconnu.',
    );
  }

  if (data.app !== "LIFE'S ART NOTES") {
    throw new Error(
      'Cette sauvegarde ne provient pas de LIFE’S ART NOTES.',
    );
  }

  if (data.database !== DATABASE_NAME) {
    throw new Error(
      'Le fichier appartient à une autre base de données.',
    );
  }

  if (
    Number(data.databaseVersion) !== DATABASE_VERSION
  ) {
    throw new Error(
      `Version incompatible. Version actuelle : ${DATABASE_VERSION}, ` +
      `version du fichier : ${String(data.databaseVersion)}.`,
    );
  }

  if (!isObject(data.tables)) {
    throw new Error(
      'La structure des tables est invalide.',
    );
  }

  for (const tableName of TABLES) {
    const table = data.tables[tableName];

    if (!isObject(table)) {
      throw new Error(
        `Table absente du backup : ${tableName}`,
      );
    }

    if (
      !Array.isArray(table.columns) ||
      !Array.isArray(table.rows)
    ) {
      throw new Error(
        `Données invalides dans la table : ${tableName}`,
      );
    }

    if (
      !table.columns.every(
        (column: unknown) => typeof column === 'string',
      )
    ) {
      throw new Error(
        `Colonnes invalides dans : ${tableName}`,
      );
    }

    for (const row of table.rows) {
      if (!isObject(row)) {
        throw new Error(
          `Enregistrement invalide dans : ${tableName}`,
        );
      }

      const rowColumns = Object.keys(row);

      if (
        rowColumns.length !== table.columns.length ||
        !table.columns.every(
          (column: string) => rowColumns.includes(column),
        )
      ) {
        throw new Error(
          `Structure d’enregistrement incorrecte dans : ${tableName}`,
        );
      }
    }
  }

  if (
    typeof data.createdAt !== 'string' ||
    Number.isNaN(Date.parse(data.createdAt))
  ) {
    throw new Error(
      'Date de sauvegarde invalide.',
    );
  }
}

// ======================================================
// CHECK DATABASE SCHEMA
// ======================================================

async function checkDatabaseSchema(
  backup: BackupData,
  db: SQLite.SQLiteDatabase,
): Promise<void> {
  for (const tableName of TABLES) {
    const currentColumns =
      await db.getAllAsync<{ name: string }>(
        `PRAGMA table_info(${quoteIdentifier(tableName)})`,
      );

    if (currentColumns.length === 0) {
      throw new Error(
        `Table introuvable dans la base actuelle : ${tableName}.`,
      );
    }

    const expected = currentColumns
      .map(column => column.name)
      .sort();

    const received = [
      ...backup.tables[tableName].columns,
    ].sort();

    if (
      expected.length !== received.length ||
      !expected.every(
        (column, index) => column === received[index],
      )
    ) {
      throw new Error(
        `Schéma incompatible pour la table ${tableName}.`,
      );
    }
  }
}

// ======================================================
// RESTORE DATABASE
// ======================================================

export async function restoreDatabaseBackup(
  fileUri: string,
): Promise<{
  createdAt: string;
  totalRecords: number;
}> {
  try {
    // 1. Lire le fichier avec URI corrigée
    const content = await readBackupFile(fileUri);

    // 2. Parser JSON
    let parsed: unknown;

    try {
      parsed = JSON.parse(content);
    } catch {
      throw new Error(
        'Le fichier sélectionné contient un JSON invalide.',
      );
    }

    // 3. Validation
    validateBackup(parsed);

    const backup = parsed;

    // 4. Connexion SQLite
    const db = await getDatabase();

    // 5. Vérification stricte du schéma
    await checkDatabaseSchema(backup, db);

    // 6. Ordre de suppression :
    // enfants avant parents
    const deleteOrder: TableName[] = [
      'app_settings',
      'emballages',
      'notes',
      'client_feedback',
      'recipe_modifications',
      'recipes',
      'banque_operations',
      'recouvrement_depenses',
      'recouvrement_sequences',
      'recouvrements',
      'clients',
      'schema_migrations',
    ];

    // 7. Ordre d'insertion :
    // parents avant enfants
    const insertOrder: TableName[] = [
      'schema_migrations',
      'clients',
      'recouvrements',
      'recouvrement_sequences',
      'recouvrement_depenses',
      'banque_operations',
      'recipes',
      'recipe_modifications',
      'client_feedback',
      'notes',
      'emballages',
      'app_settings',
    ];

    // 8. Transaction SQLite
    await db.withTransactionAsync(async () => {
      // Vider les anciennes données
      for (const tableName of deleteOrder) {
        await db.runAsync(
          `DELETE FROM ${quoteIdentifier(tableName)}`,
        );
      }

      // Restaurer les enregistrements
      for (const tableName of insertOrder) {
        const table = backup.tables[tableName];

        if (table.rows.length === 0) {
          continue;
        }

        const columns = table.columns
          .map(quoteIdentifier)
          .join(', ');

        const placeholders = table.columns
          .map(() => '?')
          .join(', ');

        const sql =
          `INSERT INTO ${quoteIdentifier(tableName)} ` +
          `(${columns}) VALUES (${placeholders})`;

        for (const row of table.rows) {
          const values = table.columns.map(
            column => row[column],
          );

          await db.runAsync(
            sql,
            ...(values as SQLite.SQLiteBindValue[]),
          );
        }
      }

      // Vérification des clés étrangères
      const foreignKeyErrors =
        await db.getAllAsync<{
          table: string;
          rowid: number | null;
          parent: string;
          fkid: number;
        }>(
          'PRAGMA foreign_key_check',
        );

      if (foreignKeyErrors.length > 0) {
        throw new Error(
          `Relations SQLite invalides : ${
            foreignKeyErrors
              .map(item => item.table)
              .join(', ')
          }`,
        );
      }

      // Vérification des quantités restaurées
      for (const tableName of TABLES) {
        const result =
          await db.getFirstAsync<{ total: number }>(
            `SELECT COUNT(*) AS total FROM ${quoteIdentifier(tableName)}`,
          );

        const expectedCount =
          backup.tables[tableName].rows.length;

        if (
          Number(result?.total ?? 0) !== expectedCount
        ) {
          throw new Error(
            `Vérification échouée pour ${tableName}.`,
          );
        }
      }
    });

    return {
      createdAt: backup.createdAt,
      totalRecords:
        backup.statistics?.totalRecords ??
        TABLES.reduce(
          (total, table) =>
            total + backup.tables[table].rows.length,
          0,
        ),
    };
  } catch (error) {
    throw new Error(
      `Restauration impossible : ${getErrorMessage(error)}`,
    );
  }
}

// ======================================================
// PICK BACKUP FILE
// ======================================================

export async function pickBackupFile(): Promise<string | null> {
  try {
    const result =
      await DocumentPicker.getDocumentAsync({
        type: [
          'application/json',
          'text/json',
          'application/octet-stream',
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });

    if (result.canceled || !result.assets?.length) {
      return null;
    }

    const asset = result.assets[0];

    if (!asset.uri) {
      throw new Error(
        'Le fichier sélectionné ne possède pas d’adresse valide.',
      );
    }

    // Normaliser l'URI avant de la retourner
    const normalizedUri = normalizeFileUri(asset.uri);

    // Vérifier le type du fichier si disponible
    if (
      asset.name &&
      !asset.name.toLowerCase().endsWith('.json')
    ) {
      throw new Error(
        'Veuillez sélectionner un fichier de sauvegarde JSON.',
      );
    }

    return normalizedUri;
  } catch (error) {
    throw new Error(
      `Sélection du fichier impossible : ${getErrorMessage(error)}`,
    );
  }
}
