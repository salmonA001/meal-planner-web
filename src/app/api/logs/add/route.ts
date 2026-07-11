import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { ObjectId } from 'mongodb';
import { Meal } from '@/lib/types';

async function getCurrentUserId(): Promise<string | null> {
  const token = await getTokenFromCookies();
  if (!token) return null;
  
  const payload = await verifyToken(token);
  if (!payload) return null;
  
  return payload.sub;
}

async function getOrCreateTodayLog(userId: string) {
  const today = new Date().toISOString().split('T')[0];
  const logs = await getCollection(COLLECTIONS.LOGS);
  
  let logDoc = await logs.findOne({ user_id: userId, date: today });
  if (!logDoc) {
    const newLog = {
      id: new ObjectId().toString(),
      user_id: userId,
      date: today,
      entries: [],
    };
    await logs.insertOne(newLog as any);
    return newLog;
  }
  return logDoc;
}

export async function POST(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { meal_id } = body;
    
    if (!meal_id) {
      return NextResponse.json({ detail: 'meal_id required' }, { status: 400 });
    }

    const meals = await getCollection<Meal>(COLLECTIONS.MEALS);
    const meal = await meals.findOne({ id: meal_id });
    if (!meal) {
      return NextResponse.json({ detail: 'Meal not found' }, { status: 404 });
    }

    await getOrCreateTodayLog(userId);

    const entry = {
      entry_id: new ObjectId().toString(),
      meal_id: meal.id,
      name: meal.name,
      image_url: meal.image_url || '',
      calories: meal.calories,
      added_at: new Date().toISOString(),
    };

    const today = new Date().toISOString().split('T')[0];
    const logs = await getCollection(COLLECTIONS.LOGS);
    await logs.updateOne(
      { user_id: userId, date: today },
      { $push: { entries: entry } }
    );

    return NextResponse.json({ ok: true, entry });
  } catch (error) {
    console.error('Add log error:', error);
    return NextResponse.json({ detail: 'Failed to add meal to log' }, { status: 500 });
  }
}