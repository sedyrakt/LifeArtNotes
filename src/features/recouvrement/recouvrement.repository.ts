
import { getDatabase } from '../../database';
import type {
  Recouvrement,
  RecouvrementInput,
} from '../../types';

export interface RecouvrementFilters {
  search?: string;
  startDate?: string;
  endDate?: string;
  paymentMethod?: string;
}

export const recouvrementRepository = {
  async create(input: RecouvrementInput): Promise<number> {
    const db = await getDatabase();
    const now = new Date().toISOString();

    const result = await db.runAsync(
      `INSERT INTO recouvrements (
        client_id,
        operation_date,
        document_number,
        client_name,
        amount,
        payment_method,
        cheque_number,
        mvola_reference,
        observation,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      input.client_id ?? null,
      input.operation_date,
      input.document_number ?? null,
      input.client_name,
      input.amount,
      input.payment_method,
      input.cheque_number ?? null,
      input.mvola_reference ?? null,
      input.observation ?? null,
      now,
      now,
    );

    return result.lastInsertRowId;
  },

  async getById(id: number): Promise<Recouvrement | null> {
    const db = await getDatabase();

    return db.getFirstAsync<Recouvrement>(
      'SELECT * FROM recouvrements WHERE id = ?',
      id,
    );
  },

  async getAll(
    filters: RecouvrementFilters = {},
  ): Promise<Recouvrement[]> {
    const db = await getDatabase();

    let sql = 'SELECT * FROM recouvrements WHERE 1 = 1';
    const params: (string | number)[] = [];

    if (filters.search?.trim()) {
      sql += ` AND (
        client_name LIKE ?
        OR document_number LIKE ?
        OR cheque_number LIKE ?
        OR mvola_reference LIKE ?
      )`;

      const search = `%${filters.search.trim()}%`;
      params.push(search, search, search, search);
    }

    if (filters.startDate) {
      sql += ' AND operation_date >= ?';
      params.push(filters.startDate);
    }

    if (filters.endDate) {
      sql += ' AND operation_date <= ?';
      params.push(filters.endDate);
    }

    if (filters.paymentMethod) {
      sql += ' AND payment_method = ?';
      params.push(filters.paymentMethod);
    }

    sql += ' ORDER BY operation_date DESC, id DESC';

    return db.getAllAsync<Recouvrement>(sql, ...params);
  },

  async update(
    id: number,
    input: RecouvrementInput,
  ): Promise<void> {
    const db = await getDatabase();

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
        observation = ?,
        updated_at = ?
      WHERE id = ?`,
      input.client_id ?? null,
      input.operation_date,
      input.document_number ?? null,
      input.client_name,
      input.amount,
      input.payment_method,
      input.cheque_number ?? null,
      input.mvola_reference ?? null,
      input.observation ?? null,
      new Date().toISOString(),
      id,
    );
  },

  async delete(id: number): Promise<void> {
    const db = await getDatabase();

    await db.runAsync(
      'DELETE FROM recouvrements WHERE id = ?',
      id,
    );
  },

  async getTotal(): Promise<number> {
    const db = await getDatabase();

    const result = await db.getFirstAsync<{ total: number }>(
      'SELECT COALESCE(SUM(amount), 0) AS total FROM recouvrements',
    );

    return result?.total ?? 0;
  },

  async getTotalByPeriod(
    startDate: string,
    endDate: string,
  ): Promise<number> {
    const db = await getDatabase();

    const result = await db.getFirstAsync<{ total: number }>(
      `SELECT COALESCE(SUM(amount), 0) AS total
       FROM recouvrements
       WHERE operation_date BETWEEN ? AND ?`,
      startDate,
      endDate,
    );

    return result?.total ?? 0;
  },
};
