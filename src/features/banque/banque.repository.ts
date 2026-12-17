
import { getDatabase, executeTransaction } from '../../database';
import type {
  BanqueOperation,
  BanqueOperationInput,
} from '../../types';

export const banqueRepository = {
  async getAll(): Promise<BanqueOperation[]> {
    const db = await getDatabase();

    return db.getAllAsync<BanqueOperation>(
      `SELECT * FROM banque_operations
       ORDER BY operation_date ASC, id ASC`,
    );
  },

  async getById(id: number): Promise<BanqueOperation | null> {
    const db = await getDatabase();

    return db.getFirstAsync<BanqueOperation>(
      'SELECT * FROM banque_operations WHERE id = ?',
      id,
    );
  },

  async recalculateBalances(): Promise<void> {
    await executeTransaction(async (tx) => {
      const operations = await tx.getAllAsync<BanqueOperation>(
        `SELECT * FROM banque_operations
         ORDER BY operation_date ASC, id ASC`,
      );

      if (!operations.length) return;

      let previousBalance = operations[0].initial_balance;

      for (let index = 0; index < operations.length; index++) {
        const operation = operations[index];

        const initialBalance =
          index === 0
            ? operation.initial_balance
            : previousBalance;

        const remainingBalance =
          initialBalance +
          operation.credit_amount -
          operation.withdrawal_amount;

        await tx.runAsync(
          `UPDATE banque_operations
           SET initial_balance = ?,
               remaining_balance = ?,
               updated_at = ?
           WHERE id = ?`,
          initialBalance,
          remainingBalance,
          new Date().toISOString(),
          operation.id,
        );

        previousBalance = remainingBalance;
      }
    });
  },

  async create(input: BanqueOperationInput): Promise<number> {
    const db = await getDatabase();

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
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      input.operation_date,
      input.initial_balance ?? 0,
      input.credit_amount,
      input.withdrawal_amount,
      0,
      input.observation ?? null,
      new Date().toISOString(),
      new Date().toISOString(),
    );

    await this.recalculateBalances();

    return result.lastInsertRowId;
  },

  async update(
    id: number,
    input: BanqueOperationInput,
  ): Promise<void> {
    const db = await getDatabase();

    const existing = await this.getById(id);

    if (!existing) {
      throw new Error('Opération bancaire introuvable.');
    }

    await db.runAsync(
      `UPDATE banque_operations SET
        operation_date = ?,
        credit_amount = ?,
        withdrawal_amount = ?,
        observation = ?,
        updated_at = ?
       WHERE id = ?`,
      input.operation_date,
      input.credit_amount,
      input.withdrawal_amount,
      input.observation ?? null,
      new Date().toISOString(),
      id,
    );

    await this.recalculateBalances();
  },

  async delete(id: number): Promise<void> {
    const db = await getDatabase();

    await executeTransaction(async (tx) => {
      await tx.runAsync(
        'DELETE FROM banque_operations WHERE id = ?',
        id,
      );

      const operations = await tx.getAllAsync<BanqueOperation>(
        `SELECT * FROM banque_operations
         ORDER BY operation_date ASC, id ASC`,
      );

      if (!operations.length) return;

      let previousBalance = operations[0].initial_balance;

      for (let index = 0; index < operations.length; index++) {
        const operation = operations[index];

        const initialBalance =
          index === 0
            ? operation.initial_balance
            : previousBalance;

        const remainingBalance =
          initialBalance +
          operation.credit_amount -
          operation.withdrawal_amount;

        await tx.runAsync(
          `UPDATE banque_operations
           SET initial_balance = ?,
               remaining_balance = ?,
               updated_at = ?
           WHERE id = ?`,
          initialBalance,
          remainingBalance,
          new Date().toISOString(),
          operation.id,
        );

        previousBalance = remainingBalance;
      }
    });
  },

  async getCurrentBalance(): Promise<number> {
    const db = await getDatabase();

    const result = await db.getFirstAsync<{
      remaining_balance: number;
    }>(
      `SELECT remaining_balance
       FROM banque_operations
       ORDER BY operation_date DESC, id DESC
       LIMIT 1`,
    );

    return result?.remaining_balance ?? 0;
  },

  async getSummary() {
    const db = await getDatabase();

    const result = await db.getFirstAsync<{
      total_credit: number;
      total_withdrawal: number;
    }>(
      `SELECT
        COALESCE(SUM(credit_amount), 0) AS total_credit,
        COALESCE(SUM(withdrawal_amount), 0) AS total_withdrawal
       FROM banque_operations`,
    );

    return {
      totalCredit: result?.total_credit ?? 0,
      totalWithdrawal: result?.total_withdrawal ?? 0,
      currentBalance: await this.getCurrentBalance(),
    };
  },
};
