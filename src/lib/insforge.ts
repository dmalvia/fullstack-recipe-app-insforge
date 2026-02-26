import { createClient } from '@insforge/sdk';

const baseUrl = process.env.NEXT_PUBLIC_INSFORGE_BASE_URL || 'https://776am9h6.eu-central.insforge.app';
const anonKey = process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY || '';

export const insforge = createClient({ baseUrl, anonKey });

export type Recipe = {
  id: string;
  title: string;
  description: string | null;
  prep_time: number;
  cook_time: number;
  ingredients: { name: string; quantity: string }[];
  instructions: { step: number; text: string }[];
  category: 'breakfast' | 'lunch' | 'dinner' | 'dessert';
  created_by: string | null;
  is_public: boolean;
  is_ai_generated: boolean;
  image_url: string | null;
  image_key: string | null;
  created_at: string;
  updated_at: string;
};

export type RecipeInsert = Omit<Recipe, 'id' | 'created_at' | 'updated_at'> & {
  id?: string;
  created_at?: string;
  updated_at?: string;
};

export type Favorite = {
  id: string;
  user_id: string;
  recipe_id: string;
  created_at: string;
};

export const CATEGORIES = ['breakfast', 'lunch', 'dinner', 'dessert'] as const;
export const CUISINES = ['Italian', 'Mexican', 'Asian', 'American', 'Indian', 'Mediterranean', 'Other'];
export const DIETARY = ['vegetarian', 'vegan', 'gluten-free', 'dairy-free', 'none'];
