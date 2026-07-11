'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { api, mealPlansApi, mealsApi } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { useToast } from '@/components/ui/Toast';
import { MealPlan, PlannedMeal } from '@/lib/types';
import { formatDate, getDayName, DAYS_OF_WEEK, MEAL_TYPES } from '@/lib/constants';
import Link from 'next/link';

export function MealPlanPage() {
  const { user, refresh } = useAuth();
  const { show } = useToast();
  const [plan, setPlan] = useState<MealPlan | null>(null);
  const [weekStart, setWeekStart] = useState<string>(() => getWeekStart(new Date()));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [availableMeals, setAvailableMeals] = useState<any[]>([]);
  const [editingDay, setEditingDay] = useState<string | null>(null);
  const [editingMealType, setEditingMealType] = useState<'breakfast' | 'lunch' | 'dinner' | 'snacks' | null>(null);

  useEffect(() => {
    loadPlan();
    loadMeals();
  }, [weekStart]);

  const loadPlan = async () => {
    setLoading(true);
    try {
      const data = await mealPlansApi.get(weekStart);
      setPlan(data);
    } catch (error) {
      console.error('Failed to load meal plan:', error);
      show('Failed to load meal plan', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadMeals = async () => {
    try {
      const meals = await mealsApi.list();
      setAvailableMeals(meals);
    } catch (error) {
      console.error('Failed to load meals:', error);
    }
  };

  const handleSave = async () => {
    if (!plan) return;
    setSaving(true);
    try {
      await mealPlansApi.update(weekStart, plan.meals);
      show('Meal plan saved!', 'success');
    } catch (error: any) {
      show(error?.message || 'Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddMeal = (day: string, mealType: 'breakfast' | 'lunch' | 'dinner' | 'snacks', meal: any) => {
    const newMeals = { ...plan?.meals };
    if (!newMeals[day]) newMeals[day] = {};
    
    if (mealType === 'snacks') {
      newMeals[day].snacks = [...(newMeals[day].snacks || []), {
        meal_id: meal.id,
        meal_name: meal.name,
        meal_image: meal.image_url,
        calories: meal.calories,
        servings: 1,
        meal_type: 'snacks',
      }];
    } else {
      newMeals[day][mealType] = {
        meal_id: meal.id,
        meal_name: meal.name,
        meal_image: meal.image_url,
        calories: meal.calories,
        servings: 1,
        meal_type: mealType,
      };
    }
    
    setPlan(prev => prev ? { ...prev, meals: newMeals } : null);
  };

  const handleRemoveMeal = (day: string, mealType: 'breakfast' | 'lunch' | 'dinner' | 'snacks', index?: number) => {
    const newMeals = { ...plan?.meals };
    if (!newMeals[day]) return;

    if (mealType === 'snacks' && index !== undefined) {
      newMeals[day].snacks = newMeals[day].snacks?.filter((_, i) => i !== index) || [];
    } else if (mealType !== 'snacks') {
      delete newMeals[day][mealType];
    }
    
    setPlan(prev => prev ? { ...prev, meals: newMeals } : null);
  };

  const handleChangeWeek = (delta: number) => {
    const current = new Date(weekStart);
    current.setDate(current.getDate() + delta * 7);
    setWeekStart(current.toISOString().split('T')[0]);
  };

  const getWeekLabel = () => {
    const start = new Date(weekStart);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  };

  const getDayMeals = (day: string) => {
    return plan?.meals[day] || {};
  };

  const getDayCalories = (day: string) => {
    const meals = getDayMeals(day);
    let total = 0;
    for (const [type, meal] of Object.entries(meals)) {
      if (type === 'snacks' && Array.isArray(meal)) {
        total += meal.reduce((sum, s) => sum + (s.calories || 0), 0);
      } else if (meal) {
        total += (meal as PlannedMeal).calories || 0;
      }
    }
    return total;
  };

  const getWeekTotalCalories = () => {
    return DAYS_OF_WEEK.reduce((sum, day) => sum + getDayCalories(day), 0);
  };

  return (
    <div className="space-y-6 animate-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">Weekly Meal Plan</h1>
          <p className="text-muted">{getWeekLabel()}</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm" onClick={() => handleChangeWeek(-1)} disabled={loading}>
            ← Prev
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleChangeWeek(1)} disabled={loading}>
            Next →
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setWeekStart(getWeekStart(new Date()))} disabled={loading}>
            This Week
          </Button>
          <Button onClick={handleSave} loading={saving} disabled={!plan || saving}>
            Save Plan
          </Button>
        </div>
      </div>

      {/* Week Summary */}
      <div className="card grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="text-center p-4">
          <div className="text-3xl font-bold text-primary">{getWeekTotalCalories()}</div>
          <div className="text-sm text-muted">Total Calories</div>
        </div>
        <div className="text-center p-4">
          <div className="text-3xl font-bold text-success">{Math.round(getWeekTotalCalories() / 7)}</div>
          <div className="text-sm text-muted">Daily Average</div>
        </div>
        <div className="text-center p-4">
          <div className="text-3xl font-bold text-warning">{DAYS_OF_WEEK.filter(d => Object.keys(getDayMeals(d)).length > 0).length}</div>
          <div className="text-sm text-muted">Days Planned</div>
        </div>
        <div className="text-center p-4">
          <div className="text-3xl font-bold text-info">{Object.values(plan?.meals || {}).flatMap(d => Object.values(d)).flat().length}</div>
          <div className="text-sm text-muted">Total Meals</div>
        </div>
      </div>

      {/* Meal Plan Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {DAYS_OF_WEEK.map((day) => {
          const dayMeals = getDayMeals(day);
          const dayCalories = getDayCalories(day);
          const isToday = day === new Date().toISOString().split('T')[0];
          
          return (
            <div key={day} className={`card ${isToday ? 'ring-2 ring-primary' : ''}`}>
              <div className="flex items-center justify-between mb-3 p-2 rounded-lg bg-surfaceAlt">
                <span className={`font-semibold capitalize ${isToday ? 'text-primary' : ''}`}>
                  {day.charAt(0).toUpperCase() + day.slice(1)}
                </span>
                <span className="text-sm text-muted">{dayCalories} kcal</span>
              </div>

              <div className="space-y-2">
                {MEAL_TYPES.map((mealType) => {
                  const meal = dayMeals[mealType];
                  const isSnacks = mealType === 'snacks';
                  const meals = isSnacks ? (meal as PlannedMeal[]) : meal ? [meal] : [];

                  if (meals.length === 0) {
                    return (
                      <button
                        key={mealType}
                        onClick={() => {
                          setEditingDay(day);
                          setEditingMealType(mealType);
                        }}
                        className="w-full p-3 text-center border-2 border-dashed border-border rounded-lg text-muted hover:border-primary hover:text-primary transition-colors"
                      >
                        + Add {mealType.charAt(0).toUpperCase() + mealType.slice(1)}
                      </button>
                    );
                  }

                  return (
                    <div key={mealType} className="space-y-2">
                      {meals.map((m, index) => (
                        <div key={`${mealType}-${index}`} className="flex items-center gap-2 p-2 bg-surfaceAlt rounded-lg">
                          {m.meal_image && (
                            <img src={m.meal_image} alt={m.meal_name} className="w-12 h-12 rounded-lg object-cover" />
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">{m.meal_name}</p>
                            <p className="text-xs text-muted">{Math.round(m.calories)} kcal × {m.servings} serving{s}</p>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleRemoveMeal(day, mealType, isSnacks ? index : undefined)}
                            className="text-danger hover:text-danger"
                          >
                            ✕
                          </Button>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
      </div>

      {/* Meal Selection Modal */}
      {(editingDay && editingMealType) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-surface rounded-2xl max-w-md w-full max-h-[80vh] overflow-hidden flex flex-col">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <h2 className="text-lg font-bold">Add {editingMealType.charAt(0).toUpperCase() + editingMealType.slice(1)}</h2>
              <Button variant="ghost" size="sm" onClick={() => { setEditingDay(null); setEditingMealType(null); }}>
                ✕
              </Button>
            </div>
            <div className="p-4 overflow-y-auto">
              <div className="space-y-2">
                {availableMeals.map((meal) => (
                  <button
                    key={meal.id}
                    onClick={() => {
                      handleAddMeal(editingDay, editingMealType, meal);
                      setEditingDay(null);
                      setEditingMealType(null);
                    }}
                    className="w-full flex items-center gap-3 p-3 bg-surfaceAlt rounded-lg hover:bg-border transition-colors text-left"
                  >
                    {meal.image_url && <img src={meal.image_url} alt={meal.name} className="w-12 h-12 rounded-lg object-cover" />}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{meal.name}</p>
                      <p className="text-sm text-muted">{Math.round(meal.calories)} kcal • {meal.protein_g}g protein</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function getWeekStart(date: Date): string {
  const d = new Date(date);
  const day = d.getDay(); // 0 = Sunday
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday as start
  d.setDate(diff);
  return d.toISOString().split('T')[0];
}