
/**
 * LIFE'S ART NOTES
 * EMBALLAGE SERVICE
 *
 * File: services/emballage.service.ts
 *
 * Version: 1.0.0
 *
 * FEATURES:
 * - CRUD complet
 * - Recherche et filtres
 * - Gestion des catégories
 * - Gestion des unités
 * - Gestion des prix
 * - Gestion des fournisseurs
 * - Gestion du stock
 * - Ajustement du stock
 * - Alertes stock minimum
 * - Statistiques
 * - Activation / désactivation
 * - Pagination
 *
 * SQLite - Expo SDK 58
 * Offline 100%
 */

import { getDatabase } from '../database/database';

import type { SQLiteDatabase } from 'expo-sqlite';

// ======================================================
// TYPES
// ======================================================

export type EmballageCategory =
  | 'boite'
  | 'pot'
  | 'gobelet'
  | 'sachet'
  | 'sac'
  | 'papier'
  | 'barquette'
  | 'film'
  | 'couvercle'
  | 'autre';

export type EmballageUnit =
  | 'piece'
  | 'paquet'
  | 'carton'
  | 'lot'
  | 'rouleau'
  | 'autre';

export interface Emballage {
  id: number;

  designation: string;

  category: EmballageCategory;

  size: string | null;

  form: string | null;

  unit: EmballageUnit;

  unit_price: number;

  supplier: string | null;

  stock_quantity: number;

  minimum_stock: number;

  purchase_date: string | null;

  observation: string | null;

  is_active: number;

  created_at: string;

  updated_at: string;
}

export interface CreateEmballageInput {
  designation: string;

  category?: EmballageCategory;

  size?: string | null;

  form?: string | null;

  unit?: EmballageUnit;

  unit_price?: number;

  supplier?: string | null;

  stock_quantity?: number;

  minimum_stock?: number;

  purchase_date?: string | null;

  observation?: string | null;

  is_active?: boolean | number;
}

export type UpdateEmballageInput =
  Partial<CreateEmballageInput>;

export interface EmballageSearchOptions {
  search?: string;

  category?: EmballageCategory | 'all';

  supplier?: string;

  stockStatus?: 'all' | 'available' | 'low' | 'empty';

  isActive?: boolean;

  limit?: number;

  offset?: number;

  orderBy?:
    | 'designation'
    | 'category'
    | 'unit_price'
    | 'stock_quantity'
    | 'created_at'
    | 'updated_at';

  orderDirection?: 'ASC' | 'DESC';
}

export interface EmballageStats {
  total: number;

  active: number;

  inactive: number;

  totalStock: number;

  lowStock: number;

  outOfStock: number;

  totalStockValue: number;

  totalPurchaseValue: number;

  categoriesCount: number;

  suppliersCount: number;
}

export interface EmballageCategoryStats {
  category: EmballageCategory;

  total: number;

  totalStock: number;

  stockValue: number;
}

export interface EmballageStockUpdate {
  emballageId: number;

  quantity: number;

  type: 'add' | 'remove' | 'set';
}

export interface EmballageStockResult {
  success: boolean;

  emballage: Emballage;

  previousStock: number;

  newStock: number;

  difference: number;
}

export interface EmballageStockAlert {
  id: number;

  designation: string;

  category: EmballageCategory;

  stock_quantity: number;

  minimum_stock: number;

  unit: EmballageUnit;

  supplier: string | null;

  status: 'low' | 'empty';
}

// ======================================================
// CONSTANTS
// ======================================================

export const EMBALLAGE_CATEGORIES: {
  value: EmballageCategory;
  label: string;
}[] = [
  { value: 'boite', label: 'Boîte' },
  { value: 'pot', label: 'Pot' },
  { value: 'gobelet', label: 'Gobelet' },
  { value: 'sachet', label: 'Sachet' },
  { value: 'sac', label: 'Sac' },
  { value: 'papier', label: 'Papier' },
  { value: 'barquette', label: 'Barquette' },
  { value: 'film', label: 'Film' },
  { value: 'couvercle', label: 'Couvercle' },
  { value: 'autre', label: 'Autre' },
];

