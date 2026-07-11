'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { useToast } from '@/components/ui/Toast';
import { PURPOSE_OPTIONS, SEX_OPTIONS, DIETARY_OPTIONS, ALLERGEN_OPTIONS, Profile } from '@/lib/types';
import { calcDailyCalories, getAdjustedCalories } from '@/lib/constants';

const STEPS = [
  { key: 'purpose', title: 'What\'s your goal?', subtitle: 'Choose how you want to plan meals' },
  { key: 'body', title: 'Tell us about yourself', subtitle: 'We\'ll calculate your calorie needs' },
  { key: 'activity', title: 'Activity level', subtitle: 'How many days per week do you exercise?' },
  { key: 'diet', title: 'Dietary preferences', subtitle: 'Select all that apply' },
  { key: 'allergies', title: 'Allergies', subtitle: 'We\'ll avoid these ingredients' },
];

export default function OnboardingPage() {
  const { user, updateProfile, refresh } = useAuth();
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

  const handleNext = async () => {
    if (step === STEPS.length - 1) {
      try {
        await updateProfile(profile);
        show('Profile complete!', 'success');
        router.push('/dashboard');
      } catch (e: any) {
        show(e?.message || 'Failed to save', 'error');
      }
    } else {
      setStep(step + 1);
    }
  };

  const handleBack = () => {
    if (step > 0) setStep(step - 1);
  };

  const progress = ((step + 1) / STEPS.length) * 100;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-surface z-50">
        <div
          className="h-full bg-primary transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="flex-1 flex flex-col justify-center px-4 py-12 max-w-md mx-auto w-full">
        {/* Step Indicator */}
        <div className="flex justify-center gap-1 mb-8">
          {STEPS.map((_, i) => (
            <div
              key={i}
              className={`w-2 h-2 rounded-full transition-colors ${
                i <= step ? 'bg-primary' : 'bg-border'
              }`}
            />
          ))}
        </div>

        {/* Step Content */}
        <div className="w-full">
          <p className="text-xs font-bold text-muted uppercase tracking-wider text-center mb-2">
            Step {step + 1} of {STEPS.length}
          </p>
          <h1 className="text-2xl font-bold text-text text-center mb-1">{STEPS[step].title}</h1>
          <p className="text-muted text-center mb-8">{STEPS[step].subtitle}</p>

          {renderStep(step)}
        </div>

        {/* Navigation */}
        <div className="flex gap-3 mt-8 pt-4 border-t border-border">
          {step > 0 && (
            <Button variant="secondary" onClick={handleBack} className="flex-1">
              Back
            </Button>
          )}
          <Button onClick={handleNext} className="flex-1">
            {step === STEPS.length - 1 ? 'Complete' : 'Next'}
          </Button>
        </div>
      </div>
    </div>
  );
}

function renderStep(step: number) {
  // This will be implemented inline in the actual component
  return null;
}