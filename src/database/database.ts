
/**
 * LIFE'S ART NOTES
 * SQLite Database Connection Manager
 *
 * Android + iOS + Expo Web
 *
 * Version 4 migration
 * Offline 100%
 */

import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

import {
  DATABASE_NAME,
  DATABASE_SCHEMA,
  DATABASE_VERSION,
} from './schema';

import type { SQLiteDatabase } from 'expo-sqlite';

// ======================================================
// DATABASE INSTANCE
// ======================================================

let databaseInstance: SQLiteDatabase | null = null;

let initializationPromise: Promise<SQLiteDatabase> | null = null;

// ======================================================
// REQUIRED TABLES
// ======================================================

const REQUIRED_TABLES = [
  'schema_migrations',
  'clients',
  'recouvrements',
  'recouvrement_depenses',
  'banque_operations',
  'recipes',
  'recipe_modifications',
  'client_feedback',
  'notes',
  'emballages',
  'app_settings',
] as const;

// ======================================================
// REQUIRED EMBALLAGES COLUMNS
// ======================================================

const REQUIRED_EMBALLAGE_COLUMNS = [
  'id',
  'designation',
  'category',
  'size',
  'form',
  'unit',
  'unit_price',
  'supplier',
  'stock_quantity',
  'minimum_stock',
  'purchase_date',
  'observation',
  'is_active',
  'created_at',
  'updated_at',
] as const;

// ======================================================
// ERROR HELPER
// ======================================================

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error);
}

// ======================================================
// TABLE EXISTENCE
// ======================================================

async function tableExists(
  db: SQLiteDatabase,
  tableName: string,
): Promise<boolean> {
  const result = await db.getFirstAsync<{ name: string }>(
    `SELECT name
     FROM sqlite_master
     WHERE type = 'table'
       AND name = ?`,
    tableName,
  );

  return !!result;
}

// ======================================================
// COLUMN EXISTENCE
// ======================================================

async function getTableColumns(
  db: SQLiteDatabase,
  tableName: string,
): Promise<string[]> {
  const columns = await db.getAllAsync<{ name: string }>(
    `PRAGMA table_info("${tableName}")`,
  );

  return columns.map(column => column.name);
}

// ======================================================
// DATABASE MIGRATION
// ======================================================

