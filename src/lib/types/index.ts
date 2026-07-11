export interface Profile {
  weight_kg?: number | null;
  height_cm?: number | null;
  birthday?: string | null; // ISO date "YYYY-MM-DD"
  sex?: 'male' | 'female' | null;
  exercise_per_week?: number | null;
  dietary_preferences: string[];
  allergies: string[];
  purpose: 'random' | 'diet';
  water_goal_ml?: number;
  theme?: 'light' | 'dark' | 'system';
  notifications_enabled?: boolean;
  meal_reminders?: {
    breakfast?: string; // HH:mm
    lunch?: string;
    dinner?: string;
  };
}

export interface DbUser {
  id: string;
  email: string;
  is_admin: boolean;
  profile: Profile;
  hashed_password: string;
  created_at: string;
  daily_calorie_target?: number | null;
  daily_calorie_adjusted?: number | null;
  // New fields
  water_goal_ml?: number;
  theme?: 'light' | 'dark' | 'system';
  notifications_enabled?: boolean;
  meal_reminders?: {
    breakfast?: string;
    lunch?: string;
    dinner?: string;
  };
  // Social
  followers_count?: number;
  following_count?: number;
  // Stats
  current_streak?: number;
  longest_streak?: number;
  last_active_date?: string;
}

export interface UserPublic {
  id: string;
  email: string;
  is_admin: boolean;
  profile: Profile;
  daily_calorie_target: number | null;
  daily_calorie_adjusted: number | null;
  water_goal_ml?: number;
  followers_count?: number;
  following_count?: number;
  current_streak?: number;
  longest_streak?: number;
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
  // New fields
  meal_types?: ('breakfast' | 'lunch' | 'dinner' | 'snacks')[];
  servings?: number;
  prep_time_minutes?: number;
  cook_time_minutes?: number;
  ingredients?: Array<{
    name: string;
    quantity: number;
    unit: string;
    category?: string;
  }>;
  instructions?: string[];
  tags?: string[];
  created_by?: string;
  created_at?: string;
  updated_at?: string;
  // Social
  likes_count?: number;
  saves_count?: number;
  comments_count?: number;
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
  meal_types?: ('breakfast' | 'lunch' | 'dinner' | 'snacks')[];
  servings?: number;
  prep_time_minutes?: number;
  cook_time_minutes?: number;
  ingredients?: Array<{
    name: string;
    quantity: number;
    unit: string;
    category?: string;
  }>;
  instructions?: string[];
  tags?: string[];
}

export interface RandomMealInput {
  keywords?: MealKeywords;
  exclude_ids?: string[];
  meal_type?: 'breakfast' | 'lunch' | 'dinner' | 'snacks';
}

export interface LogEntry {
  entry_id: string;
  meal_id: string;
  name: string;
  image_url: string;
  calories: number;
  added_at: string;
  // New fields
  meal_type?: 'breakfast' | 'lunch' | 'dinner' | 'snacks';
  servings?: number;
}

export interface DailyLog {
  id: string;
  user_id: string;
  date: string; // ISO date "YYYY-MM-DD"
  entries: LogEntry[];
  // New fields
  water_ml?: number;
  weight_kg?: number;
  notes?: string;
}

export interface TodayLogResponse {
  date: string;
  entries: LogEntry[];
  consumed: number;
  target: number;
  remaining: number | null;
  purpose: 'random' | 'diet';
  water_ml?: number;
  water_goal_ml?: number;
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
  meal_type?: 'breakfast' | 'lunch' | 'dinner' | 'snacks';
  servings?: number;
}

export interface UpdateLogEntryInput {
  meal_type?: 'breakfast' | 'lunch' | 'dinner' | 'snacks';
  servings?: number;
}

export interface WaterLogInput {
  amount_ml: number;
}

export interface WeightLogInput {
  weight_kg: number;
}

// Meal Plan
export interface MealPlan {
  id: string;
  user_id: string;
  week_start: string; // ISO date (Monday)
  week_end: string; // ISO date (Sunday)
  name?: string;
  meals: {
    [day: string]: {
      breakfast?: MealPlanMeal;
      lunch?: MealPlanMeal;
      dinner?: MealPlanMeal;
      snacks?: MealPlanMeal[];
    };
  };
  created_at: string;
  updated_at: string;
  is_active?: boolean;
}

export interface MealPlanMeal {
  meal_id: string;
  name: string;
  image_url?: string;
  calories: number;
  servings: number;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snacks';
  ingredients?: Array<{
    name: string;
    quantity: number;
    unit: string;
    category?: string;
  }>;
}

