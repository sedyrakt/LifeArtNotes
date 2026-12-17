
import { getDatabase } from '../database';

export interface IngredientInput {
  name: string;
  quantity: string;
  unit: string;
}

export interface RecetteInput {
  name: string;
  category?: string;
  description?: string;
  ingredients: IngredientInput[];
  preparation?: string;
  observation?: string;
  is_active?: boolean;
}

export interface RecetteRecord {
  id: number;
  name: string;
  category: string;
  description: string;
  ingredients: string;
  preparation: string;
  observation: string;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export interface RecipeModificationInput {
  modification_date: string;
  ingredient_name: string;
  old_quantity?: string;
  old_unit?: string;
  new_quantity?: string;
  new_unit?: string;
  modification_description?: string;
  reason?: string;
  observation?: string;
}

export async function getRecettes(
  search = '',
): Promise<RecetteRecord[]> {
  const db = await getDatabase();
  const term = `%${search.trim()}%`;

  return db.getAllAsync<RecetteRecord>(
    `SELECT * FROM recipes
     WHERE name LIKE ? OR category LIKE ?
     ORDER BY name COLLATE NOCASE ASC`,
    term,
    term,
  );
}

export async function getRecetteById(id: number) {
  const db = await getDatabase();

  return db.getFirstAsync<RecetteRecord>(
    'SELECT * FROM recipes WHERE id = ?',
    id,
  );
}

export function parseIngredients(value: string): IngredientInput[] {
  try {
    const parsed = JSON.parse(value);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed;
  } catch {
    return [];
  }
}

function validateRecette(input: RecetteInput) {
  if (!input.name.trim()) {
    throw new Error('Ampidiro ny anaran’ny recette.');
  }

  if (!Array.isArray(input.ingredients)) {
    throw new Error('Liste ingrédients invalide.');
  }
}

export async function createRecette(input: RecetteInput) {
  validateRecette(input);

  const db = await getDatabase();
  const now = new Date().toISOString();

  const result = await db.runAsync(
    `INSERT INTO recipes (
      name, category, description, ingredients,
      preparation, observation, is_active,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    input.name.trim(),
    input.category?.trim() ?? '',
    input.description?.trim() ?? '',
    JSON.stringify(input.ingredients),
    input.preparation?.trim() ?? '',
    input.observation?.trim() ?? '',
    input.is_active === false ? 0 : 1,
    now,
    now,
  );

  return result.lastInsertRowId;
}

export async function updateRecette(
  id: number,
  input: RecetteInput,
) {
  validateRecette(input);

  const db = await getDatabase();

  await db.runAsync(
    `UPDATE recipes SET
      name = ?, category = ?, description = ?,
      ingredients = ?, preparation = ?,
      observation = ?, is_active = ?, updated_at = ?
     WHERE id = ?`,
    input.name.trim(),
    input.category?.trim() ?? '',
    input.description?.trim() ?? '',
    JSON.stringify(input.ingredients),
    input.preparation?.trim() ?? '',
    input.observation?.trim() ?? '',
    input.is_active === false ? 0 : 1,
    new Date().toISOString(),
    id,
  );
}

export async function deleteRecette(id: number) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM recipes WHERE id = ?', id);
}

export async function getRecipeHistory(recipeId: number) {
  const db = await getDatabase();

  return db.getAllAsync(
    `SELECT * FROM recipe_modifications
     WHERE recipe_id = ?
     ORDER BY modification_date DESC, id DESC`,
    recipeId,
  );
}

export async function addRecipeModification(
  recipeId: number,
  input: RecipeModificationInput,
) {
  const db = await getDatabase();

  const recipe = await getRecetteById(recipeId);

  if (!recipe) {
    throw new Error('Recette introuvable.');
  }

  if (!input.ingredient_name.trim()) {
    throw new Error('Ampidiro ny anaran’ny ingrédient.');
  }

  const result = await db.runAsync(
    `INSERT INTO recipe_modifications (
      recipe_id, modification_date, ingredient_name,
      old_quantity, old_unit, new_quantity, new_unit,
      modification_description, reason, observation,
      created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    recipeId,
    input.modification_date,
    input.ingredient_name.trim(),
    input.old_quantity ?? '',
    input.old_unit ?? '',
    input.new_quantity ?? '',
    input.new_unit ?? '',
    input.modification_description?.trim() ?? '',
    input.reason?.trim() ?? '',
    input.observation?.trim() ?? '',
    new Date().toISOString(),
  );

  return result.lastInsertRowId;
}
