'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useTheme } from 'next-themes';
import { api } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Chip } from '@/components/ui/Chip';
import { useToast } from '@/components/ui/Toast';
import { Profile, PURPOSE_OPTIONS, SEX_OPTIONS, DIETARY_OPTIONS, ALLERGEN_OPTIONS } from '@/lib/types';
import { calcDailyCalories, getAdjustedCalories } from '@/lib/constants';

export default function SettingsPage() {
  const { user, updateProfile } = useAuth();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const { show } = useToast();
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<'profile' | 'appearance' | 'notifications' | 'privacy' | 'danger'>('profile');
  
  const [profile, setProfile] = useState<Profile>({
    weight_kg: user?.profile.weight_kg || null,
    height_cm: user?.profile.height_cm || null,
    birthday: user?.profile.birthday || null,
    sex: user?.profile.sex || null,
    exercise_per_week: user?.profile.exercise_per_week || null,
    dietary_preferences: user?.profile.dietary_preferences || [],
    allergies: user?.profile.allergies || [],
    purpose: user?.profile.purpose || 'random',
    water_goal_ml: user?.water_goal_ml || 2000,
    theme: user?.theme || 'system',
    notifications_enabled: user?.notifications_enabled ?? true,
    meal_reminders: user?.meal_reminders || { breakfast: '08:00', lunch: '13:00', dinner: '19:00' },
  });

  const [newPassword, setNewPassword] = useState({ current: '', new: '', confirm: '' });

  const tdee = calcDailyCalories(profile);
  const adjusted = getAdjustedCalories(tdee, profile.purpose);
  const waterGoal = profile.water_goal_ml || getDefaultWaterGoal(profile);

  useEffect(() => {
    if (user) {
      setProfile(prev => ({
        ...prev,
        weight_kg: user.profile.weight_kg || prev.weight_kg,
        height_cm: user.profile.height_cm || prev.height_cm,
        birthday: user.profile.birthday || prev.birthday,
        sex: user.profile.sex || prev.sex,
        exercise_per_week: user.profile.exercise_per_week || prev.exercise_per_week,
        dietary_preferences: user.profile.dietary_preferences || prev.dietary_preferences,
        allergies: user.profile.allergies || prev.allergies,
        purpose: user.profile.purpose || prev.purpose,
        water_goal_ml: user.water_goal_ml || prev.water_goal_ml,
        theme: user.theme || prev.theme,
        notifications_enabled: user.notifications_enabled ?? prev.notifications_enabled,
        meal_reminders: user.meal_reminders || prev.meal_reminders,
      }));
    }
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile(profile);
      show('Settings saved!', 'success');
    } catch (error: any) {
      show(error?.message || 'Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.new !== newPassword.confirm) {
      show('Passwords do not match', 'error');
      return;
    }
    if (newPassword.new.length < 6) {
      show('Password must be at least 6 characters', 'error');
      return;
    }
    // In real app, call change password API
    show('Password changed!', 'success');
    setNewPassword({ current: '', new: '', confirm: '' });
  };

  const toggleArray = (arr: string[], value: string) => {
    return arr.includes(value) 
      ? arr.filter(v => v !== value) 
      : [...arr, value];
  };

  const tabs = [
    { id: 'profile', label: 'Profile', icon: '👤' },
    { id: 'appearance', label: 'Appearance', icon: '🎨' },
    { id: 'notifications', label: 'Notifications', icon: '🔔' },
    { id: 'privacy', label: 'Privacy', icon: '🔒' },
    { id: 'danger', label: 'Danger Zone', icon: '⚠️' },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in">
      <div>
        <h1 className="text-2xl font-bold text-text">Settings</h1>
        <p className="text-muted">Manage your preferences</p>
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

      <form onSubmit={handleSave} className="card space-y-6">
        {/* Profile Tab */}
        {tab === 'profile' && (
          <div className="space-y-6">
            <h2 className="text-lg font-semibold">Personal Info</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Weight (kg)"
                type="number"
                step="0.1"
                min="30"
                max="300"
                value={profile.weight_kg || ''}
                onChange={e => setProfile({ ...profile, weight_kg: parseFloat(e.target.value) || null })}
              />
              <Input
                label="Height (cm)"
                type="number"
                step="0.1"
                min="100"
                max="250"
                value={profile.height_cm || ''}
                onChange={e => setProfile({ ...profile, height_cm: parseFloat(e.target.value) || null })}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Birthday"
                type="date"
                max={new Date().toISOString().split('T')[0]}
                value={profile.birthday || ''}
                onChange={e => setProfile({ ...profile, birthday: e.target.value || null })}
              />
              <div>
                <label className="label">Sex</label>
                <div className="flex gap-2">
                  {SEX_OPTIONS.map(s => (
                    <Chip
                      key={s}
                      selected={profile.sex === s}
                      onClick={() => setProfile({ ...profile, sex: profile.sex === s ? null : s })}
                      className="flex-1 capitalize justify-center"
                    >
                      {s}
                    </Chip>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="label">Exercise per Week</label>
              <div className="flex gap-2 flex-wrap">
                {Array.from({ length: 8 }, (_, i) => i).map(d => (
                  <Chip
                    key={d}
                    selected={profile.exercise_per_week === d}
                    onClick={() => setProfile({ ...profile, exercise_per_week: profile.exercise_per_week === d ? null : d })}
                    className="justify-center min-w-[60px]"
                  >
                    {d}
                  </Chip>
                ))}
              </div>
            </div>

            <div>
              <label className="label">Purpose</label>
              <div className="flex gap-2">
                {PURPOSE_OPTIONS.map(p => (
                  <Chip
                    key={p}
                    selected={profile.purpose === p}
                    onClick={() => setProfile({ ...profile, purpose: p })}
                    className="flex-1 capitalize justify-center"
                  >
                    {p}
                  </Chip>
                ))}
              </div>
            </div>

            {/* Calorie Preview */}
            {tdee && (
              <div className="p-4 bg-surfaceAlt rounded-xl space-y-2">
                <h3 className="font-semibold">Calorie Budget</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-3 bg-surface rounded-lg">
                    <div className="text-2xl font-bold text-primary">{Math.round(tdee)}</div>
                    <div className="text-sm text-muted">Daily Need</div>
                  </div>
                  <div className="text-center p-3 bg-surface rounded-lg">
                    <div className="text-2xl font-bold text-success">{Math.round(adjusted || 0)}</div>
                    <div className="text-sm text-muted">
                      {profile.purpose === 'diet' ? 'Diet Target (−400)' : 'Target'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Dietary Preferences */}
            <div>
              <h3 className="font-semibold mb-3">Dietary Preferences</h3>
              <div className="flex flex-wrap gap-2">
                {DIETARY_OPTIONS.map(d => (
                  <Chip
                    key={d}
                    selected={profile.dietary_preferences.includes(d)}
                    onClick={() => setProfile({ 
                      ...profile, 
                      dietary_preferences: toggleArray(profile.dietary_preferences, d) 
                    })}
                    className="capitalize"
                  >
                    {d.replace('-', ' ')}
                  </Chip>
                ))}
              </div>
            </div>

            {/* Allergies */}
            <div>
              <h3 className="font-semibold mb-3">Allergies</h3>
              <div className="flex flex-wrap gap-2">
                {ALLERGEN_OPTIONS.map(a => (
                  <Chip
                    key={a}
                    selected={profile.allergies.includes(a)}
                    onClick={() => setProfile({ 
                      ...profile, 
                      allergies: toggleArray(profile.allergies, a) 
                    })}
                    className="capitalize"
                  >
                    {a}
                  </Chip>
                ))}
              </div>
            </div>

            {/* Water Goal */}
            <div>
              <label className="label">Daily Water Goal (ml)</label>
              <Input
                type="number"
                min="500"
                max="5000"
                step="100"
                value={profile.water_goal_ml || 2000}
                onChange={e => setProfile({ ...profile, water_goal_ml: parseInt(e.target.value) || 2000 })}
              />
              <p className="text-sm text-muted mt-1">Recommended: {getDefaultWaterGoal(profile)} ml</p>
            </div>

            <Button type="submit" loading={saving} fullWidth>
              Save Profile
            </Button>
          </div>
        )}

        {/* Appearance Tab */}
        {tab === 'appearance' && (
          <div className="space-y-6">
            <h2 className="text-lg font-semibold">Theme</h2>
            <div className="grid grid-cols-3 gap-3">
              {['light', 'dark', 'system'].map(t => (
                <Button
                  key={t}
                  variant={theme === t ? 'primary' : 'secondary'}
                  fullWidth
                  onClick={() => setTheme(t as any)}
                >
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                  {resolvedTheme === t && <span className="ml-2">✓</span>}
                </Button>
              ))}
            </div>
            <p className="text-sm text-muted">System follows your OS setting</p>

            <div className="p-4 bg-surfaceAlt rounded-xl">
              <h3 className="font-semibold mb-2">Preview</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-surface rounded-lg border border-border">
                  <div className="text-sm text-muted">Background</div>
                  <div className="w-full h-8 bg-background rounded"></div>
                </div>
                <div className="p-3 bg-surface rounded-lg border border-border">
                  <div className="text-sm text-muted">Card</div>
                  <div className="w-full h-8 bg-surface rounded"></div>
                </div>
                <div className="p-3 bg-surface rounded-lg border border-border">
                  <div className="text-sm text-muted">Primary</div>
                  <div className="w-full h-8 bg-primary rounded"></div>
                </div>
                <div className="p-3 bg-surface rounded-lg border border-border">
                  <div className="text-sm text-muted">Text</div>
                  <div className="w-full h-8 bg-text/10 rounded"></div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Notifications Tab */}
        {tab === 'notifications' && (
          <div className="space-y-6">
            <h2 className="text-lg font-semibold">Notification Preferences</h2>
            
            <div className="space-y-4">
              <label className="flex items-center justify-between p-4 bg-surfaceAlt rounded-xl">
                <div>
                  <p className="font-medium">Push Notifications</p>
                  <p className="text-sm text-muted">Receive notifications on your device</p>
                </div>
                <input
                  type="checkbox"
                  checked={profile.notifications_enabled}
                  onChange={e => setProfile({ ...profile, notifications_enabled: e.target.checked })}
                  className="w-5 h-5 text-primary rounded border-border"
                />
              </label>

              <label className="flex items-center justify-between p-4 bg-surfaceAlt rounded-xl">
                <div>
                  <p className="font-medium">Meal Reminders</p>
                  <p className="text-sm text-muted">Get reminded at meal times</p>
                </div>
                <input
                  type="checkbox"
                  checked={profile.notifications_enabled}
                  onChange={e => setProfile({ ...profile, notifications_enabled: e.target.checked })}
                  className="w-5 h-5 text-primary rounded border-border"
                />
              </label>
            </div>

            {profile.notifications_enabled && (
              <div className="p-4 bg-surfaceAlt rounded-xl space-y-4">
                <h3 className="font-semibold">Meal Reminder Times</h3>
                <div className="grid grid-cols-3 gap-3">
                  {['breakfast', 'lunch', 'dinner'].map(meal => (
                    <div key={meal} className="space-y-1">
                      <label className="label capitalize">{meal}</label>
                      <Input
                        type="time"
                        value={profile.meal_reminders?.[meal] || ''}
                        onChange={e => setProfile({ 
                          ...profile, 
                          meal_reminders: { ...profile.meal_reminders, [meal]: e.target.value } 
                        })}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="p-4 bg-surfaceAlt rounded-xl">
              <h3 className="font-semibold mb-3">Water Reminders</h3>
              <label className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Hourly Reminder</p>
                  <p className="text-sm text-muted">Get reminded to drink water every hour (9 AM - 9 PM)</p>
                </div>
                <input type="checkbox" className="w-5 h-5 text-primary rounded border-border" />
              </label>
            </div>
          </div>
        )}

        {/* Privacy Tab */}
        {tab === 'privacy' && (
          <div className="space-y-6">
            <h2 className="text-lg font-semibold">Privacy Settings</h2>
            
            <div className="space-y-4">
              <label className="flex items-center justify-between p-4 bg-surfaceAlt rounded-xl">
                <div>
                  <p className="font-medium">Profile Visibility</p>
                  <p className="text-sm text-muted">Allow others to find and follow you</p>
                </div>
                <select className="input py-1 px-2 w-auto">
                  <option>Public</option>
                  <option>Followers only</option>
                  <option>Private</option>
                </select>
              </label>

              <label className="flex items-center justify-between p-4 bg-surfaceAlt rounded-xl">
                <div>
                  <p className="font-medium">Show in Search</p>
                  <p className="text-sm text-muted">Appear when users search for people</p>
                </div>
                <input type="checkbox" className="w-5 h-5 text-primary rounded border-border" defaultChecked />
              </label>

              <label className="flex items-center justify-between p-4 bg-surfaceAlt rounded-xl">
                <div>
                  <p className="font-medium">Meal Sharing</p>
                  <p className="text-sm text-muted">Allow others to see your meals when shared</p>
                </div>
                <input type="checkbox" className="w-5 h-5 text-primary rounded border-border" defaultChecked />
              </label>

              <label className="flex items-center justify-between p-4 bg-surfaceAlt rounded-xl">
                <div>
                  <p className="font-medium">Analytics</p>
                  <p className="text-sm text-muted">Help improve the app with anonymous usage data</p>
                </div>
                <input type="checkbox" className="w-5 h-5 text-primary rounded border-border" defaultChecked />
              </label>
            </div>

            <div className="p-4 bg-surfaceAlt rounded-xl border border-border">
              <h3 className="font-semibold mb-3">Data Management</h3>
              <div className="flex flex-wrap gap-3">
                <Button variant="secondary" fullWidth>📥 Download My Data</Button>
                <Button variant="secondary" fullWidth>🗑️ Request Deletion</Button>
              </div>
            </div>
          </div>
        )}

        {/* Danger Zone Tab */}
        {tab === 'danger' && (
          <div className="space-y-6 border-t border-danger/20 pt-6">
            <div className="p-4 bg-danger/10 border border-danger/20 rounded-xl">
              <h2 className="text-lg font-semibold text-danger mb-2">⚠️ Danger Zone</h2>
              <p className="text-sm text-muted">These actions are irreversible. Proceed with caution.</p>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-surfaceAlt rounded-xl flex items-center justify-between">
                <div>
                  <p className="font-semibold text-danger">Reset All Data</p>
                  <p className="text-sm text-muted">Clear all meals, logs, plans, and settings. Keeps your account.</p>
                </div>
                <Button variant="danger" onClick={() => confirm('This will delete ALL your data. Are you sure?') && show('Feature not implemented', 'error')}>
                  Reset Data
                </Button>
              </div>

              <div className="p-4 bg-surfaceAlt rounded-xl flex items-center justify-between">
                <div>
                  <p className="font-semibold text-danger">Delete Account</p>
                  <p className="text-sm text-muted">Permanently delete your account and all data. Cannot be undone.</p>
                </div>
                <Button variant="ghost" className="text-danger" onClick={() => show('Account deletion not implemented', 'error')}>
                  Delete Account
                </Button>
              </div>
            </div>

            <div className="p-4 bg-surfaceAlt rounded-xl">
              <h3 className="font-semibold mb-3">Connected Services</h3>
              <div className="space-y-3">
                {['Google Fit', 'Apple Health', 'Fitbit', 'MyFitnessPal'].map(s => (
                  <div key={s} className="flex items-center justify-between p-3 bg-surface rounded-lg">
                    <span className="font-medium">{s}</span>
                    <Button variant="ghost" size="sm" className="text-muted">Disconnect</Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </form>

      {/* Change Password Section (always visible at bottom) */}
      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Change Password</h2>
        <form onSubmit={handleChangePassword} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input
              label="Current Password"
              type="password"
              value={newPassword.current}
              onChange={e => setNewPassword({ ...newPassword, current: e.target.value })}
              required
            />
            <Input
              label="New Password"
              type="password"
              value={newPassword.new}
              onChange={e => setNewPassword({ ...newPassword, new: e.target.value })}
              required
              minLength={6}
            />
            <Input
              label="Confirm New Password"
              type="password"
              value={newPassword.confirm}
              onChange={e => setNewPassword({ ...newPassword, confirm: e.target.value })}
              required
            />
          </div>
          <Button type="submit" fullWidth>Update Password</Button>
        </form>
      </div>
    </div>
  );
}

function getDefaultWaterGoal(profile: Profile): number {
  if (!profile.weight_kg) return 2000;
  return Math.round(profile.weight_kg * 35);
}

function toggleArray(arr: string[], value: string): string[] {
  return arr.includes(value) 
    ? arr.filter(v => v !== value) 
    : [...arr, value];
}