export interface MealPlanCreateInput {
  week_start: string;
  name?: string;
  meals?: MealPlan['meals'];
}

export interface MealPlanUpdateInput {
  name?: string;
  meals?: MealPlan['meals'];
}

// Shopping List
export interface ShoppingList {
  id: string;
  user_id: string;
  week_start: string;
  name?: string;
  items: ShoppingItem[];
  completed_items: string[]; // item ids
  created_at: string;
  updated_at: string;
}

export interface ShoppingItem {
  id: string;
  name: string;
  quantity: string;
  unit: string;
  category: string;
  completed: boolean;
  meal_ids: string[];
  notes?: string;
  sort_order?: number;
}

export interface ShoppingListCreateInput {
  week_start: string;
  name?: string;
  items?: ShoppingItem[];
}

export interface ShoppingItemUpdateInput {
  quantity?: string;
  unit?: string;
  category?: string;
  completed?: boolean;
  notes?: string;
  sort_order?: number;
}

// Spoonacular
export interface SpoonacularSearchParams {
  query?: string;
  number?: number;
  diet?: string;
  meal_type?: string;
  cuisine?: string;
  intolerances?: string;
  maxReadyTime?: number;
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
  readyInMinutes?: number;
  servings?: number;
  sourceUrl?: string;
  spoonacularSourceUrl?: string;
  nutrition?: {
    nutrients: Array<{
      name: string;
      amount: number;
      unit: string;
    }>;
  };
  extendedIngredients?: Array<{
    id: number;
    name: string;
    amount: number;
    unit: string;
    original: string;
  }>;
  analyzedInstructions?: Array<{
    name: string;
    steps: Array<{
      number: number;
      step: string;
    }>;
  }>;
}

export interface SpoonacularSearchResponse {
  results: SpoonacularRecipe[];
  totalResults: number;
  offset: number;
  number: number;
}

export interface SpoonacularImportInput {
  results: SpoonacularRecipe[];
}

// Social
export interface Follow {
  follower_id: string;
  following_id: string;
  created_at: string;
}

export interface Like {
  user_id: string;
  meal_id: string;
  created_at: string;
}

export interface Save {
  user_id: string;
  meal_id: string;
  created_at: string;
}

export interface Comment {
  id: string;
  user_id: string;
  meal_id: string;
  content: string;
  created_at: string;
  updated_at?: string;
}

// Notifications
export interface Notification {
  id: string;
  user_id: string;
  type: 'meal_reminder' | 'plan_reminder' | 'water_reminder' | 'follow' | 'like' | 'comment' | 'achievement';
  title: string;
  message: string;
  data?: Record<string, any>;
  read: boolean;
  created_at: string;
}

// Achievements
export interface Achievement {
  id: string;
  user_id: string;
  type: 'first_meal' | 'week_streak' | 'month_streak' | 'weight_goal' | 'water_goal' | 'meal_plan_master' | 'social_butterfly';
  title: string;
  description: string;
  icon: string;
  unlocked_at: string;
  progress?: number;
  target?: number;
}

// Export/Import
export interface ExportData {
  user: UserPublic;
  meals: Meal[];
  logs: DailyLog[];
  meal_plans: MealPlan[];
  shopping_lists: ShoppingList[];
  water_logs: Array<{ date: string; amount_ml: number }>;
  weight_logs: Array<{ date: string; weight_kg: number }>;
  exported_at: string;
}

export interface ImportOptions {
  merge?: boolean;
  overwrite_meals?: boolean;
  overwrite_logs?: boolean;
}

// API Response wrappers
export interface ApiResponse<T> {
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

// Search/Filters
export interface MealFilters {
  query?: string;
  dietary_tags?: string[];
  allergens?: string[];
  low_fat?: boolean;
  meal_types?: string[];
  min_calories?: number;
  max_calories?: number;
  min_protein?: number;
  max_carbs?: number;
  sort?: 'name' | 'calories' | 'protein' | 'created_at';
  order?: 'asc' | 'desc';
  page?: number;
  page_size?: number;
}

export interface LogFilters {
  start_date?: string;
  end_date?: string;
  meal_type?: 'breakfast' | 'lunch' | 'dinner' | 'snacks';
  page?: number;
  page_size?: number;
}

// Webhooks (for future integrations)
export interface WebhookPayload {
  event: 'meal.created' | 'meal.updated' | 'meal.deleted' | 'user.registered' | 'user.updated' | 'log.added' | 'plan.created';
  data: any;
  timestamp: string;
}

// Email templates
export interface EmailTemplate {
  to: string;
  subject: string;
  html: string;
  text?: string;
}