async function runMigrations(
  db: SQLiteDatabase,
): Promise<void> {

  if (!(await tableExists(db, 'recouvrements'))) {
    throw new Error(
      'La table recouvrements est introuvable.',
    );
  }

  // ----------------------------------------------------
  // 1. Ajouter les colonnes de références manquantes
  // ----------------------------------------------------

  let columns = await getTableColumns(
    db,
    'recouvrements',
  );

  const missingReferenceColumns = [
    'airtel_reference',
    'orange_reference',
  ];

  for (const column of missingReferenceColumns) {
    if (!columns.includes(column)) {
      await db.execAsync(`
        ALTER TABLE recouvrements
        ADD COLUMN ${column} TEXT;
      `);
    }
  }

  // ----------------------------------------------------
  // 2. Vérifier la contrainte de paiement
  // ----------------------------------------------------

  const definition = await db.getFirstAsync<{
    sql: string | null;
  }>(
    `SELECT sql
     FROM sqlite_master
     WHERE type = 'table'
       AND name = 'recouvrements'`,
  );

  const tableSQL = (
    definition?.sql ?? ''
  ).toLowerCase();

  const needsPaymentMigration =
    !tableSQL.includes('airtel_money') ||
    !tableSQL.includes('orange_money');

  // ----------------------------------------------------
  // 3. Migration sécurisée de recouvrements
  // ----------------------------------------------------

  if (needsPaymentMigration) {

    // PRAGMA foreign_keys doit être modifié hors transaction.
    await db.execAsync(
      'PRAGMA foreign_keys = OFF;',
    );

    try {

      await db.withTransactionAsync(async () => {

        // Vérifier que toutes les colonnes nécessaires
        // existent avant de copier les données.
        const currentColumns = await getTableColumns(
          db,
          'recouvrements',
        );

        const requiredColumns = [
          'id',
          'client_id',
          'operation_date',
          'document_number',
          'client_name',
          'amount',
          'payment_method',
          'cheque_number',
          'mvola_reference',
          'observation',
          'created_at',
          'updated_at',
        ];

        const missingColumns = requiredColumns.filter(
          column => !currentColumns.includes(column),
        );

        if (missingColumns.length > 0) {
          throw new Error(
            `Colonnes recouvrements manquantes : ${missingColumns.join(', ')}`,
          );
        }

        // Nouvelle table
        await db.execAsync(`
          CREATE TABLE recouvrements_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,

            client_id INTEGER,

            operation_date TEXT NOT NULL,
            document_number TEXT,
            client_name TEXT NOT NULL,

            amount REAL NOT NULL CHECK(amount > 0),

            payment_method TEXT NOT NULL
              CHECK(payment_method IN (
                'especes',
                'cheque',
                'mvola',
                'airtel_money',
                'orange_money'
              )),

            cheque_number TEXT,
            mvola_reference TEXT,
            airtel_reference TEXT,
            orange_reference TEXT,

            observation TEXT,

            created_at TEXT NOT NULL
              DEFAULT CURRENT_TIMESTAMP,

            updated_at TEXT NOT NULL
              DEFAULT CURRENT_TIMESTAMP,

            FOREIGN KEY (client_id)
              REFERENCES clients(id)
              ON DELETE SET NULL
          );
        `);

        // Colonnes facultatives pour anciennes versions
        const airtelExpression =
          currentColumns.includes('airtel_reference')
            ? 'airtel_reference'
            : 'NULL';

        const orangeExpression =
          currentColumns.includes('orange_reference')
            ? 'orange_reference'
            : 'NULL';

        // Copier les données existantes sans changer les IDs
        await db.execAsync(`
          INSERT INTO recouvrements_new (
            id,
            client_id,
            operation_date,
            document_number,
            client_name,
            amount,
            payment_method,
            cheque_number,
            mvola_reference,
            airtel_reference,
            orange_reference,
            observation,
            created_at,
            updated_at
          )
          SELECT
            id,
            client_id,
            operation_date,
            document_number,
            client_name,
            amount,
            payment_method,
            cheque_number,
            mvola_reference,
            ${airtelExpression},
            ${orangeExpression},
            observation,
            created_at,
            updated_at
          FROM recouvrements;
        `);

        // Supprimer l'ancienne table
        await db.execAsync(`
          DROP TABLE recouvrements;
        `);

        // Remplacer par la nouvelle
        await db.execAsync(`
          ALTER TABLE recouvrements_new
          RENAME TO recouvrements;
        `);

        // Restaurer les index
        await db.execAsync(`
          CREATE INDEX IF NOT EXISTS
            idx_recouvrement_date
          ON recouvrements(operation_date);

          CREATE INDEX IF NOT EXISTS
            idx_recouvrement_client
          ON recouvrements(client_id);

          CREATE INDEX IF NOT EXISTS
            idx_recouvrement_document
          ON recouvrements(document_number);
        `);

      });

    } finally {

      // Réactiver les clés étrangères
      await db.execAsync(
        'PRAGMA foreign_keys = ON;',
      );

    }

    // Vérification après migration
    const foreignKeyErrors = await db.getAllAsync<{
      table: string;
      rowid: number | null;
      parent: string;
      fkid: number;
    }>(
      'PRAGMA foreign_key_check;',
    );

    if (foreignKeyErrors.length > 0) {
      throw new Error(
        `Relations SQLite invalides : ${foreignKeyErrors
          .map(item => item.table)
          .join(', ')}`,
      );
    }
  }

  // ----------------------------------------------------
  // 4. Vérifier la table emballages
  // ----------------------------------------------------

  if (!(await tableExists(db, 'emballages'))) {
    throw new Error(
      'La table emballages est introuvable.',
    );
  }

  // ----------------------------------------------------
  // 5. Vérifier la table dépenses
  // ----------------------------------------------------

  if (!(await tableExists(db, 'recouvrement_depenses'))) {
    throw new Error(
      'La table recouvrement_depenses est introuvable.',
    );
  }
}

// ======================================================
// DATABASE VALIDATION
// ======================================================

async function validateDatabaseSchema(
  db: SQLiteDatabase,
): Promise<void> {

  for (const tableName of REQUIRED_TABLES) {

    if (!(await tableExists(db, tableName))) {
      throw new Error(
        `Table SQLite manquante : ${tableName}`,
      );
    }
  }

  const emballageColumns = await getTableColumns(
    db,
    'emballages',
  );

  const missingColumns =
    REQUIRED_EMBALLAGE_COLUMNS.filter(
      column => !emballageColumns.includes(column),
    );

  if (missingColumns.length > 0) {
    throw new Error(
      `Colonnes manquantes dans emballages : ${missingColumns.join(', ')}`,
    );
  }

  // Vérifier les 5 moyens de paiement
  const definition = await db.getFirstAsync<{
    sql: string | null;
  }>(
    `SELECT sql
     FROM sqlite_master
     WHERE type = 'table'
       AND name = 'recouvrements'`,
  );

  const tableSQL = (
    definition?.sql ?? ''
  ).toLowerCase();

  const paymentMethods = [
    'especes',
    'cheque',
    'mvola',
    'airtel_money',
    'orange_money',
  ];

  for (const method of paymentMethods) {
    if (!tableSQL.includes(method)) {
      throw new Error(
        `Mode de paiement absent du schéma SQLite : ${method}`,
      );
    }
  }
}

// ======================================================
// DATABASE CONFIGURATION
// ======================================================

async function configureDatabase(
  db: SQLiteDatabase,
): Promise<void> {

  await db.execAsync(
    'PRAGMA foreign_keys = ON;',
  );

  if (Platform.OS !== 'web') {

    await db.execAsync(
      'PRAGMA journal_mode = WAL;',
    );

    await db.execAsync(
      'PRAGMA busy_timeout = 5000;',
    );
  }
}

