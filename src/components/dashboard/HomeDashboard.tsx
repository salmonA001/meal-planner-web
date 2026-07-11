'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/providers/AuthProvider';
import { api, mealsApi, logsApi, keywordsApi } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { useToast } from '@/components/ui/Toast';
import { calcDailyCalories, getAdjustedCalories } from '@/lib/constants';
import { Profile, Meal, TodayLogResponse, KeywordsResponse } from '@/lib/types';
import { KEYWORD_GROUPS, DIETARY_OPTIONS, ALLERGEN_OPTIONS } from '@/lib/constants';
import { format } from 'date-fns';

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

export function HomeDashboard() {
  const { user, refresh } = useAuth();
  const { show } = useToast();
  const [today, setToday] = useState<TodayLogResponse | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [kw, setKw] = useState<KeywordsResponse | null>(null);
  const [sel, setSel] = useState<SelKw>(EMPTY_SEL);
  const [meal, setMeal] = useState<Meal | null>(null);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [rolling, setRolling] = useState(false);
  const [adding, setAdding] = useState(false);

  const load = async () => {
    try {
      const t = await logsApi.today();
      setToday(t);
    } catch {}
  };

  useEffect(() => {
    load();
    keywordsApi.get().then(setKw).catch(() => {});
  }, []);

  useEffect(() => {
    if (user) load();
  }, [user]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const toggle = (group: keyof SelKw, v: string) => {
    setSel((s) => ({
      ...s,
      [group]: s[group].includes(v) ? s[group].filter((x) => x !== v) : [...s[group], v],
    }));
  };

  const roll = async () => {
    setRolling(true);
    try {
      const m = await mealsApi.random(sel, meal ? [...excluded, meal.id] : []);
      if (meal) setExcluded((e) => [...e, meal.id]);
      setMeal(m);
    } catch (e: any) {
      show(e?.message || 'No meal matched', 'error');
    } finally {
      setRolling(false);
    }
  };

  const addToToday = async () => {
    if (!meal) return;
    setAdding(true);
    try {
      await logsApi.add(meal.id);
      show(`${meal.name} added · +${Math.round(meal.calories)} kcal`, 'success');
      await load();
      setMeal(null);
    } catch (e: any) {
      show(e?.message || 'Could not add', 'error');
    } finally {
      setAdding(false);
    }
  };

  const removeEntry = async (entryId: string) => {
    try {
      await logsApi.deleteEntry(entryId);
      await load();
    } catch (e: any) {
      show(e?.message || 'Could not remove', 'error');
    }
  };

  const clearAll = async () => {
    try {
      await logsApi.clear();
      await load();
      show('Today cleared', 'success');
    } catch (e: any) {
      show(e?.message || 'Could not clear', 'error');
    }
  };

  const target = today?.target || 0;
  const consumed = today?.consumed || 0;
  const remaining = today?.remaining ?? null;
  const purpose = today?.purpose || user?.profile.purpose || 'random';
  const age = calcAge(user?.profile.birthday);
  const profileLine = [
    user?.profile.sex ? user.profile.sex[0].toUpperCase() + user.profile.sex.slice(1) : null,
    age !== null ? `${age} years` : null,
    user?.profile.weight_kg ? `${user.profile.weight_kg}kg` : null,
    user?.profile.height_cm ? `${user.profile.height_cm}cm` : null,
  ].filter(Boolean).join(', ');

  return (
    <div className="space-y-6 animate-in">
      {/* Header + Stats */}
      <div className="card">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-text">
                {purpose === 'diet' ? 'Diet Planner' : 'Random Meal Generator'}
              </h1>
              {profileLine && <p className="text-sm text-muted mt-1">{profileLine}</p>}
            </div>
          </div>
          <Link href="/dashboard/profile" className="flex items-center gap-2 px-4 py-2 rounded-lg bg-surfaceAlt text-text hover:bg-border transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <span className="text-sm font-semibold">Edit Profile</span>
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <StatTile
            label={purpose === 'diet' ? 'Daily Energy Need (−400)' : 'Daily Energy Need'}
            value={target ? `${Math.round(target)}` : '—'}
            unit="calories/day"
            bg="tintBlue"
            ink="tintBlueInk"
          />
          <StatTile
            label="Consumed Today"
            value={`${Math.round(consumed)}`}
            unit="calories"
            bg="tintOrange"
            ink="tintOrangeInk"
          />
          <StatTile
            label="Remaining"
            value={remaining === null ? '—' : `${Math.max(0, Math.round(remaining))}`}
            unit="calories"
            bg="tintGreen"
            ink="tintGreenInk"
          />
        </div>
      </div>

      {/* Keyword Filters */}
      <div className="card">
        <h2 className="section-title mb-4">Filter by Keywords</h2>
        {kw && (Object.keys(GROUP_TITLES) as (keyof SelKw)[]).map((g) => (
          <div key={g} className="mb-6">
            <p className="text-xs font-bold text-muted uppercase tracking-wider mb-3">{GROUP_TITLES[g]}</p>
            <div className="flex flex-wrap gap-2">
              {kw.groups[g].map((v) => (
                <Chip
                  key={v}
                  selected={sel[g].includes(v)}
                  onClick={() => toggle(g, v)}
                  className="capitalize"
                >
                  {v}
                </Chip>
              ))}
            </div>
          </div>
        ))}
        {(sel.countries.length + sel.cooking_methods.length + sel.carbs.length + sel.protein.length) > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setSel(EMPTY_SEL)} className="text-primary">
            Clear all filters
          </Button>
        )}
      </div>

      {/* Random Meal */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="section-title">Your Meal</h2>
          <Button
            onClick={roll}
            disabled={rolling}
            loading={rolling}
            testID="random-roll-button"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            {meal ? 'Re-roll' : 'Random Meal'}
          </Button>
        </div>

        {!meal ? (
          <div className="text-center py-12 text-muted">
            <svg className="w-12 h-12 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
            </svg>
            <p>Click "Random Meal" to get a suggestion</p>
          </div>
        ) : (
          <div className="bg-surfaceAlt rounded-xl overflow-hidden border border-border">
            {meal.image_url && (
              <img src={meal.image_url} alt={meal.name} className="w-full h-48 object-cover" />
            )}
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 pr-4">
                  <h3 className="text-xl font-bold text-text">{meal.name}</h3>
                </div>
                <div className="bg-text text-white rounded-lg px-4 py-2 flex items-center gap-2">
                  <span className="text-lg font-bold">{Math.round(meal.calories)}</span>
                  <span className="text-sm opacity-80">kcal</span>
                </div>
              </div>
              {meal.description && <p className="text-textSoft">{meal.description}</p>}
              <div className="flex gap-4 text-sm">
                <div className="flex-1"><p className="text-xs font-bold text-muted uppercase tracking-wider">Fat</p><p className="font-semibold">{meal.fat_g}g</p></div>
                <div className="flex-1"><p className="text-xs font-bold text-muted uppercase tracking-wider">Protein</p><p className="font-semibold">{meal.protein_g}g</p></div>
                <div className="flex-1"><p className="text-xs font-bold text-muted uppercase tracking-wider">Carbs</p><p className="font-semibold">{meal.carbs_g}g</p></div>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  ...meal.keywords.countries,
                  ...meal.keywords.cooking_methods,
                  ...meal.keywords.carbs,
                  ...meal.keywords.protein,
                ].slice(0, 6).map((k) => (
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

      {/* Today's Meals */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="section-title">Today's Meals</h2>
          {today && today.entries.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearAll} className="text-danger">
              Clear all
            </Button>
          )}
        </div>
        {!today || today.entries.length === 0 ? (
          <div className="text-center py-8 text-muted">
            <p className="font-semibold">No meals added yet</p>
            <p className="text-sm mt-1">Add meals to track your daily intake</p>
          </div>
        ) : (
          <div className="space-y-3">
            {today.entries.map((e) => (
              <div key={e.entry_id} className="flex items-center gap-4 p-4 bg-surfaceAlt rounded-lg border border-border">
                {e.image_url ? (
                  <img src={e.image_url} alt={e.name} className="w-14 h-14 rounded-lg object-cover" />
                ) : (
                  <div className="w-14 h-14 rounded-lg bg-border flex items-center justify-center">
                    <svg className="w-6 h-6 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                )}
                <div className="flex-1">
                  <p className="font-semibold text-text">{e.name}</p>
                  <p className="text-sm text-muted">{Math.round(e.calories)} kcal</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => removeEntry(e.entry_id)} className="text-muted hover:text-danger">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatTile({ label, value, unit, bg, ink }: { label: string; value: string; unit: string; bg: string; ink: string }) {
  return (
    <div className={`stat-card rounded-xl p-5`}>
      <p className="text-sm font-semibold text-text">{label}</p>
      <p className="text-3xl font-bold mt-2" style={{ color: `var(--color-${ink})` }}>{value}</p>
      <p className="text-xs text-muted mt-1">{unit}</p>
    </div>
  );
}

function calcAge(birthday?: string | null): number | null {
  if (!birthday) return null;
  const b = new Date(birthday);
  if (isNaN(b.getTime())) return null;
  const t = new Date();
  let age = t.getFullYear() - b.getFullYear();
  const m = t.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && t.getDate() < b.getDate())) age--;
  return age;
}