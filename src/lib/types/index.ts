export interface Profile {
  weight_kg?: number | null;
  height_cm?: number | null;
  birthday?: string | null; // ISO date "YYYY-MM-DD"
  sex?: 'male' | 'female' | null;
  exercise_per_week?: number | null;
  dietary_preferences: string[];
  allergies: string[];
  purpose: 'random' | 'diet';
}

export interface User {
  id: string;
  email: string;
  is_admin: boolean;
  profile: Profile;
  hashed_password: string;
  created_at: string;
  daily_calorie_target?: number | null;
  daily_calorie_adjusted?: number | null;
}

export interface UserPublic {
  id: string;
  email: string;
  is_admin: boolean;
  profile: Profile;
  daily_calorie_target: number | null;
  daily_calorie_adjusted: number | null;
}

export interface MealKeywords {
  countries: string[];
  cooking_methods: string[];
  carbs: string[];
  protein: string[];
}

export interface Meal {
  id: string;
  name: string;
  description: string;
  image_url: string;
  calories: number;
  fat_g: number;
  protein_g: number;
  carbs_g: number;
  keywords: MealKeywords;
  dietary_tags: string[];
  allergens: string[];
  low_fat: boolean;
}

export interface MealInput {
  name: string;
  description?: string;
  image_url?: string;
  calories: number;
  fat_g?: number;
  protein_g?: number;
  carbs_g?: number;
  keywords?: MealKeywords;
  dietary_tags?: string[];
  allergens?: string[];
  low_fat?: boolean;
}

export interface RandomMealInput {
  keywords?: MealKeywords;
  exclude_ids?: string[];
}

export interface LogEntry {
  entry_id: string;
  meal_id: string;
  name: string;
  image_url: string;
  calories: number;
  added_at: string;
}

export interface DailyLog {
  id: string;
  user_id: string;
  date: string; // ISO date "YYYY-MM-DD"
  entries: LogEntry[];
}

export interface TodayLogResponse {
  date: string;
  entries: LogEntry[];
  consumed: number;
  target: number;
  remaining: number | null;
  purpose: 'random' | 'diet';
}

export interface KeywordsResponse {
  groups: MealKeywords;
  dietary_preferences: string[];
  allergies: string[];
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface RegisterInput {
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface ProfileUpdateInput extends Partial<Profile> {}

export interface AddLogInput {
  meal_id: string;
}

export interface SpoonacularSearchParams {
  query?: string;
  number?: number;
}

export interface SpoonacularRecipe {
  id: number;
  title: string;
  image?: string;
  summary?: string;
  cuisines?: string[];
  diets?: string[];
  vegetarian?: boolean;
  vegan?: boolean;
  glutenFree?: boolean;
  dairyFree?: boolean;
  nutrition?: {
    nutrients: Array<{
      name: string;
      amount: number;
    }>;
  };
}

export interface SpoonacularSearchResponse {
  results: SpoonacularRecipe[];
  totalResults: number;
}

export interface SpoonacularImportInput {
  results: SpoonacularRecipe[];
}