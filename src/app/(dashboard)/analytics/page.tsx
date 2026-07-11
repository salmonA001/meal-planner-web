'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { api } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { formatDate, getDefaultWaterGoal, calcDailyCalories, calcAge, getAdjustedCalories } from '@/lib/constants';

interface NutritionDay {
  date: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

interface WeightEntry {
  id: string;
  date: string;
  weight_kg: number;
  body_fat_pct?: number;
  muscle_mass_kg?: number;
  notes?: string;
}

interface WaterEntry {
  date: string;
  amount_ml: number;
}

export function NutritionPage() {
  const { user, refresh } = useAuth();
  const { show } = useToast();
  const [tab, setTab] = useState<'nutrition' | 'weight' | 'water'>('nutrition');
  const [loading, setLoading] = useState(true);
  
  // Nutrition
  const [nutritionData, setNutritionData] = useState<NutritionDay[]>([]);
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [weeklyAvg, setWeeklyAvg] = useState<NutritionDay | null>(null);
  
  // Weight
  const [weightEntries, setWeightEntries] = useState<WeightEntry[]>([]);
  const [weightStats, setWeightStats] = useState({
    current: 0,
    start: 0,
    total_change: 0,
    trend: 0,
    weekly_change: 0,
    monthly_change: 0,
  });
  const [newWeight, setNewWeight] = useState({ date: '', weight_kg: '', body_fat_pct: '', notes: '' });
  
  // Water
  const [waterData, setWaterData] = useState<Record<string, number>>({});
  const [waterGoal, setWaterGoal] = useState(2000);
  const [newWater, setNewWater] = useState({ amount_ml: '', date: '' });

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    setDateRange({ start: weekAgo.toISOString().split('T')[0], end: today });
    setNewWeight({ date: today, weight_kg: '', body_fat_pct: '', notes: '' });
    setNewWater({ amount_ml: '', date: today });
  }, []);

  useEffect(() => {
    loadData();
  }, [tab, dateRange]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (tab === 'nutrition') {
        const data = await api<NutritionDay[]>(`/api/nutrition?start=${dateRange.start}&end=${dateRange.end}`);
        setNutritionData(data);
        // Calculate weekly average
        if (data.length > 0) {
          const avg = data.reduce((acc, day) => ({
            date: 'Average',
            calories: acc.calories + day.calories,
            protein_g: acc.protein_g + day.protein_g,
            carbs_g: acc.carbs_g + day.carbs_g,
            fat_g: acc.fat_g + day.fat_g,
          }), { date: '', calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 });
          setWeeklyAvg({
            date: 'Weekly Avg',
            calories: Math.round(avg.calories / data.length),
            protein_g: Math.round(avg.protein_g / data.length * 10) / 10,
            carbs_g: Math.round(avg.carbs_g / data.length * 10) / 10,
            fat_g: Math.round(avg.fat_g / data.length * 10) / 10,
          });
        }
      } else if (tab === 'weight') {
        const entries = await api<WeightEntry[]>(`/api/weight?range=all`);
        setWeightEntries(entries);
        if (entries.length > 0) {
          const latest = entries[entries.length - 1];
          const earliest = entries[0];
          const now = new Date();
          const weekAgo = new Date(now);
          weekAgo.setDate(weekAgo.getDate() - 7);
          const monthAgo = new Date(now);
          monthAgo.setMonth(monthAgo.getMonth() - 1);
          
          const weekEntry = entries.find(e => new Date(e.date) >= weekAgo);
          const monthEntry = entries.find(e => new Date(e.date) >= monthAgo);
          
          setWeightStats({
            current: latest.weight_kg,
            start: earliest.weight_kg,
            total_change: Math.round((latest.weight_kg - earliest.weight_kg) * 100) / 100,
            trend: entries.length >= 2 ? Math.round((latest.weight_kg - entries[entries.length - 2].weight_kg) * 100) / 100 : 0,
            weekly_change: weekEntry ? Math.round((latest.weight_kg - weekEntry.weight_kg) * 100) / 100 : 0,
            monthly_change: monthEntry ? Math.round((latest.weight_kg - monthEntry.weight_kg) * 100) / 100 : 0,
          });
        }
      } else if (tab === 'water') {
        const data = await api<{ daily_totals: Record<string, number>; goal_ml: number }>(`/api/water?start=${dateRange.start}&end=${dateRange.end}`);
        setWaterData(data.daily_totals || {});
        setWaterGoal(data.goal_ml || 2000);
      }
    } catch (error) {
      console.error('Load data error:', error);
    } finally {
      setLoading(false);
    }
  };

  // Weight handlers
  const handleAddWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWeight.date || !newWeight.weight_kg) return;
    
    try {
      await api('/api/weight', {
        method: 'POST',
        body: JSON.stringify({
          date: newWeight.date,
          weight_kg: parseFloat(newWeight.weight_kg),
          body_fat_pct: newWeight.body_fat_pct ? parseFloat(newWeight.body_fat_pct) : undefined,
          notes: newWeight.notes,
        }),
      });
      show('Weight logged!', 'success');
      setNewWeight(prev => ({ ...prev, weight_kg: '', body_fat_pct: '', notes: '' }));
      loadData();
    } catch (error: any) {
      show(error?.message || 'Failed to log weight', 'error');
    }
  };

  const handleDeleteWeight = async (id: string) => {
    try {
      await api(`/api/weight?entry_id=${id}`, { method: 'DELETE' });
      show('Entry deleted', 'success');
      loadData();
    } catch (error: any) {
      show(error?.message || 'Failed to delete', 'error');
    }
  };

  // Water handlers
  const handleAddWater = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWater.amount_ml || !newWater.date) return;
    
    try {
      await api('/api/water', {
        method: 'POST',
        body: JSON.stringify({
          amount_ml: parseInt(newWater.amount_ml),
          date: newWater.date,
        }),
      });
      show('Water logged!', 'success');
      setNewWater(prev => ({ ...prev, amount_ml: '' }));
      loadData();
    } catch (error: any) {
      show(error?.message || 'Failed to log water', 'error');
    }
  };

  const getWaterPercent = (date: string) => {
    const amount = waterData[date] || 0;
    return Math.min(100, Math.round((amount / waterGoal) * 100));
  };

  const getMacroPercentages = (day: NutritionDay) => {
    const proteinCals = day.protein_g * 4;
    const carbCals = day.carbs_g * 4;
    const fatCals = day.fat_g * 9;
    const total = proteinCals + carbCals + fatCals;
    if (total === 0) return { protein: 0, carbs: 0, fat: 0 };
    return {
      protein: Math.round((proteinCals / total) * 100),
      carbs: Math.round((carbCals / total) * 100),
      fat: Math.round((fatCals / total) * 100),
    };
  };

  // Tab Navigation
  const tabs = [
    { id: 'nutrition', label: 'Nutrition', icon: '📊' },
    { id: 'weight', label: 'Weight', icon: '⚖️' },
    { id: 'water', label: 'Water', icon: '💧' },
  ];

  return (
    <div className="space-y-6 animate-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text">Analytics</h1>
          <p className="text-muted">Track your progress</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-surfaceAlt p-1 rounded-xl">
        {tabs.map(t => (
          <Button
            key={t.id}
            variant={tab === t.id ? 'primary' : 'ghost'}
            size="sm"
            className="flex-1 gap-2"
            onClick={() => setTab(t.id as any)}
          >
            <span>{t.icon}</span>
            <span>{t.label}</span>
          </Button>
        ))}
      </div>

      {/* Nutrition Tab */}
      {tab === 'nutrition' && (
        <div className="space-y-6">
          {/* Date Range */}
          <div className="card flex flex-wrap gap-4 items-end">
            <div className="flex-1">
              <label className="label">Start Date</label>
              <input
                type="date"
                value={dateRange.start}
                onChange={e => setDateRange({ ...dateRange, start: e.target.value })}
                className="input"
              />
            </div>
            <div className="flex-1">
              <label className="label">End Date</label>
              <input
                type="date"
                value={dateRange.end}
                onChange={e => setDateRange({ ...dateRange, end: e.target.value })}
                className="input"
              />
            </div>
            <Button onClick={loadData} loading={loading}>Apply</Button>
          </div>

          {/* Targets */}
          {user && (
            <div className="card">
              <h3 className="text-lg font-semibold mb-3">Daily Targets</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 bg-surfaceAlt rounded-lg">
                  <div className="text-2xl font-bold text-primary">
                    {user.daily_calorie_adjusted || user.daily_calorie_target || '—'}
                  </div>
                  <div className="text-sm text-muted">Calorie Target</div>
                  {user.profile.purpose === 'diet' && (
                    <div className="text-xs text-primary mt-1">Diet mode: −400 kcal</div>
                  )}
                </div>
                <div className="p-4 bg-surfaceAlt rounded-lg">
                  <div className="text-2xl font-bold text-success">
                    {(user.daily_calorie_adjusted || user.daily_calorie_target || 2000) * 0.3 / 4}g
                  </div>
                  <div className="text-sm text-muted">Protein (30%)</div>
                </div>
                <div className="p-4 bg-surfaceAlt rounded-lg">
                  <div className="text-2xl font-bold text-warning">
                    {(user.daily_calorie_adjusted || user.daily_calorie_target || 2000) * 0.4 / 4}g
                  </div>
                  <div className="text-sm text-muted">Carbs (40%)</div>
                </div>
                <div className="p-4 bg-surfaceAlt rounded-lg">
                  <div className="text-2xl font-bold text-danger">
                    {(user.daily_calorie_adjusted || user.daily_calorie_target || 2000) * 0.3 / 9}g
                  </div>
                  <div className="text-sm text-muted">Fat (30%)</div>
                </div>
              </div>
            </div>
          )}

          {/* Weekly Average */}
          {weeklyAvg && (
            <div className="card">
              <h3 className="text-lg font-semibold mb-3">Weekly Average</h3>
              <div className="grid grid-cols-4 gap-4">
                <div className="p-4 bg-surfaceAlt rounded-lg text-center">
                  <div className="text-2xl font-bold text-primary">{weeklyAvg.calories}</div>
                  <div className="text-sm text-muted">Calories</div>
                </div>
                <div className="p-4 bg-surfaceAlt rounded-lg text-center">
                  <div className="text-2xl font-bold text-success">{weeklyAvg.protein_g}g</div>
                  <div className="text-sm text-muted">Protein</div>
                </div>
                <div className="p-4 bg-surfaceAlt rounded-lg text-center">
                  <div className="text-2xl font-bold text-warning">{weeklyAvg.carbs_g}g</div>
                  <div className="text-sm text-muted">Carbs</div>
                </div>
                <div className="p-4 bg-surfaceAlt rounded-lg text-center">
                  <div className="text-2xl font-bold text-danger">{weeklyAvg.fat_g}g</div>
                  <div className="text-sm text-muted">Fat</div>
                </div>
              </div>
            </div>
          )}

          {/* Daily Data */}
          <div className="card">
            <h3 className="text-lg font-semibold mb-3">Daily Breakdown</h3>
            {loading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="animate-pulse h-16 bg-surfaceAlt rounded-lg"></div>
                ))}
              </div>
            ) : nutritionData.length === 0 ? (
              <p className="text-center text-muted py-8">No data for selected range</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-muted border-b border-border">
                      <th className="pb-2">Date</th>
                      <th className="pb-2">Calories</th>
                      <th className="pb-2">Protein</th>
                      <th className="pb-2">Carbs</th>
                      <th className="pb-2">Fat</th>
                      <th className="pb-2">Macro Split</th>
                    </tr>
                  </thead>
                  <tbody>
                    {nutritionData.slice().reverse().map(day => {
                      const macros = getMacroPercentages(day);
                      return (
                        <tr key={day.date} className="border-b border-border/50">
                          <td className="py-3 font-medium">{formatDate(day.date)}</td>
                          <td className="py-3">{day.calories}</td>
                          <td className="py-3 text-success">{day.protein_g}g</td>
                          <td className="py-3 text-warning">{day.carbs_g}g</td>
                          <td className="py-3 text-danger">{day.fat_g}g</td>
                          <td className="py-3">
                            <div className="flex gap-1 h-4">
                              <div className="bg-success" style={{ width: `${macros.protein}%` }} title={`Protein ${macros.protein}%`}></div>
                              <div className="bg-warning" style={{ width: `${macros.carbs}%` }} title={`Carbs ${macros.carbs}%`}></div>
                              <div className="bg-danger" style={{ width: `${macros.fat}%` }} title={`Fat ${macros.fat}%`}></div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Weight Tab */}
      {tab === 'weight' && (
        <div className="space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="card p-4 text-center">
              <div className="text-3xl font-bold text-primary">{weightStats.current || '—'} kg</div>
              <div className="text-sm text-muted">Current</div>
            </div>
            <div className="card p-4 text-center">
              <div className="text-3xl font-bold text-success">{weightStats.total_change >= 0 ? '+' : ''}{weightStats.total_change} kg</div>
              <div className="text-sm text-muted">Total Change</div>
            </div>
            <div className="card p-4 text-center">
              <div className="text-3xl font-bold text-warning">{weightStats.weekly_change >= 0 ? '+' : ''}{weightStats.weekly_change} kg</div>
              <div className="text-sm text-muted">7 Days</div>
            </div>
            <div className="card p-4 text-center">
              <div className="text-3xl font-bold text-info">{weightStats.monthly_change >= 0 ? '+' : ''}{weightStats.monthly_change} kg</div>
              <div className="text-sm text-muted">30 Days</div>
            </div>
          </div>

          {/* Add Weight Form */}
          <div className="card">
            <h3 className="text-lg font-semibold mb-4">Log Weight</h3>
            <form onSubmit={handleAddWeight} className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <Input
                label="Date"
                type="date"
                value={newWeight.date}
                onChange={e => setNewWeight({ ...newWeight, date: e.target.value })}
                required
              />
              <Input
                label="Weight (kg)"
                type="number"
                step="0.1"
                value={newWeight.weight_kg}
                onChange={e => setNewWeight({ ...newWeight, weight_kg: e.target.value })}
                placeholder="70.5"
                required
              />
              <Input
                label="Body Fat %"
                type="number"
                step="0.1"
                value={newWeight.body_fat_pct}
                onChange={e => setNewWeight({ ...newWeight, body_fat_pct: e.target.value })}
                placeholder="20"
              />
              <div className="flex items-end">
                <Button type="submit" className="w-full">Log Weight</Button>
              </div>
            </form>
          </div>

          {/* Weight History */}
          <div className="card">
            <h3 className="text-lg font-semibold mb-3">Weight History</h3>
            {loading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="animate-pulse h-12 bg-surfaceAlt rounded-lg"></div>
                ))}
              </div>
            ) : weightEntries.length === 0 ? (
              <p className="text-center text-muted py-8">No weight entries yet</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-muted border-b border-border">
                      <th className="pb-2">Date</th>
                      <th className="pb-2">Weight</th>
                      <th className="pb-2">Body Fat</th>
                      <th className="pb-2">Change</th>
                      <th className="pb-2">Notes</th>
                      <th className="pb-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {weightEntries.slice().reverse().map((entry, index) => {
                      const prev = weightEntries[weightEntries.length - 1 - index - 1];
                      const change = prev ? Math.round((entry.weight_kg - prev.weight_kg) * 100) / 100 : 0;
                      return (
                        <tr key={entry.id} className="border-b border-border/50">
                          <td className="py-3 font-medium">{formatDate(entry.date)}</td>
                          <td className="py-3">{entry.weight_kg} kg</td>
                          <td className="py-3">{entry.body_fat_pct ? `${entry.body_fat_pct}%` : '—'}</td>
                          <td className="py-3">
                            {change > 0 ? (
                              <span className="text-danger">+{change} kg</span>
                            ) : change < 0 ? (
                              <span className="text-success">{change} kg</span>
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </td>
                          <td className="py-3 text-muted truncate max-w-xs">{entry.notes || '—'}</td>
                          <td className="py-3">
                            <Button variant="ghost" size="sm" onClick={() => handleDeleteWeight(entry.id)} className="text-danger">
                              🗑️
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Water Tab */}
      {tab === 'water' && (
        <div className="space-y-6">
          {/* Today's Progress */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold">Today's Hydration</h3>
                <p className="text-sm text-muted">{formatDate(new Date().toISOString().split('T')[0])}</p>
              </div>
              <div className="text-right">
                <div className="text-3xl font-bold text-primary">{waterData[new Date().toISOString().split('T')[0]] || 0} ml</div>
                <div className="text-sm text-muted">of {waterGoal} ml goal</div>
              </div>
            </div>
            <div className="h-4 bg-surfaceAlt rounded-full overflow-hidden">
              <div 
                className="h-full bg-primary rounded-full transition-all duration-300"
                style={{ width: `${getWaterPercent(new Date().toISOString().split('T')[0])}%` }}
              />
            </div>
            <div className="flex justify-between text-sm text-muted mt-1">
              <span>0 ml</span>
              <span>{waterGoal} ml</span>
            </div>
          </div>

          {/* Add Water */}
          <div className="card">
            <h3 className="text-lg font-semibold mb-3">Log Water</h3>
            <form onSubmit={handleAddWater} className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <Input
                label="Amount (ml)"
                type="number"
                value={newWater.amount_ml}
                onChange={e => setNewWater({ ...newWater, amount_ml: e.target.value })}
                placeholder="250"
                required
              />
              <Input
                label="Date"
                type="date"
                value={newWater.date}
                onChange={e => setNewWater({ ...newWater, date: e.target.value })}
                required
              />
              <div className="md:col-span-2 flex items-end">
                <Button type="submit" className="w-full gap-2">+ Add Water</Button>
              </div>
            </form>
            
            {/* Quick Add Buttons */}
            <div className="flex gap-2 mt-3 flex-wrap">
              {[250, 500, 750, 1000].map(ml => (
                <Button
                  key={ml}
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    try {
                      await api('/api/water', {
                        method: 'POST',
                        body: JSON.stringify({ amount_ml: ml, date: new Date().toISOString().split('T')[0] }),
                      });
                      show(`${ml} ml added`, 'success');
                      loadData();
                    } catch (e) {
                      show('Failed to add', 'error');
                    }
                  }}
                >
                  +{ml} ml
                </Button>
              ))}
            </div>
          </div>

          {/* Weekly Water */}
          <div className="card">
            <h3 className="text-lg font-semibold mb-3">This Week</h3>
            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: 7 }).map((_, i) => {
                const date = new Date();
                date.setDate(date.getDate() - (6 - i));
                const iso = date.toISOString().split('T')[0];
                const amount = waterData[iso] || 0;
                const percent = getWaterPercent(iso);
                return (
                  <div key={iso} className="p-3 bg-surfaceAlt rounded-lg text-center">
                    <div className="text-xs text-muted capitalize">{date.toLocaleDateString('en-US', { weekday: 'short' })}</div>
                    <div className="text-2xl font-bold text-primary mt-1">{amount} ml</div>
                    <div className="h-2 bg-surface rounded-full mt-2 overflow-hidden">
                      <div 
                        className="h-full bg-primary rounded-full transition-all"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <div className="text-xs text-muted mt-1">{percent}%</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}