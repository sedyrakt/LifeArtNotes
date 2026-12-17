
import { getDatabase } from '../../database';
import type { Client, ClientInput } from '../../types';

const now = () => new Date().toISOString();

export const clientsRepository = {
  async create(input: ClientInput): Promise<number> {
    const db = await getDatabase();
    const date = now();

    const result = await db.runAsync(
      `INSERT INTO clients
       (name, phone, email, information, recommendations,
        address, observation, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      input.name.trim(),
      input.phone?.trim() || null,
      input.email?.trim() || null,
      input.information?.trim() || null,
      input.recommendations?.trim() || null,
      input.address?.trim() || null,
      input.observation?.trim() || null,
      date,
      date
    );

    return result.lastInsertRowId;
  },

  async getById(id: number): Promise<Client | null> {
    const db = await getDatabase();

    return db.getFirstAsync<Client>(
      'SELECT * FROM clients WHERE id = ?',
      id
    );
  },

  async getAll(search = ''): Promise<Client[]> {
    const db = await getDatabase();
    const term = `%${search.trim()}%`;

    return db.getAllAsync<Client>(
      `SELECT * FROM clients
       WHERE name LIKE ?
          OR phone LIKE ?
          OR email LIKE ?
       ORDER BY name COLLATE NOCASE ASC`,
      term,
      term,
      term
    );
  },

  async update(id: number, input: ClientInput): Promise<void> {
    const db = await getDatabase();

    await db.runAsync(
      `UPDATE clients SET
        name = ?,
        phone = ?,
        email = ?,
        information = ?,
        recommendations = ?,
        address = ?,
        observation = ?,
        updated_at = ?
       WHERE id = ?`,
      input.name.trim(),
      input.phone?.trim() || null,
      input.email?.trim() || null,
      input.information?.trim() || null,
      input.recommendations?.trim() || null,
      input.address?.trim() || null,
      input.observation?.trim() || null,
      now(),
      id
    );
  },

  async delete(id: number): Promise<void> {
    const db = await getDatabase();

    await db.runAsync(
      'DELETE FROM clients WHERE id = ?',
      id
    );
  },

  async count(): Promise<number> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ total: number }>(
      'SELECT COUNT(*) AS total FROM clients'
    );

    return row?.total ?? 0;
  },
};
