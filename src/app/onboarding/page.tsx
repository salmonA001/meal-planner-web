'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { useToast } from '@/components/ui/Toast';
import { 
  SEX_OPTIONS, 
  PURPOSE_OPTIONS, 
  DIETARY_OPTIONS, 
  ALLERGEN_OPTIONS, 
  Profile 
} from '@/lib/types';
import { calcDailyCalories, getAdjustedCalories } from '@/lib/constants';

const STEPS = [
  { key: 'purpose', title: "What's your goal?", subtitle: 'Choose how you want to plan meals' },
  { key: 'body', title: 'Tell us about yourself', subtitle: 'We\'ll calculate your calorie needs' },
  { key: 'activity', title: 'Activity level', subtitle: 'How many days per week do you exercise?' },
  { key: 'diet', title: 'Dietary preferences', subtitle: 'Select all that apply' },
  { key: 'allergies', title: 'Allergies', subtitle: 'We\'ll avoid these ingredients' },
];

export default function OnboardingPage() {
  const { user, updateProfile } = useAuth();
  const { show } = useToast();
  const router = useRouter();
  const [step, setStep] = useState(0);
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
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (user && Object.keys(user.profile).length > 0 && user.profile.purpose) {
      router.push('/dashboard');
    }
  }, [user, router]);

  const validateStep = () => {
    const newErrors: Record<string, string> = {};
    
    switch (step) {
      case 0:
        if (!profile.purpose) newErrors.purpose = 'Please select a purpose';
        break;
      case 1:
        if (!profile.weight_kg) newErrors.weight_kg = 'Weight is required';
        if (!profile.height_cm) newErrors.height_cm = 'Height is required';
        if (!profile.birthday) newErrors.birthday = 'Birthday is required';
        if (!profile.sex) newErrors.sex = 'Sex is required';
        break;
      case 2:
        if (profile.exercise_per_week === null) newErrors.exercise_per_week = 'Please select activity level';
        break;
      // Dietary and allergies are optional
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = async () => {
    if (!validateStep()) return;
    
    if (step === STEPS.length - 1) {
      try {
        await updateProfile(profile);
        show('Welcome to MealRandom!', 'success');
        router.push('/dashboard');
      } catch (error: any) {
        show(error?.message || 'Failed to save profile', 'error');
      }
    } else {
      setStep(step + 1);
    }
  };

  const handleBack = () => {
    if (step > 0) setStep(step - 1);
  };

  const tdee = calcDailyCalories(profile);
  const adjusted = tdee ? getAdjustedCalories(tdee, profile.purpose) : null;

  const toggleArray = (arr: string[], value: string) => {
    return arr.includes(value) 
      ? arr.filter(v => v !== value) 
      : [...arr, value];
  };

  const progress = ((step + 1) / STEPS.length) * 100;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-surface z-40">
        <div 
          className="h-full bg-primary transition-all duration-300" 
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="flex-1 flex flex-col justify-center px-4 py-12 max-w-md mx-auto w-full">
        {/* Step Indicator */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {STEPS.map((_, i) => (
            <div key={i} className="flex items-center gap-1">
              <div 
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
                  i < step ? 'bg-primary text-white' : i === step ? 'bg-primary text-white' : 'bg-surfaceAlt text-muted'
                }`}
              >
                {i < step ? '✓' : i + 1}
              </div>
              {i < STEPS.length - 1 && (
                <div 
                  className={`w-12 h-1 rounded transition-all ${
                    i < step ? 'bg-primary' : 'bg-border'
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        {/* Step Content */}
        <div className="bg-surface rounded-2xl border border-border p-6 shadow-xl">
          <h2 className="text-xl font-bold text-text mb-1">{STEPS[step].title}</h2>
          <p className="text-muted mb-6">{STEPS[step].subtitle}</p>

          {step === 0 && (
            <div className="space-y-4">
              <p className="text-sm text-muted mb-4">
                <strong>Random Mode:</strong> Get surprise meal suggestions based on your cravings
              </p>
              <p className="text-sm text-muted mb-4">
                <strong>Diet Mode:</strong> Get low-fat, high-nutrition meals with 400 kcal daily deficit
              </p>
              <div className="grid grid-cols-2 gap-3">
                {PURPOSE_OPTIONS.map(p => (
                  <Button
                    key={p}
                    variant={profile.purpose === p ? 'primary' : 'secondary'}
                    fullWidth
                    className="h-24 flex-col gap-2 py-6"
                    onClick={() => setProfile({ ...profile, purpose: p })}
                  >
                    <span className="text-3xl">{p === 'random' ? '🎲' : '🥗'}</span>
                    <span className="capitalize font-medium">{p}</span>
                  </Button>
                ))}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Weight (kg)"
                  type="number"
                  step="0.1"
                  min="30"
                  max="300"
                  value={profile.weight_kg || ''}
                  onChange={e => setProfile({ ...profile, weight_kg: parseFloat(e.target.value) || null })}
                  error={errors.weight_kg}
                />
                <Input
                  label="Height (cm)"
                  type="number"
                  step="0.1"
                  min="100"
                  max="250"
                  value={profile.height_cm || ''}
                  onChange={e => setProfile({ ...profile, height_cm: parseFloat(e.target.value) || null })}
                  error={errors.height_cm}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Birthday"
                  type="date"
                  max={new Date().toISOString().split('T')[0]}
                  value={profile.birthday || ''}
                  onChange={e => setProfile({ ...profile, birthday: e.target.value || null })}
                  error={errors.birthday}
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

              {tdee && (
                <div className="p-4 bg-primary/10 rounded-xl border border-primary/20">
                  <p className="font-medium text-primary mb-2">Your Daily Energy Need</p>
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="p-3 bg-surface rounded-lg">
                      <div className="text-2xl font-bold text-text">{Math.round(tdee)}</div>
                      <div className="text-xs text-muted">Base Calories</div>
                    </div>
                    <div className="p-3 bg-surface rounded-lg">
                      <div className="text-2xl font-bold text-success">{Math.round(adjusted || 0)}</div>
                      <div className="text-xs text-muted">
                        {profile.purpose === 'diet' ? 'Diet Target (−400)' : 'Target'}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <p className="text-center text-muted mb-4">
                Select how many days per week you typically exercise
              </p>
              <div className="grid grid-cols-4 gap-2">
                {Array.from({ length: 8 }, (_, i) => i).map(d => (
                  <Button
                    key={d}
                    variant={profile.exercise_per_week === d ? 'primary' : 'secondary'}
                    fullWidth
                    className="py-3"
                    onClick={() => setProfile({ ...profile, exercise_per_week: profile.exercise_per_week === d ? null : d })}
                  >
                    <div className="text-lg">{d === 0 ? '🛋️' : '🏃'}</div>
                    <div className="font-medium">{d}</div>
                    <div className="text-xs opacity-70">
                      {d === 0 ? 'Sedentary' : d <= 2 ? 'Light' : d <= 4 ? 'Moderate' : d <= 6 ? 'Active' : 'Very Active'}
                    </div>
                  </Button>
                ))}
              </div>
              {errors.exercise_per_week && (
                <p className="text-danger text-sm text-center">{errors.exercise_per_week}</p>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <p className="text-center text-muted mb-4">
                Select all dietary preferences that apply. We'll filter meals accordingly.
              </p>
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
          )}

          {step === 4 && (
            <div className="space-y-4">
              <p className="text-center text-muted mb-4">
                Select any allergies. Meals containing these will be excluded from your suggestions.
              </p>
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
          )}

          {/* Navigation */}
          <div className="flex gap-3 mt-8 pt-6 border-t border-border">
            {step > 0 && (
              <Button variant="secondary" onClick={handleBack} className="flex-1">
                ← Back
              </Button>
            )}
            <Button 
              onClick={handleNext} 
              className="flex-1"
              size="lg"
            >
              {step === STEPS.length - 1 ? 'Complete Setup' : 'Continue →'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}