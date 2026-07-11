import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { calcDailyCalories, Profile } from '@/lib/constants';

async function getCurrentUser(): Promise<{ id: string; email: string; is_admin: boolean; profile: Profile } | null> {
  const token = await getTokenFromCookies();
  if (!token) return null;
  
  const payload = await verifyToken(token);
  if (!payload) return null;
  
  const users = await getCollection(COLLECTIONS.USERS);
  const user = await users.findOne({ id: payload.sub }, { projection: { _id: 0 } });
  if (!user) return null;
  
  return {
    id: user.id,
    email: user.email,
    is_admin: user.is_admin || false,
    profile: user.profile as Profile,
  };
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const tdee = calcDailyCalories(user.profile);
    const adjusted = tdee && user.profile.purpose === 'diet' ? tdee - 400 : tdee;

    return NextResponse.json({
      id: user.id,
      email: user.email,
      is_admin: user.is_admin,
      profile: user.profile,
      daily_calorie_target: tdee,
      daily_calorie_adjusted: adjusted,
    });
  } catch (error) {
    console.error('Get me error:', error);
    return NextResponse.json({ detail: 'Failed to get user' }, { status: 500 });
  }
}