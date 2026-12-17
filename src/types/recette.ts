
import type { BaseEntity } from './common';

export interface Ingredient {
  name: string;
  quantity: number;
  unit: string;
}

export interface Recette extends BaseEntity {
  name: string;
  category: string | null;
  description: string | null;
  ingredients: Ingredient[];
  preparation: string | null;
  observation: string | null;
  is_active: number;
}

export interface RecetteInput {
  name: string;
  category?: string | null;
  description?: string | null;
  ingredients: Ingredient[];
  preparation?: string | null;
  observation?: string | null;
  is_active?: number;
}

export interface RecipeModification {
  id: number;
  recipe_id: number;
  modification_date: string;
  ingredient_name: string | null;
  old_quantity: number | null;
  new_quantity: number | null;
  old_unit: string | null;
  new_unit: string | null;
  modification_description: string;
  reason: string | null;
  observation: string | null;
  created_at: string;
}

export interface RecipeModificationInput {
  recipe_id: number;
  modification_date: string;
  ingredient_name?: string | null;
  old_quantity?: number | null;
  new_quantity?: number | null;
  old_unit?: string | null;
  new_unit?: string | null;
  modification_description: string;
  reason?: string | null;
  observation?: string | null;
}
