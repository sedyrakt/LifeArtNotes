
import { getDatabase } from '../database';

export interface ClientInput {
  name: string;
  phone?: string;
  email?: string;
  information?: string;
  recommendations?: string;
  address?: string;
  observation?: string;
}

export interface ClientRecord extends ClientInput {
  id: number;
  created_at: string;
  updated_at: string;
}

export async function getClients(search = ''): Promise<ClientRecord[]> {
  const db = await getDatabase();
  const term = `%${search.trim()}%`;

  return db.getAllAsync<ClientRecord>(
    `SELECT * FROM clients
     WHERE name LIKE ? OR phone LIKE ? OR email LIKE ?
     ORDER BY name COLLATE NOCASE ASC`,
    term,
    term,
    term,
  );
}

export async function getClientById(id: number) {
  const db = await getDatabase();

  return db.getFirstAsync<ClientRecord>(
    'SELECT * FROM clients WHERE id = ?',
    id,
  );
}

export async function createClient(input: ClientInput) {
  const db = await getDatabase();
  const now = new Date().toISOString();

  const name = input.name.trim();

  if (!name) {
    throw new Error('Ampidiro ny anaran’ny client.');
  }

  const result = await db.runAsync(
    `INSERT INTO clients (
      name, phone, email, information,
      recommendations, address, observation,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    name,
    input.phone?.trim() ?? '',
    input.email?.trim() ?? '',
    input.information?.trim() ?? '',
    input.recommendations?.trim() ?? '',
    input.address?.trim() ?? '',
    input.observation?.trim() ?? '',
    now,
    now,
  );

  return result.lastInsertRowId;
}

export async function updateClient(id: number, input: ClientInput) {
  const db = await getDatabase();

  if (!input.name.trim()) {
    throw new Error('Ampidiro ny anaran’ny client.');
  }

  await db.runAsync(
    `UPDATE clients SET
      name = ?, phone = ?, email = ?, information = ?,
      recommendations = ?, address = ?, observation = ?,
      updated_at = ?
     WHERE id = ?`,
    input.name.trim(),
    input.phone?.trim() ?? '',
    input.email?.trim() ?? '',
    input.information?.trim() ?? '',
    input.recommendations?.trim() ?? '',
    input.address?.trim() ?? '',
    input.observation?.trim() ?? '',
    new Date().toISOString(),
    id,
  );
}

export async function deleteClient(id: number) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM clients WHERE id = ?', id);
}
