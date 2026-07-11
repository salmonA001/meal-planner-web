'use client';

import { Suspense } from 'react';
import { RandomMealPage } from '@/components/dashboard/RandomMealPage';

export default function RandomMealPageRoute() {
  return (
    <div className="max-w-md mx-auto px-4 py-8">
      <Suspense fallback={<div className="animate-pulse space-y-6">
        <div className="h-8 bg-surfaceAlt rounded w-1/3"></div>
        <div className="h-40 bg-surfaceAlt rounded-xl"></div>
      </div>}>
        <RandomMealPage />
      </Suspense>
    </div>
  );
}