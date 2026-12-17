
import { getDatabase } from '../database';

export type RecouvrementPaymentMethod =
  | 'especes'
  | 'cheque'
  | 'mvola'
  | 'airtel_money'
  | 'orange_money';

export interface RecouvrementInput {
  client_id?: number | null;
  operation_date: string;
  document_number?: string;
  client_name: string;
  amount: number;
  payment_method: RecouvrementPaymentMethod;
  cheque_number?: string;
  mvola_reference?: string;
  airtel_reference?: string;
  orange_reference?: string;
  observation?: string;
}

export interface RecouvrementRecord extends RecouvrementInput {
  id: number;
  recouvrement_number: string | null;
  created_at: string;
  updated_at: string;
}

export interface RecouvrementBalance {
  received_amount: number;
  total_expenses: number;
  remaining_amount: number;
}

/* =====================================================
   SQLITE MIGRATION
===================================================== */

let schemaReady = false;

async function ensureRecouvrementSchema(): Promise<void> {
  if (schemaReady) return;

  const db = await getDatabase();

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS recouvrement_sequences (
      year INTEGER PRIMARY KEY,
      last_number INTEGER NOT NULL DEFAULT 0
    );
  `);

  const columns = await db.getAllAsync<{ name: string }>(
    `PRAGMA table_info(recouvrements)`
  );

  const hasNumberColumn = columns.some(
    column => column.name === 'recouvrement_number'
  );

  if (!hasNumberColumn) {
    await db.execAsync(`
      ALTER TABLE recouvrements
      ADD COLUMN recouvrement_number TEXT;
    `);
  }

  await db.execAsync(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_recouvrement_number
    ON recouvrements(recouvrement_number);
  `);

  schemaReady = true;
}

/* =====================================================
   GENERATION AUTOMATIQUE
===================================================== */

async function generateRecouvrementNumber(): Promise<string> {
  const db = await getDatabase();
  const year = new Date().getFullYear();

  let generatedNumber = '';

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT OR IGNORE INTO recouvrement_sequences
       (year, last_number)
       VALUES (?, 0)`,
      year
    );

    await db.runAsync(
      `UPDATE recouvrement_sequences
       SET last_number = last_number + 1
       WHERE year = ?`,
      year
    );

    const sequence = await db.getFirstAsync<{
      last_number: number;
    }>(
      `SELECT last_number
       FROM recouvrement_sequences
       WHERE year = ?`,
      year
    );

    if (!sequence) {
      throw new Error('Tsy afaka namorona numéro de recouvrement.');
    }

    generatedNumber =
      `REC-${year}-${String(sequence.last_number).padStart(4, '0')}`;
  });

  return generatedNumber;
}

/* =====================================================
   VALIDATION
===================================================== */

function validateRecouvrement(input: RecouvrementInput): void {
  if (!input.client_name?.trim()) {
    throw new Error('Ampidiro ny anaran’ny client.');
  }

  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error('Tokony ho mihoatra ny 0 ny montant.');
  }

  if (!input.operation_date?.trim()) {
    throw new Error('Ampidiro ny datin’ny opération.');
  }

  if (
    input.payment_method === 'cheque' &&
    !input.cheque_number?.trim()
  ) {
    throw new Error('Ampidiro ny numéro du chèque.');
  }

  if (
    input.payment_method === 'mvola' &&
    !input.mvola_reference?.trim()
  ) {
    throw new Error('Ampidiro ny référence Mvola.');
  }

  if (
    input.payment_method === 'airtel_money' &&
    !input.airtel_reference?.trim()
  ) {
    throw new Error('Ampidiro ny référence Airtel Money.');
  }

  if (
    input.payment_method === 'orange_money' &&
    !input.orange_reference?.trim()
  ) {
    throw new Error('Ampidiro ny référence Orange Money.');
  }

  const methods: RecouvrementPaymentMethod[] = [
    'especes',
    'cheque',
    'mvola',
    'airtel_money',
    'orange_money',
  ];

  if (!methods.includes(input.payment_method)) {
    throw new Error('Mode de paiement invalide.');
  }
}

/* =====================================================
   GET ALL
===================================================== */

export async function getRecouvrements(
  search = '',
): Promise<RecouvrementRecord[]> {
  await ensureRecouvrementSchema();

  const db = await getDatabase();
  const term = `%${search.trim()}%`;

  return db.getAllAsync<RecouvrementRecord>(
    `SELECT * FROM recouvrements
     WHERE client_name LIKE ?
        OR document_number LIKE ?
        OR recouvrement_number LIKE ?
        OR cheque_number LIKE ?
        OR mvola_reference LIKE ?
        OR airtel_reference LIKE ?
        OR orange_reference LIKE ?
     ORDER BY operation_date DESC, id DESC`,
    term,
    term,
    term,
    term,
    term,
    term,
    term,
  );
}

/* =====================================================
   GET BY ID
===================================================== */

export async function getRecouvrementById(
  id: number,
): Promise<RecouvrementRecord | null> {
  await ensureRecouvrementSchema();

  const db = await getDatabase();

  return db.getFirstAsync<RecouvrementRecord>(
    `SELECT * FROM recouvrements WHERE id = ?`,
    id,
  );
}

/* =====================================================
   GET BALANCE
===================================================== */

export async function getRecouvrementBalance(
  id: number,
): Promise<RecouvrementBalance> {
  const db = await getDatabase();

  const record = await db.getFirstAsync<{ amount: number }>(
    `SELECT amount FROM recouvrements WHERE id = ?`,
    id,
  );

  if (!record) {
    throw new Error('Recouvrement introuvable.');
  }

  const expenses = await db.getFirstAsync<{ total: number }>(
    `SELECT COALESCE(SUM(amount), 0) AS total
     FROM recouvrement_depenses
     WHERE recouvrement_id = ?`,
    id,
  );

  const received = Number(record.amount);
  const totalExpenses = Number(expenses?.total ?? 0);

  return {
    received_amount: received,
    total_expenses: totalExpenses,
    remaining_amount: Math.max(0, received - totalExpenses),
  };
}

/* =====================================================
   CREATE
===================================================== */

export async function createRecouvrement(
  input: RecouvrementInput,
): Promise<number> {
  validateRecouvrement(input);
  await ensureRecouvrementSchema();

  const db = await getDatabase();
  const now = new Date().toISOString();

  // Génération d'une référence interne unique.
  const recouvrementNumber = await generateRecouvrementNumber();

  const result = await db.runAsync(
    `INSERT INTO recouvrements (
      recouvrement_number,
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
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    recouvrementNumber,
    input.client_id ?? null,
    input.operation_date,
    input.document_number?.trim() ?? '',
    input.client_name.trim(),
    input.amount,
    input.payment_method,
    input.cheque_number?.trim() ?? '',
    input.mvola_reference?.trim() ?? '',
    input.airtel_reference?.trim() ?? '',
    input.orange_reference?.trim() ?? '',
    input.observation?.trim() ?? '',
    now,
    now,
  );

  return result.lastInsertRowId;
}

