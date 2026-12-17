
import { getDatabase } from '../database';

// =====================================================
// TYPES
// =====================================================

export interface BanqueInput {
  operation_date: string;
  initial_balance?: number;
  credit_amount?: number;
  withdrawal_amount?: number;
  observation?: string;
}

export interface BanqueRecord extends BanqueInput {
  id: number;
  remaining_balance: number;
  created_at: string;
  updated_at: string;
}

export interface BanqueSummary {
  initial_balance: number;
  total_credit: number;
  total_withdrawal: number;
  current_balance: number;
  operations_count: number;
}

// =====================================================
// HELPERS
// =====================================================

const getNow = () => new Date().toISOString();

function validateDate(value: string) {
  if (!value?.trim()) {
    throw new Error('Ampidiro ny datin’ny opération.');
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('Format date invalide. Ampiasao AAAA-MM-JJ.');
  }

  // Fanamarinana daty araka ny calendrier, tsy mampiasa
  // toISOString() satria mety hiteraka décalage UTC.
  const [year, month, day] = value
    .split('-')
    .map(Number);

  const daysInMonth =
    month >= 1 && month <= 12
      ? new Date(Date.UTC(year, month, 0)).getUTCDate()
      : 0;

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    year < 1000 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth
  ) {
    throw new Error('Daty tsy valide.');
  }
}

function validateBanque(input: BanqueInput) {
  validateDate(input.operation_date);

  const credit = Number(input.credit_amount ?? 0);
  const withdrawal = Number(input.withdrawal_amount ?? 0);

  if (
    !Number.isFinite(credit) ||
    !Number.isFinite(withdrawal) ||
    credit < 0 ||
    withdrawal < 0
  ) {
    throw new Error('Montant invalide.');
  }

  if (credit === 0 && withdrawal === 0) {
    throw new Error('Ampidiro ny montant crédit na retrait.');
  }

  if (credit > 0 && withdrawal > 0) {
    throw new Error(
      'Crédit sy retrait dia opération roa samy hafa.',
    );
  }

  if (
    input.initial_balance !== undefined &&
    (
      !Number.isFinite(Number(input.initial_balance)) ||
      Number(input.initial_balance) < 0
    )
  ) {
    throw new Error('Solde initial invalide.');
  }
}

// =====================================================
// RECALCULATE BALANCES
// =====================================================

/**
 * Recalcul automatique ny solde rehetra.
 *
 * - Ny opération voalohany araka ny daty no mitahiry
 *   ny solde initial.
 * - Ny opération manaraka dia mandray ny solde
 *   farany tamin'ny opération teo aloha.
 * - Solde = solde précédent + crédit - retrait.
 */
async function recalculateBalances(): Promise<void> {
  const db = await getDatabase();

  const rows = await db.getAllAsync<BanqueRecord>(
    `SELECT *
     FROM banque_operations
     ORDER BY operation_date ASC, id ASC`,
  );

  let currentBalance = 0;

  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];

    const openingBalance =
      index === 0
        ? Number(row.initial_balance ?? 0)
        : currentBalance;

    const credit = Number(row.credit_amount ?? 0);
    const withdrawal = Number(row.withdrawal_amount ?? 0);

    currentBalance =
      openingBalance + credit - withdrawal;

    await db.runAsync(
      `UPDATE banque_operations
       SET initial_balance = ?,
           remaining_balance = ?,
           updated_at = ?
       WHERE id = ?`,
      openingBalance,
      currentBalance,
      getNow(),
      row.id,
    );
  }
}

// =====================================================
// GET ALL OPERATIONS
// =====================================================

/**
 * Maka ny opérations rehetra.
 * Trié araka ny daty DESC.
 */
export async function getBanqueOperations(): Promise<BanqueRecord[]> {
  const db = await getDatabase();

  return db.getAllAsync<BanqueRecord>(
    `SELECT *
     FROM banque_operations
     ORDER BY operation_date DESC, id DESC`,
  );
}

// =====================================================
// GET OPERATION BY ID
// =====================================================

/**
 * Maka opération iray amin'ny ID.
 */
export async function getBanqueOperationById(
  id: number,
): Promise<BanqueRecord | null> {
  const db = await getDatabase();

  const result = await db.getFirstAsync<BanqueRecord>(
    `SELECT *
     FROM banque_operations
     WHERE id = ?
     LIMIT 1`,
    id,
  );

  return result ?? null;
}

// =====================================================
// CREATE OPERATION
// =====================================================

/**
 * Ajouter crédit na retrait vaovao.
 *
 * Raha mbola tsy misy opération:
 * - initial_balance dia ampidirina.
 *
 * Raha efa misy opération:
 * - ny solde farany no ampiasaina.
 */
