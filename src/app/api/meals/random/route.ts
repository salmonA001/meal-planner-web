import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { RandomMealInput, Meal } from '@/lib/types';
import { mealMatchesUser, mealMatchesKeywords, Profile } from '@/lib/constants';

async function getCurrentUser(): Promise<{ id: string; profile: Profile } | null> {
  const token = await getTokenFromCookies();
  if (!token) return null;
  
  const payload = await verifyToken(token);
  if (!payload) return null;
  
  const users = await getCollection(COLLECTIONS.USERS);
  const user = await users.findOne({ id: payload.sub }, { projection: { profile: 1 } });
  if (!user) return null;
  
  return { id: user.id, profile: user.profile as Profile };
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body: RandomMealInput = await request.json();
    const { keywords, exclude_ids } = body;

    const profile = user.profile;
    const dietMode = profile.purpose === 'diet';

    const meals = await getCollection(COLLECTIONS.MEALS);
    const docs = await meals.find(
      { id: { $nin: exclude_ids || [] } },
      { projection: { _id: 0 } }
    ).limit(2000).toArray();

    let pool = docs.filter((d: Meal) => 
      mealMatchesUser(d, profile, dietMode) && mealMatchesKeywords(d, keywords)
    );

    if (!pool.length && dietMode) {
      pool = docs.filter((d: Meal) => 
        mealMatchesUser(d, profile, false) && mealMatchesKeywords(d, keywords)
      );
    }

    if (!pool.length) {
      return NextResponse.json(
        { detail: 'No meal matches those filters. Try removing some keywords.' },
        { status: 404 }
      );
    }

    const randomMeal = pool[Math.floor(Math.random() * pool.length)];
    return NextResponse.json(randomMeal);
  } catch (error) {
    console.error('Random meal error:', error);
    return NextResponse.json({ detail: 'Failed to get random meal' }, { status: 500 });
  }
}