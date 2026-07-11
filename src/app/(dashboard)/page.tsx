'use client';

import { Suspense } from 'react';
import { HomeDashboard } from '@/components/dashboard/HomeDashboard';

export default function DashboardPage() {
  return (
    <div className="max-w-md mx-auto px-4 py-8">
      <Suspense fallback={<div className="animate-pulse space-y-6">
        <div className="h-8 bg-surfaceAlt rounded w-1/3"></div>
        <div className="grid grid-cols-3 gap-4">
          <div className="h-32 bg-surfaceAlt rounded-xl"></div>
          <div className="h-32 bg-surfaceAlt rounded-xl"></div>
          <div className="h-32 bg-surfaceAlt rounded-xl"></div>
        </div>
        <div className="h-40 bg-surfaceAlt rounded-xl"></div>
      </div>}>
        <HomeDashboard />
      </Suspense>
    </div>
  );
}