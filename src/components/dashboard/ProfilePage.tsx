'use client';

import { useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Chip } from '@/components/ui/Chip';
import { useToast } from '@/components/ui/Toast';
import { SEX_OPTIONS, PURPOSE_OPTIONS, DIETARY_OPTIONS, ALLERGEN_OPTIONS, Profile } from '@/lib/types';
import { api } from '@/lib/api/client';

export function ProfilePage() {
  const { user, updateProfile, signOut } = useAuth();
  const { show } = useToast();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Partial<Profile>>({
    weight_kg: user?.profile.weight_kg,
    height_cm: user?.profile.height_cm,
    birthday: user?.profile.birthday,
    sex: user?.profile.sex,
    exercise_per_week: user?.profile.exercise_per_week,
    dietary_preferences: user?.profile.dietary_preferences || [],
    allergies: user?.profile.allergies || [],
    purpose: user?.profile.purpose || 'random',
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateProfile(form);
      show('Profile saved', 'success');
      setEditing(false);
    } catch (e: any) {
      show(e?.message || 'Failed to save', 'error');
    }
  };

  const toggleArray = (arr: string[], value: string) => {
    return arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value];
  };

  const tdee = user?.daily_calorie_target;
  const adjusted = user?.daily_calorie_adjusted;

  if (!user) return null;

  return (
    <div className="max-w-md mx-auto px-4 py-8 space-y-6 animate-in">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-text">Profile</h1>
        <Button variant="ghost" size="sm" onClick={() => setEditing(!editing)}>
          {editing ? 'Cancel' : 'Edit'}
        </Button>
      </div>

      <div className="card space-y-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary text-2xl font-bold">
            {user.email[0].toUpperCase()}
          </div>
          <div>
            <p className="font-semibold text-text">{user.email}</p>
            <p className="text-sm text-muted">{user.is_admin ? 'Administrator' : 'User'}</p>
          </div>
        </div>

        <div className="border-t border-border pt-4 space-y-3">
          <p className="text-sm font-bold text-muted uppercase tracking-wider">Calorie Budget</p>
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-surfaceAlt rounded-lg p-4 text-center">
              <p className="text-xs font-bold text-muted uppercase tracking-wider">Target</p>
              <p className="text-2xl font-bold text-text">{tdee ? Math.round(tdee) : '—'}</p>
              <p className="text-xs text-muted">kcal/day</p>
            </div>
            <div className="bg-surfaceAlt rounded-lg p-4 text-center">
              <p className="text-xs font-bold text-muted uppercase tracking-wider">Adjusted</p>
              <p className="text-2xl font-bold text-text">{adjusted ? Math.round(adjusted) : '—'}</p>
              <p className="text-xs text-muted">kcal/day</p>
            </div>
            <div className="bg-surfaceAlt rounded-lg p-4 text-center">
              <p className="text-xs font-bold text-muted uppercase tracking-wider">Mode</p>
              <p className="text-lg font-bold text-text capitalize">{user.profile.purpose}</p>
              {user.profile.purpose === 'diet' && (
                <p className="text-xs text-primary font-medium">−400 kcal</p>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className={`space-y-4 ${!editing ? 'pointer-events-none opacity-70' : ''}`}>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Weight (kg)"
              type="number"
              step="0.1"
              min="30"
              max="300"
              value={form.weight_kg || ''}
              onChange={(e) => setForm({ ...form, weight_kg: parseFloat(e.target.value) || null })}
              disabled={!editing}
            />
            <Input
              label="Height (cm)"
              type="number"
              step="0.1"
              min="100"
              max="250"
              value={form.height_cm || ''}
              onChange={(e) => setForm({ ...form, height_cm: parseFloat(e.target.value) || null })}
              disabled={!editing}
            />
          </div>

          <Input
            label="Birthday"
            type="date"
            max={new Date().toISOString().split('T')[0]}
            value={form.birthday || ''}
            onChange={(e) => setForm({ ...form, birthday: e.target.value || null })}
            disabled={!editing}
          />

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Sex</label>
              <div className="flex gap-2">
                {SEX_OPTIONS.map((s) => (
                  <Chip
                    key={s}
                    selected={form.sex === s}
                    onClick={() => setForm({ ...form, sex: form.sex === s ? null : s })}
                    disabled={!editing}
                    className="flex-1 capitalize justify-center"
                  >
                    {s}
                  </Chip>
                ))}
              </div>
            </div>
            <div>
              <label className="label">Exercise / week</label>
              <div className="flex gap-2">
                {Array.from({ length: 8 }, (_, i) => i).map((d) => (
                  <Chip
                    key={d}
                    selected={form.exercise_per_week === d}
                    onClick={() => setForm({ ...form, exercise_per_week: form.exercise_per_week === d ? null : d })}
                    disabled={!editing}
                    className="flex-1 justify-center"
                  >
                    {d}
                  </Chip>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <label className="label">Purpose</label>
            <div className="flex gap-2">
              {PURPOSE_OPTIONS.map((p) => (
                <Chip
                  key={p}
                  selected={form.purpose === p}
                  onClick={() => setForm({ ...form, purpose: p as 'random' | 'diet' })}
                  disabled={!editing}
                  className="flex-1 capitalize justify-center"
                >
                  {p}
                </Chip>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="label">Dietary Preferences</label>
            <div className="flex flex-wrap gap-2">
              {DIETARY_OPTIONS.map((d) => (
                <Chip
                  key={d}
                  selected={form.dietary_preferences?.includes(d)}
                  onClick={() => setForm({ ...form, dietary_preferences: toggleArray(form.dietary_preferences || [], d) })}
                  disabled={!editing}
                  className="capitalize"
                >
                  {d.replace('-', ' ')}
                </Chip>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="label">Allergies</label>
            <div className="flex flex-wrap gap-2">
              {ALLERGEN_OPTIONS.map((a) => (
                <Chip
                  key={a}
                  selected={form.allergies?.includes(a)}
                  onClick={() => setForm({ ...form, allergies: toggleArray(form.allergies || [], a) })}
                  disabled={!editing}
                  className="capitalize"
                >
                  {a}
                </Chip>
              ))}
            </div>
          </div>

          {editing && (
            <Button type="submit" fullWidth className="pt-4">
              Save Changes
            </Button>
          )}
        </form>
      </div>

      <Button variant="danger" fullWidth onClick={async () => { await signOut(); router.push('/auth/login'); }}>
        Sign Out
      </Button>
    </div>
  );
}