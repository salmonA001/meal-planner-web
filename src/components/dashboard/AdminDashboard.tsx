'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { api, mealsApi, spoonacularApi } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Chip } from '@/components/ui/Chip';
import { useToast } from '@/components/ui/Toast';
import { MealInput, SpoonacularRecipe } from '@/lib/types';
import { KEYWORD_GROUPS, DIETARY_OPTIONS, ALLERGEN_OPTIONS } from '@/lib/constants';

export function AdminDashboard() {
  const { user } = useAuth();
  const { show } = useToast();
  
  // Meal form state
  const [mealForm, setMealForm] = useState<MealInput>({
    name: '',
    description: '',
    image_url: '',
    calories: 0,
    fat_g: 0,
    protein_g: 0,
    carbs_g: 0,
    keywords: { countries: [], cooking_methods: [], carbs: [], protein: [] },
    dietary_tags: [],
    allergens: [],
    low_fat: false,
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  
  // Spoonacular state
  const [spoonQuery, setSpoonQuery] = useState('thai');
  const [spoonResults, setSpoonResults] = useState<SpoonacularRecipe[]>([]);
  const [spoonLoading, setSpoonLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [selectedSpoonIds, setSelectedSpoonIds] = useState<Set<number>>(new Set());
  
  // Meals list
  const [meals, setMeals] = useState<any[]>([]);
  const [loadingMeals, setLoadingMeals] = useState(true);

  const loadMeals = async () => {
    try {
      const data = await mealsApi.list();
      setMeals(data);
    } catch (e) {
      show('Failed to load meals', 'error');
    } finally {
      setLoadingMeals(false);
    }
  };

  useEffect(() => {
    if (user?.is_admin) loadMeals();
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await mealsApi.update(editingId, mealForm);
        show('Meal updated', 'success');
      } else {
        await mealsApi.create(mealForm);
        show('Meal created', 'success');
      }
      resetForm();
      loadMeals();
    } catch (e: any) {
      show(e?.message || 'Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (meal: any) => {
    setEditingId(meal.id);
    setMealForm({
      name: meal.name,
      description: meal.description,
      image_url: meal.image_url,
      calories: meal.calories,
      fat_g: meal.fat_g,
      protein_g: meal.protein_g,
      carbs_g: meal.carbs_g,
      keywords: meal.keywords,
      dietary_tags: meal.dietary_tags,
      allergens: meal.allergens,
      low_fat: meal.low_fat,
    });
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this meal?')) return;
    try {
      await mealsApi.delete(id);
      show('Meal deleted', 'success');
      loadMeals();
    } catch (e: any) {
      show(e?.message || 'Failed to delete', 'error');
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setMealForm({
      name: '',
      description: '',
      image_url: '',
      calories: 0,
      fat_g: 0,
      protein_g: 0,
      carbs_g: 0,
      keywords: { countries: [], cooking_methods: [], carbs: [], protein: [] },
      dietary_tags: [],
      allergens: [],
      low_fat: false,
    });
  };

  const searchSpoonacular = async () => {
    setSpoonLoading(true);
    try {
      const data = await spoonacularApi.search(spoonQuery, 10);
      setSpoonResults(data.results || []);
      setSelectedSpoonIds(new Set());
    } catch (e: any) {
      show(e?.message || 'Search failed', 'error');
    } finally {
      setSpoonLoading(false);
    }
  };

  const toggleSpoonSelection = (id: number) => {
    const newSet = new Set(selectedSpoonIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedSpoonIds(newSet);
  };

  const importSelected = async () => {
    const toImport = spoonResults.filter((r) => selectedSpoonIds.has(r.id));
    if (!toImport.length) return;
    
    setImporting(true);
    try {
      await spoonacularApi.import(toImport);
      show(`Imported ${toImport.length} meals`, 'success');
      setSelectedSpoonIds(new Set());
      loadMeals();
    } catch (e: any) {
      show(e?.message || 'Import failed', 'error');
    } finally {
      setImporting(false);
    }
  };

  const toggleKeyword = (group: string, value: string) => {
    const current = mealForm.keywords[group as keyof typeof mealForm.keywords] || [];
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    setMealForm({ ...mealForm, keywords: { ...mealForm.keywords, [group]: next } });
  };

  const toggleArray = (arr: string[], value: string) => {
    const next = arr.includes(value)
      ? arr.filter((v) => v !== value)
      : [...arr, value];
    return next;
  };

  if (!user?.is_admin) {
    return (
      <div className="max-w-md mx-auto px-4 py-8 text-center">
        <p className="text-muted">Admin access required</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-8 animate-in">
      <h1 className="text-2xl font-bold text-text">Admin Dashboard</h1>

      {/* Meal Form */}
      <div className="card">
        <h2 className="section-title mb-4">{editingId ? 'Edit Meal' : 'Create Meal'}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Name"
              value={mealForm.name}
              onChange={(e) => setMealForm({ ...mealForm, name: e.target.value })}
              required
            />
            <Input
              label="Calories"
              type="number"
              min="0"
              value={mealForm.calories}
              onChange={(e) => setMealForm({ ...mealForm, calories: parseInt(e.target.value) || 0 })}
              required
            />
            <Input
              label="Fat (g)"
              type="number"
              min="0"
              step="0.1"
              value={mealForm.fat_g}
              onChange={(e) => setMealForm({ ...mealForm, fat_g: parseFloat(e.target.value) || 0 })}
            />
            <Input
              label="Protein (g)"
              type="number"
              min="0"
              step="0.1"
              value={mealForm.protein_g}
              onChange={(e) => setMealForm({ ...mealForm, protein_g: parseFloat(e.target.value) || 0 })}
            />
            <Input
              label="Carbs (g)"
              type="number"
              min="0"
              step="0.1"
              value={mealForm.carbs_g}
              onChange={(e) => setMealForm({ ...mealForm, carbs_g: parseFloat(e.target.value) || 0 })}
            />
            <Input
              label="Image URL"
              value={mealForm.image_url}
              onChange={(e) => setMealForm({ ...mealForm, image_url: e.target.value })}
            />
          </div>
          
          <Input
            label="Description"
            value={mealForm.description}
            onChange={(e) => setMealForm({ ...mealForm, description: e.target.value })}
            className="min-h-[80px]"
          />

          {/* Keywords */}
          <div className="space-y-3">
            <p className="text-sm font-bold text-muted uppercase tracking-wider">Keywords</p>
            {(Object.keys(KEYWORD_GROUPS) as (keyof typeof KEYWORD_GROUPS)[]).map((group) => (
              <div key={group} className="space-y-1">
                <p className="text-xs font-medium text-muted capitalize">{group.replace('_', ' ')}</p>
                <div className="flex flex-wrap gap-2">
                  {KEYWORD_GROUPS[group].map((v) => (
                    <Chip
                      key={v}
                      selected={mealForm.keywords[group].includes(v)}
                      onClick={() => toggleKeyword(group, v)}
                      className="capitalize"
                    >
                      {v}
                    </Chip>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Dietary Tags */}
          <div className="space-y-2">
            <p className="text-sm font-bold text-muted uppercase tracking-wider">Dietary Tags</p>
            <div className="flex flex-wrap gap-2">
              {DIETARY_OPTIONS.map((d) => (
                <Chip
                  key={d}
                  selected={mealForm.dietary_tags.includes(d)}
                  onClick={() => setMealForm({ ...mealForm, dietary_tags: toggleArray(mealForm.dietary_tags, d) })}
                  className="capitalize"
                >
                  {d.replace('-', ' ')}
                </Chip>
              ))}
            </div>
          </div>

          {/* Allergens */}
          <div className="space-y-2">
            <p className="text-sm font-bold text-muted uppercase tracking-wider">Allergens</p>
            <div className="flex flex-wrap gap-2">
              {ALLERGEN_OPTIONS.map((a) => (
                <Chip
                  key={a}
                  selected={mealForm.allergens.includes(a)}
                  onClick={() => setMealForm({ ...mealForm, allergens: toggleArray(mealForm.allergens, a) })}
                  className="capitalize"
                >
                  {a}
                </Chip>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={mealForm.low_fat}
              onChange={(e) => setMealForm({ ...mealForm, low_fat: e.target.checked })}
              className="rounded border-border text-primary"
            />
            <span className="text-sm">Low Fat</span>
          </label>

          <div className="flex gap-3 pt-4">
            <Button type="submit" loading={saving} className="flex-1">
              {editingId ? 'Update Meal' : 'Create Meal'}
            </Button>
            {editingId && (
              <Button type="button" variant="secondary" onClick={resetForm} className="flex-1">
                Cancel
              </Button>
            )}
          </div>
        </form>
      </div>

      {/* Spoonacular Import */}
      <div className="card">
        <h2 className="section-title mb-4">Import from Spoonacular</h2>
        <div className="flex gap-3 mb-4">
          <Input
            label="Search"
            value={spoonQuery}
            onChange={(e) => setSpoonQuery(e.target.value)}
            placeholder="e.g., thai, italian, vegetarian"
            className="flex-1"
          />
          <Button onClick={searchSpoonacular} loading={spoonLoading} disabled={spoonLoading}>
            Search
          </Button>
        </div>

        {spoonResults.length > 0 && (
          <div className="space-y-3 mb-4 max-h-96 overflow-y-auto">
            {spoonResults.map((recipe) => (
              <label key={recipe.id} className="flex items-center gap-3 p-3 bg-surfaceAlt rounded-lg border border-border cursor-pointer hover:bg-border/50">
                <input
                  type="checkbox"
                  checked={selectedSpoonIds.has(recipe.id)}
                  onChange={() => toggleSpoonSelection(recipe.id)}
                  className="rounded border-border text-primary"
                />
                {recipe.image && <img src={recipe.image} alt={recipe.title} className="w-12 h-12 rounded-lg object-cover" />}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-text truncate">{recipe.title}</p>
                  <p className="text-xs text-muted">{recipe.cuisines?.join(', ')}</p>
                </div>
              </label>
            ))}
          </div>
        )}

        <Button onClick={importSelected} loading={importing} disabled={selectedSpoonIds.size === 0 || importing}>
          Import {selectedSpoonIds.size} Selected
        </Button>
      </div>

      {/* Meals List */}
      <div className="card">
        <h2 className="section-title mb-4">All Meals ({meals.length})</h2>
        {loadingMeals ? (
          <div className="text-center py-8 text-muted">Loading...</div>
        ) : (
          <div className="space-y-2">
            {meals.map((meal) => (
              <div key={meal.id} className="flex items-center gap-3 p-3 bg-surfaceAlt rounded-lg border border-border">
                {meal.image_url && <img src={meal.image_url} alt={meal.name} className="w-10 h-10 rounded-lg object-cover" />}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-text truncate">{meal.name}</p>
                  <p className="text-xs text-muted">{Math.round(meal.calories)} kcal · {meal.keywords?.countries?.join(', ')}</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => handleEdit(meal)}>
                  Edit
                </Button>
                <Button variant="ghost" size="sm" onClick={() => handleDelete(meal.id)} className="text-danger">
                  Delete
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}