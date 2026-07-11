export const SEX_OPTIONS = ['male', 'female'] as const;
export const PURPOSE_OPTIONS = ['random', 'diet'] as const;

export const ACTIVITY_FACTORS: Record<number, number> = {
  0: 1.2,
  1: 1.3,
  2: 1.375,
  3: 1.46,
  4: 1.55,
  5: 1.65,
  6: 1.725,
  7: 1.9,
};

export const KEYWORD_GROUPS = {
  countries: [
    'thai', 'japanese', 'chinese', 'korean', 'indian', 'vietnamese', 'laos', 'lebanon',
    'mexican', 'italian', 'french', 'spanish', 'american', 'nordic', 'german', 'british'
  ],
  cooking_methods: ['fry', 'boil', 'grill', 'bake', 'steam', 'stir-fry', 'stew', 'smoke'],
  carbs: ['noodles', 'rice', 'bread', 'pasta', 'low-carbs'],
  protein: ['chicken', 'egg', 'pork', 'beef', 'fish', 'seafood', 'tofu'],
};

export const DIETARY_OPTIONS = [
  'vegetarian', 'vegan', 'gluten-free', 'dairy-free', 'nut-free', 'halal', 'kosher'
];

export const ALLERGEN_OPTIONS = [
  'nuts', 'dairy', 'gluten', 'shellfish', 'egg', 'soy'
];

export const DIET_TO_ALLERGENS: Record<string, string[]> = {
  'gluten-free': ['gluten'],
  'dairy-free': ['dairy'],
  'nut-free': ['nuts'],
};

export interface Profile {
  weight_kg?: number | null;
  height_cm?: number | null;
  birthday?: string | null;
  sex?: 'male' | 'female' | null;
  exercise_per_week?: number | null;
  dietary_preferences: string[];
  allergies: string[];
  purpose: 'random' | 'diet';
}

export function calcAge(birthday: string | null | undefined): number | null {
  if (!birthday) return null;
  try {
    const b = new Date(birthday);
    if (isNaN(b.getTime())) return null;
    const t = new Date();
    let age = t.getFullYear() - b.getFullYear();
    const m = t.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && t.getDate() < b.getDate())) age--;
    return age;
  } catch {
    return null;
  }
}

export function calcDailyCalories(profile: Profile): number | null {
  const age = calcAge(profile.birthday);
  if (!profile.weight_kg || !profile.height_cm || !age || !profile.sex) return null;
  
  let bmr: number;
  if (profile.sex === 'male') {
    bmr = 10 * profile.weight_kg + 6.25 * profile.height_cm - 5 * age + 5;
  } else {
    bmr = 10 * profile.weight_kg + 6.25 * profile.height_cm - 5 * age - 161;
  }
  
  const activity = ACTIVITY_FACTORS[Math.floor(profile.exercise_per_week || 0)] || 1.2;
  return Math.round(bmr * activity);
}

export function mealMatchesUser(meal: any, profile: Profile, dietMode: boolean): boolean {
  const tags = new Set(meal.dietary_tags || []);
  const allergens = new Set(meal.allergens || []);
  
  // Check required dietary preferences
  for (const must of ['vegetarian', 'vegan', 'halal', 'kosher']) {
    if (profile.dietary_preferences?.includes(must) && !tags.has(must)) {
      return false;
    }
  }
  
  // Check allergens
  const excluded = new Set(profile.allergies || []);
  for (const pref of profile.dietary_preferences || []) {
    for (const a of DIET_TO_ALLERGENS[pref] || []) {
      excluded.add(a);
    }
  }
  
  for (const a of excluded) {
    if (allergens.has(a)) return false;
  }
  
  // Diet mode requires low_fat
  if (dietMode && !meal.low_fat) return false;
  
  return true;
}

export function mealMatchesKeywords(meal: any, kw: any): boolean {
  const mealKw = meal.keywords || {};
  
  for (const [group, selected] of Object.entries(kw || {})) {
    if (!selected || (selected as string[]).length === 0) continue;
    const mvals = new Set(mealKw[group] || []);
    const hasMatch = (selected as string[]).some((v) => mvals.has(v));
    if (!hasMatch) return false;
  }
  
  return true;
}

export function todayISO(): string {
  return new Date().toISOString().split('T')[0];
}

export function nowUTC(): Date {
  return new Date();
}