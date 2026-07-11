import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import Link from 'next/link';
import { HomeDashboard } from '@/components/dashboard/HomeDashboard';
import { RandomMealPage } from '@/components/dashboard/RandomMealPage';
import { ProfilePage } from '@/components/dashboard/ProfilePage';
import { AdminPage } from '@/components/dashboard/AdminPage';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      <nav className="fixed bottom-0 left-0 right-0 bg-surface/80 backdrop-blur-xl border-t border-border z-50 md:hidden">
        <div className="flex justify-around py-2">
          <Link href="/dashboard" className="flex flex-col items-center gap-1 text-muted">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            <span className="text-xs">Home</span>
          </Link>
          <Link href="/dashboard/random" className="flex flex-col items-center gap-1 text-muted">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span className="text-xs">Random</span>
          </Link>
          <Link href="/dashboard/profile" className="flex flex-col items-center gap-1 text-muted">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <span className="text-xs">Profile</span>
          </Link>
        </div>
      </nav>

      <div className="md:hidden pb-20">
        {children}
      </div>
      <div className="hidden md:block">
        {children}
      </div>
    </div>
  );
}

export async function defaultLayout() {
  return (
    <div className="min-h-screen bg-background flex">
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:w-64 bg-surface border-r border-border z-40 flex flex-col">
        <div className="p-6 border-b border-border">
          <h1 className="text-xl font-bold text-text flex items-center gap-2">
            <svg className="w-7 h-7 text-primary" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2C13.1 2 14 2.9 14 4C14 5.1 13.1 6 12 6C10.9 6 10 5.1 10 4C10 2.9 10.9 2 12 2ZM21 16V7C21 5.9 20.1 5 19 5H12.39C11.64 5 11.05 5.64 11 6.39V17.61C11.05 18.36 11.64 19 12.39 19H19C20.1 19 21 18.1 21 17V16ZM3 12V17C3 18.1 3.9 19 5 19H11.61C12.36 19 12.95 18.36 13 17.61V6.39C12.95 5.64 12.36 5 11.61 5H5C3.9 5 3 5.9 3 7V12C3 13.1 3.9 14 5 14H8V16H5C3.9 16 3 16.9 3 18V12Z" />
            </svg>
            MealRandom
          </h1>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          <Link 
            href="/dashboard" 
            className="flex items-center gap-3 px-4 py-3 rounded-xl text-text hover:bg-surfaceAlt transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            <span className="font-medium">Dashboard</span>
          </Link>
          <Link 
            href="/dashboard/random" 
            className="flex items-center gap-3 px-4 py-3 rounded-xl text-text hover:bg-surfaceAlt transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span className="font-medium">Random Meal</span>
          </Link>
          <Link 
            href="/dashboard/profile" 
            className="flex items-center gap-3 px-4 py-3 rounded-xl text-text hover:bg-surfaceAlt transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <span className="font-medium">Profile</span>
          </Link>
        </nav>

        <div className="p-4 border-t border-border">
          <Link 
            href="/auth/logout"
            className="flex items-center gap-3 px-4 py-3 rounded-xl text-text hover:bg-surfaceAlt transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span className="font-medium">Sign Out</span>
          </Link>
        </div>
      </aside>

      <main className="flex-1 md:ml-64 min-h-screen">
        <div className="max-w-4xl mx-auto px-4 md:px-8 py-8">
          <Suspense fallback={<DashboardSkeleton />}>
            {children}
          </Suspense>
        </div>
      </main>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 bg-surfaceAlt rounded-lg w-1/3"></div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-32 bg-surfaceAlt rounded-xl"></div>
        ))}
      </div>
      <div className="h-40 bg-surfaceAlt rounded-xl"></div>
      <div className="h-64 bg-surfaceAlt rounded-xl"></div>
    </div>
  );
}