export async function createBanqueOperation(
  input: BanqueInput,
): Promise<number> {
  validateBanque(input);

  const db = await getDatabase();

  const existing = await db.getFirstAsync<{ total: number }>(
    `SELECT COUNT(*) AS total
     FROM banque_operations`,
  );

  const isFirst = Number(existing?.total ?? 0) === 0;

  const openingBalance = isFirst
    ? Number(input.initial_balance ?? 0)
    : 0;

  const now = getNow();

  const result = await db.runAsync(
    `INSERT INTO banque_operations (
      operation_date,
      initial_balance,
      credit_amount,
      withdrawal_amount,
      remaining_balance,
      observation,
      created_at,
      updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    input.operation_date,
    openingBalance,
    Number(input.credit_amount ?? 0),
    Number(input.withdrawal_amount ?? 0),
    0,
    input.observation?.trim() ?? '',
    now,
    now,
  );

  await recalculateBalances();

  return result.lastInsertRowId;
}

// =====================================================
// UPDATE OPERATION
// =====================================================

/**
 * Modifier opération existante.
 *
 * Tsy ovaina ny initial_balance rehefa manova opération,
 * fa ny recalculBalances no mikajy indray ny soldes.
 */
export async function updateBanqueOperation(
  id: number,
  input: BanqueInput,
): Promise<void> {
  validateBanque(input);

  const db = await getDatabase();

  const existing = await db.getFirstAsync<BanqueRecord>(
    `SELECT *
     FROM banque_operations
     WHERE id = ?
     LIMIT 1`,
    id,
  );

  if (!existing) {
    throw new Error('Opération bancaire introuvable.');
  }

  await db.runAsync(
    `UPDATE banque_operations
     SET operation_date = ?,
         credit_amount = ?,
         withdrawal_amount = ?,
         observation = ?,
         updated_at = ?
     WHERE id = ?`,
    input.operation_date,
    Number(input.credit_amount ?? 0),
    Number(input.withdrawal_amount ?? 0),
    input.observation?.trim() ?? '',
    getNow(),
    id,
  );

  await recalculateBalances();
}

// =====================================================
// DELETE OPERATION
// =====================================================

/**
 * Supprimer opération.
 * Recalculer automatiquement ny soldes sisa.
 */
export async function deleteBanqueOperation(
  id: number,
): Promise<void> {
  const db = await getDatabase();

  const existing = await db.getFirstAsync<{ id: number }>(
    `SELECT id
     FROM banque_operations
     WHERE id = ?
     LIMIT 1`,
    id,
  );

  if (!existing) {
    throw new Error('Opération bancaire introuvable.');
  }

  await db.runAsync(
    `DELETE FROM banque_operations
     WHERE id = ?`,
    id,
  );

  await recalculateBalances();
}

// =====================================================
// GET CURRENT BANK BALANCE
// =====================================================

/**
 * Maka ny solde bancaire actuel.
 */
export async function getCurrentBankBalance(): Promise<number> {
  const db = await getDatabase();

  const result = await db.getFirstAsync<{ balance: number }>(
    `SELECT remaining_balance AS balance
     FROM banque_operations
     ORDER BY operation_date DESC, id DESC
     LIMIT 1`,
  );

  return Number(result?.balance ?? 0);
}

// =====================================================
// GET BANK SUMMARY
// =====================================================

/**
 * Résumé général:
 * - Solde initial
 * - Total crédit
 * - Total retrait
 * - Solde actuel
 * - Nombre opérations
 */
export async function getBanqueSummary(): Promise<BanqueSummary> {
  const db = await getDatabase();

  const result = await db.getFirstAsync<{
    total_credit: number | null;
    total_withdrawal: number | null;
    operations_count: number | null;
  }>(
    `SELECT
       COALESCE(SUM(credit_amount), 0) AS total_credit,
       COALESCE(SUM(withdrawal_amount), 0) AS total_withdrawal,
       COUNT(*) AS operations_count
     FROM banque_operations`,
  );

  const firstOperation = await db.getFirstAsync<{
    initial_balance: number | null;
  }>(
    `SELECT initial_balance
     FROM banque_operations
     ORDER BY operation_date ASC, id ASC
     LIMIT 1`,
  );

  const currentBalance = await getCurrentBankBalance();

  return {
    initial_balance: Number(firstOperation?.initial_balance ?? 0),
    total_credit: Number(result?.total_credit ?? 0),
    total_withdrawal: Number(result?.total_withdrawal ?? 0),
    current_balance: currentBalance,
    operations_count: Number(result?.operations_count ?? 0),
  };
}

// =====================================================
// SEARCH OPERATIONS
// =====================================================

/**
 * Recherche par date, observation et montant.
 */
export async function searchBanqueOperations(
  query: string,
): Promise<BanqueRecord[]> {
  const db = await getDatabase();

  const value = query.trim();

  if (!value) {
    return getBanqueOperations();
  }

  const searchValue = `%${value}%`;

  return db.getAllAsync<BanqueRecord>(
    `SELECT *
     FROM banque_operations
     WHERE operation_date LIKE ?
        OR observation LIKE ?
        OR CAST(credit_amount AS TEXT) LIKE ?
        OR CAST(withdrawal_amount AS TEXT) LIKE ?
        OR CAST(remaining_balance AS TEXT) LIKE ?
     ORDER BY operation_date DESC, id DESC`,
    searchValue,
    searchValue,
    searchValue,
    searchValue,
    searchValue,
  );
}

// =====================================================
// GET OPERATIONS BY DATE RANGE
// =====================================================

/**
 * Maka opérations eo anelanelan'ny daty roa.
 */
export async function getBanqueOperationsByDateRange(
  startDate: string,
  endDate: string,
): Promise<BanqueRecord[]> {
  validateDate(startDate);
  validateDate(endDate);

  if (startDate > endDate) {
    throw new Error('La date de début doit précéder la date de fin.');
  }

  const db = await getDatabase();

  return db.getAllAsync<BanqueRecord>(
    `SELECT *
     FROM banque_operations
     WHERE operation_date BETWEEN ? AND ?
     ORDER BY operation_date DESC, id DESC`,
    startDate,
    endDate,
  );
}
