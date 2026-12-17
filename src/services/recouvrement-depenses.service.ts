
/**
 * LIFE'S ART NOTES
 * Recouvrement Expenses Service
 *
 * Gestion des dépenses liées aux paiements clients.
 * Offline 100% - SQLite
 */

import { getDatabase } from '../database';

/* =====================================================
   TYPES
===================================================== */

export type RecouvrementExpenseCategory =
  | 'purchase'
  | 'transport'
  | 'urgent'
  | 'supplies'
  | 'other';

export interface RecouvrementExpenseInput {
  recouvrement_id: number;
  expense_date: string;
  designation: string;
  amount: number;
  category?: RecouvrementExpenseCategory;
  observation?: string;
}

export interface RecouvrementExpenseRecord
  extends RecouvrementExpenseInput {
  id: number;
  created_at: string;
  updated_at: string;
}

export interface RecouvrementExpenseSummary {
  recouvrement_id: number;
  received_amount: number;
  total_expenses: number;
  remaining_amount: number;
  expense_count: number;
}

/* =====================================================
   DATABASE TABLE INITIALIZATION
===================================================== */

async function ensureExpenseTable() {
  const db = await getDatabase();

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS recouvrement_depenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,

      recouvrement_id INTEGER NOT NULL,

      expense_date TEXT NOT NULL,
      designation TEXT NOT NULL,

      amount REAL NOT NULL CHECK(amount > 0),

      category TEXT NOT NULL DEFAULT 'other',

      observation TEXT,

      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

      FOREIGN KEY (recouvrement_id)
        REFERENCES recouvrements(id)
        ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_recouvrement_depenses
    ON recouvrement_depenses(recouvrement_id, expense_date);
  `);

  return db;
}

/* =====================================================
   VALIDATION
===================================================== */

function validateExpense(input: RecouvrementExpenseInput) {
  if (
    !Number.isInteger(input.recouvrement_id) ||
    input.recouvrement_id <= 0
  ) {
    throw new Error('Recouvrement invalide.');
  }

  if (!input.expense_date?.trim()) {
    throw new Error('Ampidiro ny datin’ny dépense.');
  }

  if (!input.designation?.trim()) {
    throw new Error('Ampidiro ny anton’ny dépense.');
  }

  if (
    !Number.isFinite(input.amount) ||
    input.amount <= 0
  ) {
    throw new Error('Tokony ho mihoatra ny 0 ny montant.');
  }

  const categories: RecouvrementExpenseCategory[] = [
    'purchase',
    'transport',
    'urgent',
    'supplies',
    'other',
  ];

  if (
    input.category &&
    !categories.includes(input.category)
  ) {
    throw new Error('Catégorie de dépense invalide.');
  }
}

/* =====================================================
   INTERNAL BALANCE
===================================================== */

async function getExpenseTotals(
  recouvrementId: number,
) {
  const db = await ensureExpenseTable();

  const result = await db.getFirstAsync<{
    total: number;
    count: number;
  }>(
    `SELECT
       COALESCE(SUM(amount), 0) AS total,
       COUNT(*) AS count
     FROM recouvrement_depenses
     WHERE recouvrement_id = ?`,
    recouvrementId,
  );

  return {
    total: Number(result?.total ?? 0),
    count: Number(result?.count ?? 0),
  };
}

/* =====================================================
   GET EXPENSES
===================================================== */

export async function getRecouvrementDepenses(
  recouvrementId: number,
): Promise<RecouvrementExpenseRecord[]> {
  const db = await ensureExpenseTable();

  return db.getAllAsync<RecouvrementExpenseRecord>(
    `SELECT *
     FROM recouvrement_depenses
     WHERE recouvrement_id = ?
     ORDER BY expense_date DESC, id DESC`,
    recouvrementId,
  );
}

/* =====================================================
   GET ONE EXPENSE
===================================================== */

export async function getRecouvrementDepenseById(
  id: number,
): Promise<RecouvrementExpenseRecord | null> {
  const db = await ensureExpenseTable();

  return db.getFirstAsync<RecouvrementExpenseRecord>(
    `SELECT *
     FROM recouvrement_depenses
     WHERE id = ?`,
    id,
  );
}

/* =====================================================
   GET SUMMARY
===================================================== */

export async function getRecouvrementExpenseSummary(
  recouvrementId: number,
): Promise<RecouvrementExpenseSummary> {
  const db = await ensureExpenseTable();

  const recouvrement = await db.getFirstAsync<{
    id: number;
    amount: number;
  }>(
    `SELECT id, amount
     FROM recouvrements
     WHERE id = ?`,
    recouvrementId,
  );

  if (!recouvrement) {
    throw new Error('Recouvrement introuvable.');
  }

  const expenses = await getExpenseTotals(recouvrementId);

  const received = Number(recouvrement.amount);
  const remaining = received - expenses.total;

  return {
    recouvrement_id: recouvrementId,
    received_amount: received,
    total_expenses: expenses.total,
    remaining_amount: Math.max(0, remaining),
    expense_count: expenses.count,
  };
}

/* =====================================================
   CREATE EXPENSE
===================================================== */

export async function createRecouvrementDepense(
  input: RecouvrementExpenseInput,
): Promise<number> {
  validateExpense(input);

  const db = await ensureExpenseTable();

  const recouvrement = await db.getFirstAsync<{
    id: number;
    amount: number;
  }>(
    `SELECT id, amount
     FROM recouvrements
     WHERE id = ?`,
    input.recouvrement_id,
  );

  if (!recouvrement) {
    throw new Error('Recouvrement introuvable.');
  }

  const totals = await getExpenseTotals(
    input.recouvrement_id,
  );

  const remaining =
    Number(recouvrement.amount) - totals.total;

  if (input.amount > remaining) {
    throw new Error(
      `Dépense trop élevée. Reste disponible : ${remaining.toLocaleString('fr-FR')} Ar.`,
    );
  }

  const now = new Date().toISOString();

  const result = await db.runAsync(
    `INSERT INTO recouvrement_depenses (
      recouvrement_id,
      expense_date,
      designation,
      amount,
      category,
      observation,
      created_at,
      updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    input.recouvrement_id,
    input.expense_date,
    input.designation.trim(),
    input.amount,
    input.category ?? 'other',
    input.observation?.trim() ?? '',
    now,
    now,
  );

  return result.lastInsertRowId;
}

