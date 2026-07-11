import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date, options?: Intl.DateTimeFormatOptions): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-US', { 
    weekday: 'short', 
    month: 'short', 
    day: 'numeric',
    ...options 
  });
}

export function formatTime(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

export function getTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(date);
}

export function getWeekStart(date: Date = new Date()): string {
  const d = new Date(date);
  const day = d.getDay(); // 0 = Sunday
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday as start
  d.setDate(diff);
  return d.toISOString().split('T')[0];
}

export function getWeekEnd(weekStart: string): string {
  const d = new Date(weekStart);
  d.setDate(d.getDate() + 6);
  return d.toISOString().split('T')[0];
}

export function getDayName(date: Date): string {
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const day = date.getDay();
  return days[day === 0 ? 6 : day - 1]; // Monday = 0
}

export function getMacroPercentages(protein: number, carbs: number, fat: number): { protein: number; carbs: number; fat: number } {
  const proteinCals = protein * 4;
  const carbCals = carbs * 4;
  const fatCals = fat * 9;
  const total = proteinCals + carbCals + fatCals;
  if (total === 0) return { protein: 0, carbs: 0, fat: 0 };
  return {
    protein: Math.round((proteinCals / total) * 100),
    carbs: Math.round((carbCals / total) * 100),
    fat: Math.round((fatCals / total) * 100),
  };
}

export function calculateMealNutrition(meal: any, servings: number = 1): { calories: number; protein: number; carbs: number; fat: number } {
  const factor = servings;
  return {
    calories: Math.round(meal.calories * factor),
    protein: Math.round((meal.protein_g || 0) * factor * 10) / 10,
    carbs: Math.round((meal.carbs_g || 0) * factor * 10) / 10,
    fat: Math.round((meal.fat_g || 0) * factor * 10) / 10,
  };
}

export function aggregateNutrition(meals: Array<{ meal: any; servings: number }>): { calories: number; protein: number; carbs: number; fat: number } {
  return meals.reduce((acc, { meal, servings }) => {
    const n = calculateMealNutrition(meal, servings);
    return {
      calories: acc.calories + n.calories,
      protein: acc.protein + n.protein,
      carbs: acc.carbs + n.carbs,
      fat: acc.fat + n.fat,
    };
  }, { calories: 0, protein: 0, carbs: 0, fat: 0 });
}

export function consolidateShoppingItems(items: Array<{ name: string; quantity: string; unit: string; category: string; meal_ids: string[] }>): Array<{ name: string; quantity: string; unit: string; category: string; meal_ids: string[] }> {
  const consolidated = new Map<string, { quantity: number; unit: string; category: string; meal_ids: Set<string> }>();
  
  for (const item of items) {
    const key = `${item.name.toLowerCase()}|${item.unit}|${item.category}`;
    const existing = consolidated.get(key);
    
    const qty = parseFloat(item.quantity) || 1;
    
    if (existing) {
      existing.quantity += qty;
      item.meal_ids.forEach(mid => existing.meal_ids.add(mid));
    } else {
      consolidated.set(key, {
        quantity: qty,
        unit: item.unit,
        category: item.category,
        meal_ids: new Set(item.meal_ids),
      });
    }
  }
  
  return Array.from(consolidated.entries()).map(([key, value]) => {
    const [name, unit, category] = key.split('|');
    return {
      name: name.charAt(0).toUpperCase() + name.slice(1),
      quantity: value.quantity.toString(),
      unit: value.unit,
      category: value.category,
      meal_ids: Array.from(value.meal_ids),
    };
  });
}

export function generateShoppingListFromMealPlan(mealPlan: any): Array<{ name: string; quantity: string; unit: string; category: string; meal_ids: string[] }> {
  const items: Array<{ name: string; quantity: string; unit: string; category: string; meal_ids: string[] }> = [];
  
  for (const [day, meals] of Object.entries(mealPlan.meals || {})) {
    const dayMeals = meals as any;
    for (const [mealType, meal] of Object.entries(dayMeals)) {
      if (!meal || Array.isArray(meal)) continue;
      const plannedMeal = meal as any;
      if (plannedMeal.ingredients && Array.isArray(plannedMeal.ingredients)) {
        for (const ingredient of plannedMeal.ingredients) {
          items.push({
            name: ingredient.name,
            quantity: (ingredient.quantity * plannedMeal.servings).toString(),
            unit: ingredient.unit,
            category: ingredient.category || 'other',
            meal_ids: [plannedMeal.meal_id],
          });
        }
      }
    }
    // Handle snacks array
    if (dayMeals.snacks && Array.isArray(dayMeals.snacks)) {
      for (const snack of dayMeals.snacks) {
        if (snack.ingredients && Array.isArray(snack.ingredients)) {
          for (const ingredient of snack.ingredients) {
            items.push({
              name: ingredient.name,
              quantity: (ingredient.quantity * snack.servings).toString(),
              unit: ingredient.unit,
              category: ingredient.category || 'other',
              meal_ids: [snack.meal_id],
            });
          }
        }
      }
    }
  }
  
  return consolidateShoppingItems(items);
}

export const SHOPPING_CATEGORIES = [
  'produce', 'meat', 'seafood', 'dairy', 'pantry', 'frozen', 'bakery', 'beverages', 'snacks', 'spices', 'other'
];

export const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snacks'] as const;

export const DAYS_OF_WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;

export function sortByCategory(items: any[]): any[] {
  const categoryOrder = SHOPPING_CATEGORIES;
  return [...items].sort((a, b) => {
    const aIndex = categoryOrder.indexOf(a.category?.toLowerCase() || 'other');
    const bIndex = categoryOrder.indexOf(b.category?.toLowerCase() || 'other');
    return aIndex - bIndex;
  });
}

export function debounce<T extends (...args: any[]) => any>(fn: T, delay: number): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

export function throttle<T extends (...args: any[]) => any>(fn: T, limit: number): (...args: Parameters<T>) => void {
  let inThrottle = false;
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      fn(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

export function classNames(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}