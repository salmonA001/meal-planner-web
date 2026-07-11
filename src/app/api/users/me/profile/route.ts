import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { Profile } from '@/lib/types';
import { SEX_OPTIONS, PURPOSE_OPTIONS, ACTIVITY_FACTORS } from '@/lib/constants';
import { calcDailyCalories, getAdjustedCalories } from '@/lib/constants';
import { ObjectId } from 'mongodb';

async function getCurrentUserId(): Promise<string | null> {
  const token = await getTokenFromCookies();
  if (!token) return null;
  
  const payload = await verifyToken(token);
  return payload?.sub || null;
}

export async function PUT(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const profile = body as Profile;

    // Validation
    if (profile.sex && !SEX_OPTIONS.has(profile.sex)) {
      return NextResponse.json({ detail: "sex must be 'male' or 'female'" }, { status: 400 });
    }
    if (profile.purpose && !PURPOSE_OPTIONS.has(profile.purpose)) {
      return NextResponse.json({ detail: "purpose must be 'random' or 'diet'" }, { status: 400 });
    }
    if (profile.exercise_per_week !== undefined && (profile.exercise_per_week < 0 || profile.exercise_per_week > 7)) {
      return NextResponse.json({ detail: 'exercise_per_week must be 0..7' }, { status: 400 });
    }

    const users = await getCollection(COLLECTIONS.USERS);
    await users.updateOne(
      { id: userId },
      { $set: { profile } }
    );

    // Get updated user
    const user = await users.findOne({ id: userId }, { projection: { hashed_password: 0 } });
    if (!user) {
      return NextResponse.json({ detail: 'User not found' }, { status: 404 });
    }

    const tdee = calcDailyCalories(profile);
    const adjusted = getAdjustedCalories(tdee, profile.purpose);
    
    await users.updateOne(
      { id: userId },
      { $set: { daily_calorie_target: tdee, daily_calorie_adjusted: adjusted } }
    );

    return NextResponse.json({
      id: user.id,
      email: user.email,
      is_admin: user.is_admin || false,
      profile,
      daily_calorie_target: tdee,
      daily_calorie_adjusted: adjusted,
    });
  } catch (error) {
    console.error('Update profile error:', error);
    return NextResponse.json({ detail: 'Failed to update profile' }, { status: 500 });
  }
}