/* =====================================================
   UPDATE EXPENSE
===================================================== */

export async function updateRecouvrementDepense(
  id: number,
  input: RecouvrementExpenseInput,
): Promise<void> {
  validateExpense(input);

  const db = await ensureExpenseTable();

  const existing = await db.getFirstAsync<{
    id: number;
    recouvrement_id: number;
  }>(
    `SELECT id, recouvrement_id
     FROM recouvrement_depenses
     WHERE id = ?`,
    id,
  );

  if (!existing) {
    throw new Error('Dépense introuvable.');
  }

  if (existing.recouvrement_id !== input.recouvrement_id) {
    throw new Error(
      'Tsy azo afindra amin’ny recouvrement hafa ity dépense ity.',
    );
  }

  const recouvrement = await db.getFirstAsync<{
    amount: number;
  }>(
    `SELECT amount
     FROM recouvrements
     WHERE id = ?`,
    input.recouvrement_id,
  );

  if (!recouvrement) {
    throw new Error('Recouvrement introuvable.');
  }

  const totals = await db.getFirstAsync<{
    total: number;
  }>(
    `SELECT COALESCE(SUM(amount), 0) AS total
     FROM recouvrement_depenses
     WHERE recouvrement_id = ?
       AND id != ?`,
    input.recouvrement_id,
    id,
  );

  const otherExpenses = Number(totals?.total ?? 0);
  const remaining =
    Number(recouvrement.amount) - otherExpenses;

  if (input.amount > remaining) {
    throw new Error(
      `Dépense trop élevée. Reste disponible : ${remaining.toLocaleString('fr-FR')} Ar.`,
    );
  }

  await db.runAsync(
    `UPDATE recouvrement_depenses SET
      expense_date = ?,
      designation = ?,
      amount = ?,
      category = ?,
      observation = ?,
      updated_at = ?
     WHERE id = ?`,
    input.expense_date,
    input.designation.trim(),
    input.amount,
    input.category ?? 'other',
    input.observation?.trim() ?? '',
    new Date().toISOString(),
    id,
  );
}

/* =====================================================
   DELETE EXPENSE
===================================================== */

export async function deleteRecouvrementDepense(
  id: number,
): Promise<void> {
  const db = await ensureExpenseTable();

  await db.runAsync(
    `DELETE FROM recouvrement_depenses
     WHERE id = ?`,
    id,
  );
}

/* =====================================================
   DELETE ALL EXPENSES OF A RECOUVREMENT
===================================================== */

export async function deleteAllRecouvrementDepenses(
  recouvrementId: number,
): Promise<void> {
  const db = await ensureExpenseTable();

  await db.runAsync(
    `DELETE FROM recouvrement_depenses
     WHERE recouvrement_id = ?`,
    recouvrementId,
  );
}
