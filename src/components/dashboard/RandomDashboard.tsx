'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { api, mealsApi, logsApi, keywordsApi } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { useToast } from '@/components/ui/Toast';
import { calcDailyCalories, getAdjustedCalories } from '@/lib/constants';
import { Meal, KeywordsResponse } from '@/lib/types';
import { KEYWORD_GROUPS } from '@/lib/constants';

interface SelKw {
  countries: string[];
  cooking_methods: string[];
  carbs: string[];
  protein: string[];
}

const EMPTY_SEL: SelKw = { countries: [], cooking_methods: [], carbs: [], protein: [] };

const GROUP_TITLES: Record<keyof SelKw, string> = {
  countries: 'Countries',
  cooking_methods: 'Cooking Methods',
  carbs: 'Carbs',
  protein: 'Protein',
};

export function RandomDashboard() {
  const { user } = useAuth();
  const { show } = useToast();
  const [kw, setKw] = useState<KeywordsResponse | null>(null);
  const [sel, setSel] = useState<SelKw>(EMPTY_SEL);
  const [meal, setMeal] = useState<Meal | null>(null);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    keywordsApi.get().then(setKw).catch(() => {});
  }, []);

  const toggle = (group: keyof SelKw, v: string) => {
    setSel((s) => ({
      ...s,
      [group]: s[group].includes(v) ? s[group].filter((x) => x !== v) : [...s[group], v],
    }));
  };

  const reset = () => {
    setSel(EMPTY_SEL);
    setMeal(null);
    setExcluded([]);
  };

  const roll = async (reroll = false) => {
    setBusy(true);
    try {
      const m = await mealsApi.random(sel, reroll && meal ? [...excluded, meal.id] : []);
      setMeal(m);
      if (reroll && meal) setExcluded((e) => [...e, meal.id]);
    } catch (e: any) {
      show(e?.message || 'No meal matched', 'error');
    } finally {
      setBusy(false);
    }
  };

  const addToToday = async () => {
    if (!meal) return;
    setAdding(true);
    try {
      await logsApi.add(meal.id);
      show(`${meal.name} added`, 'success');
    } catch (e: any) {
      show(e?.message || 'Could not add', 'error');
    } finally {
      setAdding(false);
    }
  };

  const purpose = user?.profile.purpose || 'random';

  return (
    <div className="max-w-md mx-auto px-4 py-8 space-y-8 animate-in">
      {/* Header */}
      <div className="text-center">
        <p className="text-xs font-bold text-muted uppercase tracking-wider">
          KEYWORDS · {purpose.toUpperCase()} MODE
        </p>
        <h1 className="text-3xl font-bold text-text mt-2">Build your craving.</h1>
        <p className="text-muted mt-2">Tap any chip. Leave blank for total surprise.</p>
      </div>

      {/* Keyword Filters */}
      {kw && (Object.keys(GROUP_TITLES) as (keyof SelKw)[]).map((g) => (
        <div key={g} className="space-y-2">
          <p className="text-sm font-bold text-muted uppercase tracking-wider">{GROUP_TITLES[g]}</p>
          <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4">
            {kw.groups[g].map((v) => (
              <Chip
                key={v}
                selected={sel[g].includes(v)}
                onClick={() => toggle(g, v)}
                className="capitalize whitespace-nowrap"
              >
                {v}
              </Chip>
            ))}
          </div>
        </div>
      ))}

      {/* Action Buttons */}
      <div className="flex gap-3">
        <Button variant="secondary" fullWidth={false} onClick={reset} className="flex-1">
          Reset
        </Button>
        <Button fullWidth={false} loading={busy} onClick={() => roll(!!meal)} className="flex-1">
          {meal ? 'Re-roll' : 'Randomize'}
        </Button>
      </div>

      {/* Meal Card */}
      {meal && (
        <div className="card relative overflow-hidden">
          {meal.image_url && (
            <img src={meal.image_url} alt={meal.name} className="w-full h-56 object-cover" />
          )}
          <div className="p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 pr-4">
                <h2 className="text-2xl font-bold text-text">{meal.name}</h2>
              </div>
              <div className="bg-text text-white rounded-xl px-4 py-2 flex items-center gap-2">
                <span className="text-xl font-bold">{Math.round(meal.calories)}</span>
                <span className="text-sm opacity-80">kcal</span>
              </div>
            </div>

            {meal.description && <p className="text-textSoft">{meal.description}</p>}

            <div className="flex gap-4 text-sm">
              <div className="flex-1">
                <p className="text-xs font-bold text-muted uppercase tracking-wider">Fat</p>
                <p className="font-semibold">{meal.fat_g}g</p>
              </div>
              <div className="flex-1">
                <p className="text-xs font-bold text-muted uppercase tracking-wider">Protein</p>
                <p className="font-semibold">{meal.protein_g}g</p>
              </div>
              <div className="flex-1">
                <p className="text-xs font-bold text-muted uppercase tracking-wider">Carbs</p>
                <p className="font-semibold">{meal.carbs_g}g</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                ...meal.keywords.countries,
                ...meal.keywords.cooking_methods,
                ...meal.keywords.carbs,
                ...meal.keywords.protein,
              ].slice(0, 8).map((k) => (
                <span key={k} className="tag capitalize">{k}</span>
              ))}
              {meal.low_fat && <span className="tag bg-green-100 text-green-700">low-fat</span>}
            </div>

            <Button
              label={`Add to Today  +${Math.round(meal.calories)} kcal`}
              onPress={addToToday}
              loading={adding}
              fullWidth
            />
          </div>
        </div>
      )}
    </div>
  );
}