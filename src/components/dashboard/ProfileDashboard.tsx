'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { api } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { Profile } from '@/lib/types';
import { SEX_OPTIONS, PURPOSE_OPTIONS, ACTIVITY_FACTORS, DIETARY_OPTIONS, ALLERGEN_OPTIONS } from '@/lib/constants';
import { Chip } from '@/components/ui/Chip';

export function ProfileDashboard() {
  const { user, updateProfile, refresh } = useAuth();
  const { show } = useToast();
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<Profile>({
    weight_kg: null,
    height_cm: null,
    birthday: null,
    sex: null,
    exercise_per_week: null,
    dietary_preferences: [],
    allergies: [],
    purpose: 'random',
  });

  useEffect(() => {
    if (user?.profile) {
      setProfile(user.profile);
    }
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile(profile);
      show('Profile saved', 'success');
    } catch (e: any) {
      show(e?.message || 'Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleArray = (arr: string[], value: string) => {
    if (arr.includes(value)) {
      return arr.filter((v) => v !== value);
    }
    return [...arr, value];
  };

  const tdee = user ? calcDailyCalories(user.profile) : null;
  const adjusted = user ? getAdjustedCalories(tdee, user.profile.purpose) : null;

  return (
    <div className="max-w-md mx-auto px-4 py-8 space-y-8 animate-in">
      {/* Calorie Summary */}
      {(tdee || adjusted) && (
        <div className="card">
          <h2 className="text-lg font-bold text-text mb-4">Calorie Budget</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-primary/10 p-4 rounded-xl text-center">
              <p className="text-xs font-bold text-primary uppercase tracking-wider">Daily Need</p>
              <p className="text-2xl font-bold text-text mt-1">{tdee ? Math.round(tdee) : '—'}</p>
              <p className="text-xs text-muted">kcal/day</p>
            </div>
            <div className={`bg-${user?.profile.purpose === 'diet' ? 'success' : 'primary'}/10 p-4 rounded-xl text-center`}>
              <p className="text-xs font-bold text-{user?.profile.purpose === 'diet' ? 'success' : 'primary'} uppercase tracking-wider">
                {user?.profile.purpose === 'diet' ? 'Diet Target (−400)' : 'Target'}
              </p>
              <p className="text-2xl font-bold text-text mt-1">{adjusted ?? '—'}</p>
              <p className="text-xs text-muted">kcal/day</p>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Purpose */}
        <div className="card">
          <h3 className="text-lg font-bold text-text mb-4">Mode</h3>
          <div className="flex gap-3">
            {PURPOSE_OPTIONS.map((p) => (
              <Chip
                key={p}
                selected={profile.purpose === p}
                onClick={() => setProfile({ ...profile, purpose: p as 'random' | 'diet' })}
                className="flex-1 justify-center capitalize"
              >
                {p}
              </Chip>
            ))}
          </div>
        </div>

        {/* Body Stats */}
        <div className="card">
          <h3 className="text-lg font-bold text-text mb-4">Body Stats</h3>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Weight (kg)"
              type="number"
              step="0.1"
              min="30"
              max="200"
              value={profile.weight_kg ?? ''}
              onChange={(e) => setProfile({ ...profile, weight_kg: parseFloat(e.target.value) || null })}
            />
            <Input
              label="Height (cm)"
              type="number"
              step="0.1"
              min="100"
              max="250"
              value={profile.height_cm ?? ''}
              onChange={(e) => setProfile({ ...profile, height_cm: parseFloat(e.target.value) || null })}
            />
            <Input
              label="Birthday"
              type="date"
              max={new Date().toISOString().split('T')[0]}
              value={profile.birthday ?? ''}
              onChange={(e) => setProfile({ ...profile, birthday: e.target.value || null })}
            />
            <Input
              label="Sex"
              value={profile.sex ?? ''}
              readOnly
              onClick={() => {
                const next = profile.sex === 'male' ? 'female' : 'male';
                setProfile({ ...profile, sex: next });
              }}
            />
          </div>
          <Input
            label="Exercise per week"
            type="number"
            min="0"
            max="7"
            value={profile.exercise_per_week ?? ''}
            onChange={(e) => setProfile({ ...profile, exercise_per_week: parseInt(e.target.value) || null })}
            className="mt-4"
          />
        </div>

        {/* Dietary Preferences */}
        <div className="card">
          <h3 className="text-lg font-bold text-text mb-4">Dietary Preferences</h3>
          <div className="flex flex-wrap gap-2">
            {DIETARY_OPTIONS.map((d) => (
              <Chip
                key={d}
                selected={profile.dietary_preferences.includes(d)}
                onClick={() => setProfile({ ...profile, dietary_preferences: toggleArray(profile.dietary_preferences, d) })}
                className="capitalize"
              >
                {d.replace('-', ' ')}
              </Chip>
            ))}
          </div>
        </div>

        {/* Allergies */}
        <div className="card">
          <h3 className="text-lg font-bold text-text mb-4">Allergies</h3>
          <div className="flex flex-wrap gap-2">
            {ALLERGEN_OPTIONS.map((a) => (
              <Chip
                key={a}
                selected={profile.allergies.includes(a)}
                onClick={() => setProfile({ ...profile, allergies: toggleArray(profile.allergies, a) })}
                className="capitalize"
              >
                {a}
              </Chip>
            ))}
          </div>
        </div>

        <Button type="submit" loading={saving} fullWidth>
          Save Profile
        </Button>
      </form>
    </div>
  );
}

// Helper functions (copied from constants to avoid circular imports)
function calcDailyCalories(profile: Profile): number | null {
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

function calcAge(birthday?: string | null): number | null {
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

function getAdjustedCalories(tdee: number | null, purpose: 'random' | 'diet'): number | null {
  if (!tdee) return null;
  return purpose === 'diet' ? tdee - 400 : tdee;
}