// ======================================================
// INITIALIZE DATABASE
// ======================================================

async function initializeDatabase(): Promise<SQLiteDatabase> {

  let db: SQLiteDatabase | null = null;

  try {

    db = await SQLite.openDatabaseAsync(
      DATABASE_NAME,
    );

    // 1. Configuration
    await configureDatabase(db);

    // 2. Créer les tables absentes
    await db.execAsync(DATABASE_SCHEMA);

    // 3. Migration
    await runMigrations(db);

    // 4. Validation
    await validateDatabaseSchema(db);

    // 5. Enregistrer version 4
    await db.runAsync(
      `INSERT OR REPLACE INTO schema_migrations
       (version, applied_at)
       VALUES (?, ?)`,
      DATABASE_VERSION,
      new Date().toISOString(),
    );

    // 6. Vérifier version
    const result = await db.getFirstAsync<{
      version: number | null;
    }>(
      `SELECT MAX(version) AS version
       FROM schema_migrations`,
    );

    if (
      !result ||
      Number(result.version) !== DATABASE_VERSION
    ) {
      throw new Error(
        'La version de la base de données est invalide.',
      );
    }

    // 7. Test SQLite
    const test = await db.getFirstAsync<{
      result: number;
    }>(
      'SELECT 1 AS result',
    );

    if (test?.result !== 1) {
      throw new Error(
        'Impossible de vérifier la connexion SQLite.',
      );
    }

    databaseInstance = db;

    return db;

  } catch (error) {

    if (db) {
      try {
        await db.closeAsync();
      } catch (closeError) {
        console.error(
          'Erreur fermeture SQLite:',
          closeError,
        );
      }
    }

    databaseInstance = null;

    throw new Error(
      `Erreur initialisation SQLite: ${getErrorMessage(error)}`,
    );
  }
}

// ======================================================
// GET DATABASE
// ======================================================

export async function getDatabase(): Promise<SQLiteDatabase> {

  if (databaseInstance) {
    return databaseInstance;
  }

  if (!initializationPromise) {

    initializationPromise = initializeDatabase()
      .catch(error => {

        initializationPromise = null;
        databaseInstance = null;

        throw error;
      });
  }

  return initializationPromise;
}

// ======================================================
// CLOSE DATABASE
// ======================================================

export async function closeDatabase(): Promise<void> {

  if (initializationPromise) {
    await initializationPromise.catch(
      () => undefined,
    );
  }

  if (!databaseInstance) {
    initializationPromise = null;
    return;
  }

  const db = databaseInstance;

  databaseInstance = null;
  initializationPromise = null;

  try {
    await db.closeAsync();
  } catch (error) {
    throw new Error(
      `Erreur fermeture SQLite: ${getErrorMessage(error)}`,
    );
  }
}

// ======================================================
// DATABASE HEALTH CHECK
// ======================================================

export async function checkDatabase(): Promise<boolean> {

  try {

    const db = await getDatabase();

    const result = await db.getFirstAsync<{
      result: number;
    }>(
      'SELECT 1 AS result',
    );

    return result?.result === 1;

  } catch (error) {

    console.error(
      'Database health check failed:',
      error,
    );

    return false;
  }
}

// ======================================================
// CHECK EMBALLAGES
// ======================================================

export async function checkEmballagesTable(): Promise<boolean> {

  try {

    const db = await getDatabase();

    if (!(await tableExists(db, 'emballages'))) {
      return false;
    }

    const result = await db.getFirstAsync<{
      result: number;
    }>(
      'SELECT COUNT(*) AS result FROM emballages',
    );

    return result !== null;

  } catch (error) {

    console.error(
      'Emballages table check failed:',
      error,
    );

    return false;
  }
}

// ======================================================
// DATABASE INFORMATION
// ======================================================

export async function getDatabaseInfo(): Promise<{
  name: string;
  version: number;
  connected: boolean;
  platform: string;
  emballagesAvailable: boolean;
  tables: readonly string[];
}> {

  const connected = await checkDatabase();

  const emballagesAvailable = connected
    ? await checkEmballagesTable()
    : false;

  return {
    name: DATABASE_NAME,
    version: DATABASE_VERSION,
    connected,
    platform: Platform.OS,
    emballagesAvailable,
    tables: REQUIRED_TABLES,
  };
}

// ======================================================
// TRANSACTION HELPER
// ======================================================

export async function executeTransaction<T>(
  callback: (db: SQLiteDatabase) => Promise<T>,
): Promise<T> {

  const db = await getDatabase();

  let result!: T;

  await db.withTransactionAsync(async () => {
    result = await callback(db);
  });

  return result;
}

// ======================================================
// INITIALIZATION STATUS
// ======================================================

export function isDatabaseInitialized(): boolean {
  return databaseInstance !== null;
}

export function isDatabaseInitializing(): boolean {
  return (
    initializationPromise !== null &&
    databaseInstance === null
  );
}