export const EMBALLAGE_UNITS: {
  value: EmballageUnit;
  label: string;
}[] = [
  { value: 'piece', label: 'Pièce' },
  { value: 'paquet', label: 'Paquet' },
  { value: 'carton', label: 'Carton' },
  { value: 'lot', label: 'Lot' },
  { value: 'rouleau', label: 'Rouleau' },
  { value: 'autre', label: 'Autre' },
];

const VALID_CATEGORIES: EmballageCategory[] =
  EMBALLAGE_CATEGORIES.map(item => item.value);

const VALID_UNITS: EmballageUnit[] =
  EMBALLAGE_UNITS.map(item => item.value);

const ALLOWED_ORDER_COLUMNS = [
  'designation',
  'category',
  'unit_price',
  'stock_quantity',
  'created_at',
  'updated_at',
] as const;

// ======================================================
// ERROR HANDLER
// ======================================================

function handleError(
  operation: string,
  error: unknown,
): never {

  const message =
    error instanceof Error
      ? error.message
      : String(error);

  console.error(
    `[EMBALLAGE SERVICE] ${operation}:`,
    error,
  );

  throw new Error(
    `Erreur ${operation}: ${message}`,
  );
}

// ======================================================
// DATABASE HELPER
// ======================================================

async function database(): Promise<SQLiteDatabase> {
  return getDatabase();
}

// ======================================================
// VALIDATION
// ======================================================

function validateId(id: number): void {

  if (
    !Number.isInteger(id) ||
    id <= 0
  ) {
    throw new Error(
      'Identifiant emballage invalide.',
    );
  }
}

function validateText(
  value: string,
  field: string,
): void {

  if (
    typeof value !== 'string' ||
    value.trim().length === 0
  ) {
    throw new Error(
      `${field} est obligatoire.`,
    );
  }
}

function validateNumber(
  value: number,
  field: string,
  minimum = 0,
): void {

  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < minimum
  ) {
    throw new Error(
      `${field} doit être un nombre valide supérieur ou égal à ${minimum}.`,
    );
  }
}

function validateCategory(
  category: EmballageCategory,
): void {

  if (!VALID_CATEGORIES.includes(category)) {
    throw new Error(
      'Catégorie emballage invalide.',
    );
  }
}

function validateUnit(
  unit: EmballageUnit,
): void {

  if (!VALID_UNITS.includes(unit)) {
    throw new Error(
      'Unité emballage invalide.',
    );
  }
}

function normalizeOptionalText(
  value: string | null | undefined,
): string | null {

  if (
    value === null ||
    value === undefined
  ) {
    return null;
  }

  const normalized = value.trim();

  return normalized.length > 0
    ? normalized
    : null;
}

function normalizeActive(
  value: boolean | number | undefined,
): number {

  if (value === undefined) {
    return 1;
  }

  if (value === true || value === 1) {
    return 1;
  }

  if (value === false || value === 0) {
    return 0;
  }

  throw new Error(
    'Statut actif invalide.',
  );
}

// ======================================================
// GET ALL EMBALLAGES
// ======================================================

export async function getAllEmballages(
  includeInactive = false,
): Promise<Emballage[]> {

  try {

    const db = await database();

    const query = includeInactive
      ? `SELECT * FROM emballages
         ORDER BY created_at DESC, id DESC`
      : `SELECT * FROM emballages
         WHERE is_active = 1
         ORDER BY created_at DESC, id DESC`;

    return await db.getAllAsync<Emballage>(
      query,
    );

  } catch (error) {

    handleError(
      'chargement des emballages',
      error,
    );

  }
}

// ======================================================
// GET EMBALLAGE BY ID
// ======================================================

export async function getEmballageById(
  id: number,
): Promise<Emballage | null> {

  try {

    validateId(id);

    const db = await database();

    return await db.getFirstAsync<Emballage>(
      `SELECT *
       FROM emballages
       WHERE id = ?`,
      id,
    );

  } catch (error) {

    handleError(
      'récupération de l emballage',
      error,
    );

  }
}

// ======================================================
// CREATE EMBALLAGE
// ======================================================

