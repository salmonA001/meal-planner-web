import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { calcDailyCalories, getAdjustedCalories, Profile } from '@/lib/constants';
import { ObjectId } from 'mongodb';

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

async function getOrCreateTodayLog(userId: string) {
  const today = new Date().toISOString().split('T')[0];
  const logs = await getCollection(COLLECTIONS.LOGS);
  
  let logDoc = await logs.findOne({ user_id: userId, date: today });
  if (!logDoc) {
    logDoc = {
      id: new ObjectId().toString(),
      user_id: userId,
      date: today,
      entries: [],
    };
    await logs.insertOne(logDoc);
  }
  return logDoc;
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const logDoc = await getOrCreateTodayLog(user.id);
    const consumed = logDoc.entries.reduce((sum: number, e: any) => sum + (e.calories || 0), 0);
    
    const tdee = calcDailyCalories(user.profile);
    const target = getAdjustedCalories(tdee, user.profile.purpose);
    const remaining = target !== null ? target - consumed : null;

    return NextResponse.json({
      date: logDoc.date,
      entries: logDoc.entries,
      consumed: Math.round(consumed),
      target,
      remaining: remaining !== null ? Math.max(0, Math.round(remaining)) : null,
      purpose: user.profile.purpose,
    });
  } catch (error) {
    console.error('Get today log error:', error);
    return NextResponse.json({ detail: 'Failed to get log' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const today = new Date().toISOString().split('T')[0];
    const logs = await getCollection(COLLECTIONS.LOGS);
    
    await logs.updateOne(
      { user_id: user.id, date: today },
      { $set: { entries: [] } },
      { upsert: true }
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Clear log error:', error);
    return NextResponse.json({ detail: 'Failed to clear log' }, { status: 500 });
  }
}