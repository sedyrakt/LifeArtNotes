
import { getDatabase } from '../../database';
import type {
  Ingredient,
  Recette,
  RecetteInput,
  RecipeModification,
  RecipeModificationInput,
} from '../../types';

const now = () => new Date().toISOString();

function parseIngredients(value: unknown): Ingredient[] {
  if (Array.isArray(value)) return value as Ingredient[];

  if (typeof value !== 'string' || !value.trim()) return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapRecipe(row: any): Recette {
  return {
    ...row,
    ingredients: parseIngredients(row.ingredients),
    is_active: Boolean(row.is_active),
  } as Recette;
}

export const recettesRepository = {
  async create(input: RecetteInput): Promise<number> {
    const db = await getDatabase();
    const date = now();

    const result = await db.runAsync(
      `INSERT INTO recipes
       (name, category, description, ingredients, preparation,
        observation, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      input.name.trim(),
      input.category?.trim() || null,
      input.description?.trim() || null,
      JSON.stringify(input.ingredients ?? []),
      input.preparation?.trim() || null,
      input.observation?.trim() || null,
      input.is_active === false ? 0 : 1,
      date,
      date
    );

    return result.lastInsertRowId;
  },

  async getById(id: number): Promise<Recette | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<any>(
      'SELECT * FROM recipes WHERE id = ?',
      id
    );

    return row ? mapRecipe(row) : null;
  },

  async getAll(search = '', includeInactive = true): Promise<Recette[]> {
    const db = await getDatabase();
    const term = `%${search.trim()}%`;

    const rows = includeInactive
      ? await db.getAllAsync<any>(
          `SELECT * FROM recipes
           WHERE name LIKE ? OR category LIKE ? OR description LIKE ?
           ORDER BY name COLLATE NOCASE ASC`,
          term, term, term
        )
      : await db.getAllAsync<any>(
          `SELECT * FROM recipes
           WHERE is_active = 1
             AND (name LIKE ? OR category LIKE ? OR description LIKE ?)
           ORDER BY name COLLATE NOCASE ASC`,
          term, term, term
        );

    return rows.map(mapRecipe);
  },

  async update(id: number, input: RecetteInput): Promise<void> {
    const db = await getDatabase();

    await db.runAsync(
      `UPDATE recipes SET
       name = ?,
       category = ?,
       description = ?,
       ingredients = ?,
       preparation = ?,
       observation = ?,
       is_active = ?,
       updated_at = ?
       WHERE id = ?`,
      input.name.trim(),
      input.category?.trim() || null,
      input.description?.trim() || null,
      JSON.stringify(input.ingredients ?? []),
      input.preparation?.trim() || null,
      input.observation?.trim() || null,
      input.is_active === false ? 0 : 1,
      now(),
      id
    );
  },

  async delete(id: number): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM recipes WHERE id = ?', id);
  },

  async addModification(
    input: RecipeModificationInput
  ): Promise<number> {
    const db = await getDatabase();

    const result = await db.runAsync(
      `INSERT INTO recipe_modifications
       (recipe_id, modification_date, ingredient_name,
        old_quantity, old_unit, new_quantity, new_unit,
        modification_description, reason, observation, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      input.recipe_id,
      input.modification_date,
      input.ingredient_name,
      input.old_quantity ?? null,
      input.old_unit ?? null,
      input.new_quantity ?? null,
      input.new_unit ?? null,
      input.modification_description?.trim() || null,
      input.reason?.trim() || null,
      input.observation?.trim() || null,
      now()
    );

    return result.lastInsertRowId;
  },

  async getHistory(recipeId: number): Promise<RecipeModification[]> {
    const db = await getDatabase();

    return db.getAllAsync<RecipeModification>(
      `SELECT * FROM recipe_modifications
       WHERE recipe_id = ?
       ORDER BY modification_date DESC, id DESC`,
      recipeId
    );
  },

  async updateIngredients(
    recipeId: number,
    ingredients: Ingredient[]
  ): Promise<void> {
    const db = await getDatabase();

    await db.runAsync(
      `UPDATE recipes
       SET ingredients = ?, updated_at = ?
       WHERE id = ?`,
      JSON.stringify(ingredients),
      now(),
      recipeId
    );
  },
};