export async function createEmballage(
  input: CreateEmballageInput,
): Promise<Emballage> {

  try {

    validateText(
      input.designation,
      'La désignation',
    );

    const category = input.category ?? 'autre';

    const unit = input.unit ?? 'piece';

    const unitPrice = input.unit_price ?? 0;

    const stock = input.stock_quantity ?? 0;

    const minimumStock = input.minimum_stock ?? 0;

    validateCategory(category);

    validateUnit(unit);

    validateNumber(
      unitPrice,
      'Le prix unitaire',
    );

    validateNumber(
      stock,
      'Le stock',
    );

    validateNumber(
      minimumStock,
      'Le stock minimum',
    );

    const db = await database();

    const result = await db.runAsync(
      `INSERT INTO emballages (
        designation,
        category,
        size,
        form,
        unit,
        unit_price,
        supplier,
        stock_quantity,
        minimum_stock,
        purchase_date,
        observation,
        is_active
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      input.designation.trim(),
      category,
      normalizeOptionalText(input.size),
      normalizeOptionalText(input.form),
      unit,
      unitPrice,
      normalizeOptionalText(input.supplier),
      stock,
      minimumStock,
      input.purchase_date ?? null,
      normalizeOptionalText(input.observation),
      normalizeActive(input.is_active),
    );

    const created = await getEmballageById(
      result.lastInsertRowId,
    );

    if (!created) {
      throw new Error(
        'Impossible de récupérer le nouvel emballage.',
      );
    }

    return created;

  } catch (error) {

    handleError(
      'création de l emballage',
      error,
    );

  }
}

// ======================================================
// UPDATE EMBALLAGE
// ======================================================

export async function updateEmballage(
  id: number,
  input: UpdateEmballageInput,
): Promise<Emballage> {

  try {

    validateId(id);

    if (
      input.designation !== undefined
    ) {
      validateText(
        input.designation,
        'La désignation',
      );
    }

    if (input.category !== undefined) {
      validateCategory(input.category);
    }

    if (input.unit !== undefined) {
      validateUnit(input.unit);
    }

    if (input.unit_price !== undefined) {
      validateNumber(
        input.unit_price,
        'Le prix unitaire',
      );
    }

    if (input.stock_quantity !== undefined) {
      validateNumber(
        input.stock_quantity,
        'Le stock',
      );
    }

    if (input.minimum_stock !== undefined) {
      validateNumber(
        input.minimum_stock,
        'Le stock minimum',
      );
    }

    if (input.is_active !== undefined) {
      normalizeActive(input.is_active);
    }

    const db = await database();

    const existing = await getEmballageById(id);

    if (!existing) {
      throw new Error(
        'Emballage introuvable.',
      );
    }

    const fields: string[] = [];

    const values: (string | number | null)[] = [];

    const addField = (
      column: string,
      value: string | number | null,
    ) => {

      fields.push(`${column} = ?`);

      values.push(value);

    };

    if (input.designation !== undefined) {
      addField(
        'designation',
        input.designation.trim(),
      );
    }

    if (input.category !== undefined) {
      addField(
        'category',
        input.category,
      );
    }

    if (input.size !== undefined) {
      addField(
        'size',
        normalizeOptionalText(input.size),
      );
    }

    if (input.form !== undefined) {
      addField(
        'form',
        normalizeOptionalText(input.form),
      );
    }

    if (input.unit !== undefined) {
      addField(
        'unit',
        input.unit,
      );
    }

    if (input.unit_price !== undefined) {
      addField(
        'unit_price',
        input.unit_price,
      );
    }

    if (input.supplier !== undefined) {
      addField(
        'supplier',
        normalizeOptionalText(input.supplier),
      );
    }

    if (input.stock_quantity !== undefined) {
      addField(
        'stock_quantity',
        input.stock_quantity,
      );
    }

    if (input.minimum_stock !== undefined) {
      addField(
        'minimum_stock',
        input.minimum_stock,
      );
    }

    if (input.purchase_date !== undefined) {
      addField(
        'purchase_date',
        input.purchase_date,
      );
    }

    if (input.observation !== undefined) {
      addField(
        'observation',
        normalizeOptionalText(input.observation),
      );
    }

    if (input.is_active !== undefined) {
      addField(
        'is_active',
        normalizeActive(input.is_active),
      );
    }

    if (fields.length === 0) {
      return existing;
    }

    addField(
      'updated_at',
      new Date().toISOString(),
    );

    values.push(id);

    await db.runAsync(
      `UPDATE emballages
       SET ${fields.join(', ')}
       WHERE id = ?`,
      ...values,
    );

    const updated = await getEmballageById(id);

    if (!updated) {
      throw new Error(
        'Impossible de récupérer l emballage modifié.',
      );
    }

    return updated;

  } catch (error) {

    handleError(
      'modification de l emballage',
      error,
    );

  }
}

// ======================================================
// DELETE EMBALLAGE
// ======================================================

export async function deleteEmballage(
  id: number,
): Promise<boolean> {

  try {

    validateId(id);

    const db = await database();

    const result = await db.runAsync(
      `DELETE FROM emballages
       WHERE id = ?`,
      id,
    );

    return result.changes > 0;

  } catch (error) {

    handleError(
      'suppression de l emballage',
      error,
    );

  }
}

// ======================================================
// SOFT DELETE / DEACTIVATE
// ======================================================

export async function deactivateEmballage(
  id: number,
): Promise<Emballage> {

  return updateEmballage(
    id,
    { is_active: false },
  );

}

// ======================================================
// ACTIVATE EMBALLAGE
// ======================================================

export async function activateEmballage(
  id: number,
): Promise<Emballage> {

  return updateEmballage(
    id,
    { is_active: true },
  );

}

// ======================================================
// SEARCH EMBALLAGES
// ======================================================

export async function searchEmballages(
  options: EmballageSearchOptions = {},
): Promise<Emballage[]> {

  try {

    const db = await database();

    const conditions: string[] = [];

    const params: (string | number)[] = [];

    // Recherche textuelle
    if (
      options.search &&
      options.search.trim()
    ) {

      conditions.push(
        `(
          designation LIKE ?
          OR supplier LIKE ?
          OR category LIKE ?
          OR size LIKE ?
          OR form LIKE ?
        )`,
      );

      const search = `%${options.search.trim()}%`;

      params.push(
        search,
        search,
        search,
        search,
        search,
      );

    }

    // Catégorie
    if (
      options.category &&
      options.category !== 'all'
    ) {

      validateCategory(options.category);

      conditions.push(
        'category = ?',
      );

      params.push(
        options.category,
      );

    }

    // Fournisseur
    if (options.supplier?.trim()) {

      conditions.push(
        'supplier LIKE ?',
      );

      params.push(
        `%${options.supplier.trim()}%`,
      );

    }

    // Statut actif
    if (options.isActive !== undefined) {

      conditions.push(
        'is_active = ?',
      );

      params.push(
        options.isActive ? 1 : 0,
      );

    } else {

      conditions.push(
        'is_active = 1',
      );

    }

    // Statut du stock
    switch (options.stockStatus ?? 'all') {

      case 'available':

        conditions.push(
          'stock_quantity > 0',
        );

        break;

      case 'low':

        conditions.push(
          'stock_quantity > 0 AND stock_quantity <= minimum_stock',
        );

        break;

      case 'empty':

        conditions.push(
          'stock_quantity = 0',
        );

        break;

      case 'all':
        break;

    }

    const where = conditions.length > 0
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    // Tri sécurisé
    const orderBy = ALLOWED_ORDER_COLUMNS.includes(
      options.orderBy as typeof ALLOWED_ORDER_COLUMNS[number],
    )
      ? options.orderBy
      : 'created_at';

    const direction =
      options.orderDirection === 'ASC'
        ? 'ASC'
        : 'DESC';

    let pagination = '';

    if (options.limit !== undefined) {

      const limit = Math.max(
        1,
        Math.min(
          500,
          Math.floor(options.limit),
        ),
      );

      const offset = Math.max(
        0,
        Math.floor(options.offset ?? 0),
      );

      pagination = 'LIMIT ? OFFSET ?';

      params.push(limit, offset);

    }

    return await db.getAllAsync<Emballage>(
      `SELECT *
       FROM emballages
       ${where}
       ORDER BY ${orderBy} ${direction}, id DESC
       ${pagination}`,
      ...params,
    );

  } catch (error) {

    handleError(
      'recherche des emballages',
      error,
    );

  }
}

// ======================================================
// GET EMBALLAGE COUNT
// ======================================================

export async function getEmballageCount(
  includeInactive = false,
): Promise<number> {

  try {

    const db = await database();

    const result = await db.getFirstAsync<{
      total: number;
    }>(
      includeInactive
        ? `SELECT COUNT(*) AS total
           FROM emballages`
        : `SELECT COUNT(*) AS total
           FROM emballages
           WHERE is_active = 1`,
    );

    return result?.total ?? 0;

  } catch (error) {

    handleError(
      'comptage des emballages',
      error,
    );

  }
}

// ======================================================
// GET EMBALLAGE STATISTICS
// ======================================================

export async function getEmballageStats():
Promise<EmballageStats> {

  try {

    const db = await database();

    const result = await db.getFirstAsync<{
      total: number;
      active: number;
      inactive: number;
      totalStock: number;
      lowStock: number;
      outOfStock: number;
      totalStockValue: number;
      totalPurchaseValue: number;
      categoriesCount: number;
      suppliersCount: number;
    }>(
      `SELECT

        COUNT(*) AS total,

        COALESCE(
          SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END),
          0
        ) AS active,

        COALESCE(
          SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END),
          0
        ) AS inactive,

        COALESCE(
          SUM(CASE WHEN is_active = 1 THEN stock_quantity ELSE 0 END),
          0
        ) AS totalStock,

        COALESCE(
          SUM(
            CASE
              WHEN is_active = 1
              AND stock_quantity > 0
              AND stock_quantity <= minimum_stock
              THEN 1 ELSE 0
            END
          ),
          0
        ) AS lowStock,

        COALESCE(
          SUM(
            CASE
              WHEN is_active = 1
              AND stock_quantity = 0
              THEN 1 ELSE 0
            END
          ),
          0
        ) AS outOfStock,

        COALESCE(
          SUM(
            CASE
              WHEN is_active = 1
              THEN stock_quantity * unit_price
              ELSE 0
            END
          ),
          0
        ) AS totalStockValue,

        COALESCE(
          SUM(
            CASE
              WHEN is_active = 1
              THEN stock_quantity * unit_price
              ELSE 0
            END
          ),
          0
        ) AS totalPurchaseValue,

        COUNT(DISTINCT category) AS categoriesCount,

        COUNT(DISTINCT supplier) AS suppliersCount

       FROM emballages`,
    );

    return {

      total: result?.total ?? 0,

      active: result?.active ?? 0,

      inactive: result?.inactive ?? 0,

      totalStock: result?.totalStock ?? 0,

      lowStock: result?.lowStock ?? 0,

      outOfStock: result?.outOfStock ?? 0,

      totalStockValue: result?.totalStockValue ?? 0,

      totalPurchaseValue: result?.totalPurchaseValue ?? 0,

      categoriesCount: result?.categoriesCount ?? 0,

      suppliersCount: result?.suppliersCount ?? 0,

    };

  } catch (error) {

    handleError(
      'statistiques des emballages',
      error,
    );

  }
}

// ======================================================
// GET LOW STOCK EMBALLAGES
// ======================================================

export async function getLowStockEmballages():
Promise<EmballageStockAlert[]> {

  try {

    const db = await database();

    return await db.getAllAsync<EmballageStockAlert>(
      `SELECT

        id,

        designation,

        category,

        stock_quantity,

        minimum_stock,

        unit,

        supplier,

        CASE
          WHEN stock_quantity = 0
          THEN 'empty'
          ELSE 'low'
        END AS status

       FROM emballages

       WHERE is_active = 1

       AND stock_quantity <= minimum_stock

       ORDER BY
         stock_quantity ASC,
         designation ASC`,
    );

  } catch (error) {

    handleError(
      'récupération des alertes de stock',
      error,
    );

  }
}

// ======================================================
// GET OUT OF STOCK EMBALLAGES
// ======================================================

export async function getOutOfStockEmballages():
Promise<Emballage[]> {

  try {

    const db = await database();

    return await db.getAllAsync<Emballage>(
      `SELECT *
       FROM emballages
       WHERE is_active = 1
       AND stock_quantity = 0
       ORDER BY designation ASC`,
    );

  } catch (error) {

    handleError(
      'récupération des emballages épuisés',
      error,
    );

  }
}
// ======================================================
// UPDATE STOCK
// ======================================================

export async function updateEmballageStock(
  update: EmballageStockUpdate,
): Promise<EmballageStockResult> {

  try {
    validateId(update.emballageId);

    validateNumber(
      update.quantity,
      'La quantité',
    );

    if (!['add', 'remove', 'set'].includes(update.type)) {
      throw new Error(
        'Type de mouvement de stock invalide.',
      );
    }

    const db = await database();

    // Résultat récupéré après la transaction
    const resultHolder: {
      value?: EmballageStockResult;
    } = {};

    await db.withTransactionAsync(
      async () => {
        const existing =
          await db.getFirstAsync<Emballage>(
            `SELECT *
             FROM emballages
             WHERE id = ?`,
            update.emballageId,
          );

        if (!existing) {
          throw new Error(
            'Emballage introuvable.',
          );
        }

        const previousStock =
          existing.stock_quantity;

        let newStock = previousStock;

        switch (update.type) {
          case 'add':
            newStock = previousStock + update.quantity;
            break;

          case 'remove':
            newStock = previousStock - update.quantity;
            break;

          case 'set':
            newStock = update.quantity;
            break;
        }

        if (
          !Number.isFinite(newStock) ||
          newStock < 0
        ) {
          throw new Error(
            'Stock insuffisant : cette opération entraînerait un stock négatif.',
          );
        }

        await db.runAsync(
          `UPDATE emballages
           SET stock_quantity = ?,
               updated_at = ?
           WHERE id = ?`,
          newStock,
          new Date().toISOString(),
          update.emballageId,
        );

        const updated =
          await db.getFirstAsync<Emballage>(
            `SELECT *
             FROM emballages
             WHERE id = ?`,
            update.emballageId,
          );

        if (!updated) {
          throw new Error(
            'Impossible de récupérer le stock mis à jour.',
          );
        }

        // On stocke le résultat sans le retourner
        // directement depuis withTransactionAsync.
        resultHolder.value = {
          success: true,
          emballage: updated,
          previousStock,
          newStock,
          difference: newStock - previousStock,
        };
      },
    );

    // Récupération du résultat après validation
    // de la transaction SQLite.
    if (!resultHolder.value) {
      throw new Error(
        'Impossible de récupérer le résultat de la mise à jour du stock.',
      );
    }

    return resultHolder.value;

  } catch (error) {
    handleError(
      'mise à jour du stock',
      error,
    );
  }
}

// ======================================================
// ADD STOCK
// ======================================================

export async function addEmballageStock(
  id: number,
  quantity: number,
): Promise<EmballageStockResult> {

  return updateEmballageStock({
    emballageId: id,
    quantity,
    type: 'add',
  });

}

// ======================================================
// REMOVE STOCK
// ======================================================

export async function removeEmballageStock(
  id: number,
  quantity: number,
): Promise<EmballageStockResult> {

  return updateEmballageStock({
    emballageId: id,
    quantity,
    type: 'remove',
  });

}

// ======================================================
// SET STOCK
// ======================================================

export async function setEmballageStock(
  id: number,
  quantity: number,
): Promise<EmballageStockResult> {

  return updateEmballageStock({
    emballageId: id,
    quantity,
    type: 'set',
  });

}

// ======================================================
// GET EMBALLAGE CATEGORIES
// ======================================================

export async function getEmballageCategories():
Promise<EmballageCategoryStats[]> {

  try {

    const db = await database();

    return await db.getAllAsync<EmballageCategoryStats>(
      `SELECT

        category,

        COUNT(*) AS total,

        COALESCE(
          SUM(stock_quantity),
          0
        ) AS totalStock,

        COALESCE(
          SUM(stock_quantity * unit_price),
          0
        ) AS stockValue

       FROM emballages

       WHERE is_active = 1

       GROUP BY category

       ORDER BY total DESC`,
    );

  } catch (error) {

    handleError(
      'catégories des emballages',
      error,
    );

  }
}

// ======================================================
// GET SUPPLIERS
// ======================================================

export async function getEmballageSuppliers():
Promise<string[]> {

  try {

    const db = await database();

    const result = await db.getAllAsync<{
      supplier: string;
    }>(
      `SELECT DISTINCT supplier
       FROM emballages
       WHERE is_active = 1
       AND supplier IS NOT NULL
       AND TRIM(supplier) != ''
       ORDER BY supplier ASC`,
    );

    return result.map(
      item => item.supplier,
    );

  } catch (error) {

    handleError(
      'liste des fournisseurs',
      error,
    );

  }
}

// ======================================================
// GET EMBALLAGE STOCK VALUE
// ======================================================

export async function getEmballageStockValue():
Promise<number> {

  try {

    const db = await database();

    const result = await db.getFirstAsync<{
      total: number;
    }>(
      `SELECT COALESCE(
        SUM(stock_quantity * unit_price),
        0
       ) AS total
       FROM emballages
       WHERE is_active = 1`,
    );

    return result?.total ?? 0;

  } catch (error) {

    handleError(
      'calcul de la valeur du stock',
      error,
    );

  }
}

// ======================================================
// CHECK EMBALLAGE EXISTS
// ======================================================

export async function isEmballageExists(
  designation: string,
  excludeId?: number,
): Promise<boolean> {

  try {

    validateText(
      designation,
      'La désignation',
    );

    const db = await database();

    const result = excludeId
      ? await db.getFirstAsync<{
          total: number;
        }>(
          `SELECT COUNT(*) AS total
           FROM emballages
           WHERE LOWER(TRIM(designation)) = LOWER(TRIM(?))
           AND id != ?`,
          designation.trim(),
          excludeId,
        )
      : await db.getFirstAsync<{
          total: number;
        }>(
          `SELECT COUNT(*) AS total
           FROM emballages
           WHERE LOWER(TRIM(designation)) = LOWER(TRIM(?))`,
          designation.trim(),
        );

    return (result?.total ?? 0) > 0;

  } catch (error) {

    handleError(
      'vérification de la désignation',
      error,
    );

  }
}

// ======================================================
// GET EMBALLAGE LABELS
// ======================================================

export function getEmballageCategoryLabel(
  category: EmballageCategory,
): string {

  return (
    EMBALLAGE_CATEGORIES.find(
      item => item.value === category,
    )?.label ?? 'Autre'
  );

}

export function getEmballageUnitLabel(
  unit: EmballageUnit,
): string {

  return (
    EMBALLAGE_UNITS.find(
      item => item.value === unit,
    )?.label ?? 'Autre'
  );

}

// ======================================================
// GET STOCK STATUS
// ======================================================

export function getEmballageStockStatus(
  stock: number,
  minimumStock: number,
): 'normal' | 'low' | 'empty' {

  if (stock <= 0) {
    return 'empty';
  }

  if (stock <= minimumStock) {
    return 'low';
  }

  return 'normal';

}

// ======================================================
// FORMAT CURRENCY
// ======================================================

export function formatEmballagePrice(
  amount: number,
): string {

  return new Intl.NumberFormat(
    'fr-FR',
    {
      maximumFractionDigits: 0,
    },
  ).format(amount) + ' Ar';

}

// ======================================================
// FORMAT STOCK
// ======================================================

export function formatEmballageStock(
  quantity: number,
  unit: EmballageUnit,
): string {

  return `${new Intl.NumberFormat(
    'fr-FR',
    {
      maximumFractionDigits: 2,
    },
  ).format(quantity)} ${getEmballageUnitLabel(unit)}`;

}
