
/**
 * LIFE'S ART NOTES
 * Database Public API
 * database/index.ts
 */

// Database connection
export {
  getDatabase,
  closeDatabase,
  checkDatabase,
  getDatabaseInfo,
  executeTransaction,
  checkEmballagesTable,
  isDatabaseInitialized,
  isDatabaseInitializing,
} from './database';

// Database configuration
export {
  DATABASE_NAME,
  DATABASE_VERSION,
  DATABASE_SCHEMA,
} from './schema';

// SQLite types
export type {
  SQLiteDatabase,
} from 'expo-sqlite';
