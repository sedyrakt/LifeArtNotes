
import { recettesRepository } from './recettes.repository';
import type {
  Ingredient,
  Recette,
  RecetteInput,
  RecipeModification,
  RecipeModificationInput,
} from '../../types';

function validateRecipe(input: RecetteInput): string | null {
  if (!input.name?.trim()) return 'Ampidiro ny anaran’ny recette.';

  if (!Array.isArray(input.ingredients)) {
    return 'Tsy marina ny lisitry ny ingrédients.';
  }

  for (const ingredient of input.ingredients) {
    if (!ingredient.name?.trim()) {
      return 'Misy ingrédient tsy manana anarana.';
    }
  }

  return null;
}

export const recettesService = {
  async create(input: RecetteInput): Promise<number> {
    const error = validateRecipe(input);
    if (error) throw new Error(error);

    return recettesRepository.create(input);
  },

  async update(id: number, input: RecetteInput): Promise<void> {
    const error = validateRecipe(input);
    if (error) throw new Error(error);

    const existing = await recettesRepository.getById(id);
    if (!existing) throw new Error('Recette introuvable.');

    await recettesRepository.update(id, input);
  },

  getById(id: number): Promise<Recette | null> {
    return recettesRepository.getById(id);
  },

  getAll(search = '', includeInactive = true): Promise<Recette[]> {
    return recettesRepository.getAll(search, includeInactive);
  },

  async delete(id: number): Promise<void> {
    const existing = await recettesRepository.getById(id);
    if (!existing) throw new Error('Recette introuvable.');

    await recettesRepository.delete(id);
  },

  async addModification(
    input: RecipeModificationInput
  ): Promise<number> {
    const recipe = await recettesRepository.getById(input.recipe_id);
    if (!recipe) throw new Error('Recette introuvable.');

    if (!input.ingredient_name?.trim()) {
      throw new Error('Ampidiro ny anaran’ny ingrédient.');
    }

    if (!input.modification_date) {
      throw new Error('Ampidiro ny daty nanaovana modification.');
    }

    return recettesRepository.addModification(input);
  },

  getHistory(recipeId: number): Promise<RecipeModification[]> {
    return recettesRepository.getHistory(recipeId);
  },

  async replaceIngredients(
    recipeId: number,
    ingredients: Ingredient[]
  ): Promise<void> {
    const recipe = await recettesRepository.getById(recipeId);
    if (!recipe) throw new Error('Recette introuvable.');

    if (!Array.isArray(ingredients)) {
      throw new Error('Liste ingrédients invalide.');
    }

    await recettesRepository.updateIngredients(recipeId, ingredients);
  },
};