/* =====================================================
   UPDATE
===================================================== */

export async function updateRecouvrement(
  id: number,
  input: RecouvrementInput,
): Promise<void> {
  validateRecouvrement(input);
  await ensureRecouvrementSchema();

  const db = await getDatabase();

  const existing = await db.getFirstAsync<{ id: number }>(
    `SELECT id FROM recouvrements WHERE id = ?`,
    id,
  );

  if (!existing) {
    throw new Error('Recouvrement introuvable.');
  }

  const expenseResult = await db.getFirstAsync<{ total: number }>(
    `SELECT COALESCE(SUM(amount), 0) AS total
     FROM recouvrement_depenses
     WHERE recouvrement_id = ?`,
    id,
  );

  const totalExpenses = Number(expenseResult?.total ?? 0);

  if (input.amount < totalExpenses) {
    throw new Error(
      `Impossible de réduire le montant. Dépenses déjà effectuées : ${totalExpenses.toLocaleString('fr-FR')} Ar.`,
    );
  }

  // Tsy ovaina ny recouvrement_number rehefa manao modification.
  await db.runAsync(
    `UPDATE recouvrements SET
      client_id = ?,
      operation_date = ?,
      document_number = ?,
      client_name = ?,
      amount = ?,
      payment_method = ?,
      cheque_number = ?,
      mvola_reference = ?,
      airtel_reference = ?,
      orange_reference = ?,
      observation = ?,
      updated_at = ?
     WHERE id = ?`,
    input.client_id ?? null,
    input.operation_date,
    input.document_number?.trim() ?? '',
    input.client_name.trim(),
    input.amount,
    input.payment_method,
    input.cheque_number?.trim() ?? '',
    input.mvola_reference?.trim() ?? '',
    input.airtel_reference?.trim() ?? '',
    input.orange_reference?.trim() ?? '',
    input.observation?.trim() ?? '',
    new Date().toISOString(),
    id,
  );
}

/* =====================================================
   DELETE
===================================================== */

export async function deleteRecouvrement(
  id: number,
): Promise<void> {
  const db = await getDatabase();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `DELETE FROM recouvrement_depenses
       WHERE recouvrement_id = ?`,
      id,
    );

    await db.runAsync(
      `DELETE FROM recouvrements WHERE id = ?`,
      id,
    );
  });

  // Tsy fafana ny compteur: tsy averina ampiasaina ny numéro.
}

/* =====================================================
   TOTAL
===================================================== */

export async function getRecouvrementTotal(): Promise<number> {
  const db = await getDatabase();

  const result = await db.getFirstAsync<{ total: number }>(
    `SELECT COALESCE(SUM(amount), 0) AS total
     FROM recouvrements`,
  );

  return Number(result?.total ?? 0);
}
