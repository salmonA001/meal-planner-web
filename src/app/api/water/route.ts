import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { ObjectId } from 'mongodb';
import { getDefaultWaterGoal } from '@/lib/constants';

async function getCurrentUserId(): Promise<string | null> {
  const token = await getTokenFromCookies();
  if (!token) return null;
  const payload = await verifyToken(token);
  return payload?.sub || null;
}

export async function GET(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date') || new Date().toISOString().split('T')[0];
    const startDate = searchParams.get('start_date');
    const endDate = searchParams.get('end_date');

    const waterLogs = await getCollection(COLLECTIONS.WATER_LOGS);
    const users = await getCollection(COLLECTIONS.USERS);
    const user = await users.findOne({ id: userId }, { projection: { profile: 1, water_goal_ml: 1 } });
    
    const waterGoal = user?.water_goal_ml || getDefaultWaterGoal(user?.profile || {});

    if (startDate && endDate) {
      // Get range
      const logs = await waterLogs.find({
        user_id: userId,
        date: { $gte: startDate, $lte: endDate }
      }).sort({ date: 1 }).toArray();

      const dailyTotals = logs.reduce((acc, log) => {
        acc[log.date] = (acc[log.date] || 0) + log.amount_ml;
        return acc;
      }, {} as Record<string, number>);

      return NextResponse.json({
        goal_ml: waterGoal,
        daily_totals: dailyTotals,
        logs,
      });
    }

    // Single day
    const log = await waterLogs.findOne({ user_id: userId, date });
    const totalMl = log?.amount_ml || 0;

    return NextResponse.json({
      date,
      total_ml: totalMl,
      goal_ml: waterGoal,
      percentage: Math.min(100, Math.round((totalMl / waterGoal) * 100)),
      remaining_ml: Math.max(0, waterGoal - totalMl),
      entries: log?.entries || [],
    });
  } catch (error) {
    console.error('Get water log error:', error);
    return NextResponse.json({ detail: 'Failed to get water log' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { amount_ml, date } = body;
    const logDate = date || new Date().toISOString().split('T')[0];

    if (!amount_ml || amount_ml <= 0) {
      return NextResponse.json({ detail: 'amount_ml is required and must be positive' }, { status: 400 });
    }

    const users = await getCollection(COLLECTIONS.USERS);
    const user = await users.findOne({ id: userId }, { projection: { profile: 1, water_goal_ml: 1 } });
    const waterGoal = user?.water_goal_ml || getDefaultWaterGoal(user?.profile || {});

    const waterLogs = await getCollection(COLLECTIONS.WATER_LOGS);
    
    const existing = await waterLogs.findOne({ user_id: userId, date: logDate });
    
    const entry = {
      id: new ObjectId().toString(),
      amount_ml,
      created_at: new Date().toISOString(),
    };

    if (existing) {
      await waterLogs.updateOne(
        { user_id: userId, date: logDate },
        { 
          $inc: { amount_ml },
          $push: { entries: entry },
          $set: { updated_at: new Date().toISOString() }
        }
      );
    } else {
      await waterLogs.insertOne({
        id: new ObjectId().toString(),
        user_id: userId,
        date: logDate,
        amount_ml,
        entries: [entry],
        created_at: new Date().toISOString(),
      });
    }

    const updatedLog = await waterLogs.findOne({ user_id: userId, date: logDate });
    const totalMl = updatedLog?.amount_ml || amount_ml;

    // Check for achievement
    if (totalMl >= waterGoal) {
      await checkWaterAchievement(userId);
    }

    return NextResponse.json({
      date: logDate,
      total_ml: totalMl,
      goal_ml: waterGoal,
      percentage: Math.min(100, Math.round((totalMl / waterGoal) * 100)),
      remaining_ml: Math.max(0, waterGoal - totalMl),
      entries: updatedLog?.entries || [entry],
    });
  } catch (error) {
    console.error('Add water error:', error);
    return NextResponse.json({ detail: 'Failed to add water' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { amount_ml, date } = body;
    const logDate = date || new Date().toISOString().split('T')[0];

    if (amount_ml === undefined || amount_ml < 0) {
      return NextResponse.json({ detail: 'amount_ml is required' }, { status: 400 });
    }

    const waterLogs = await getCollection(COLLECTIONS.WATER_LOGS);
    
    if (amount_ml === 0) {
      await waterLogs.deleteOne({ user_id: userId, date: logDate });
      return NextResponse.json({ date: logDate, total_ml: 0, goal_ml: 0, percentage: 0, entries: [] });
    }

    const existing = await waterLogs.findOne({ user_id: userId, date: logDate });
    if (!existing) {
      return NextResponse.json({ detail: 'Log not found' }, { status: 404 });
    }

    await waterLogs.updateOne(
      { user_id: userId, date: logDate },
      { 
        $set: { amount_ml, updated_at: new Date().toISOString() },
      }
    );

    const updated = await waterLogs.findOne({ user_id: userId, date: logDate });
    const users = await getCollection(COLLECTIONS.USERS);
    const user = await users.findOne({ id: userId }, { projection: { profile: 1, water_goal_ml: 1 } });
    const waterGoal = user?.water_goal_ml || getDefaultWaterGoal(user?.profile || {});

    return NextResponse.json({
      date: logDate,
      total_ml: updated?.amount_ml || 0,
      goal_ml: waterGoal,
      percentage: Math.min(100, Math.round((updated?.amount_ml || 0) / waterGoal * 100)),
      remaining_ml: Math.max(0, waterGoal - (updated?.amount_ml || 0)),
      entries: updated?.entries || [],
    });
  } catch (error) {
    console.error('Update water error:', error);
    return NextResponse.json({ detail: 'Failed to update water' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date') || new Date().toISOString().split('T')[0];
    const entryId = searchParams.get('entry_id');

    const waterLogs = await getCollection(COLLECTIONS.WATER_LOGS);

    if (entryId) {
      const log = await waterLogs.findOne({ user_id: userId, date });
      if (!log) {
        return NextResponse.json({ detail: 'Log not found' }, { status: 404 });
      }

      const entry = log.entries?.find((e: any) => e.id === entryId);
      if (!entry) {
        return NextResponse.json({ detail: 'Entry not found' }, { status: 404 });
      }

      const newAmount = Math.max(0, log.amount_ml - entry.amount_ml);
      const newEntries = log.entries?.filter((e: any) => e.id !== entryId) || [];

      if (newAmount === 0) {
        await waterLogs.deleteOne({ user_id: userId, date });
      } else {
        await waterLogs.updateOne(
          { user_id: userId, date },
          { $set: { amount_ml: newAmount, entries: newEntries } }
        );
      }

      const users = await getCollection(COLLECTIONS.USERS);
      const user = await users.findOne({ id: userId }, { projection: { profile: 1, water_goal_ml: 1 } });
      const waterGoal = user?.water_goal_ml || getDefaultWaterGoal(user?.profile || {});

      return NextResponse.json({
        date,
        total_ml: newAmount,
        goal_ml: waterGoal,
        percentage: Math.min(100, Math.round((newAmount / waterGoal) * 100)),
        remaining_ml: Math.max(0, waterGoal - newAmount),
        entries: newEntries,
      });
    } else {
      // Delete entire day
      await waterLogs.deleteOne({ user_id: userId, date });
      
      const users = await getCollection(COLLECTIONS.USERS);
      const user = await users.findOne({ id: userId }, { projection: { profile: 1, water_goal_ml: 1 } });
      const waterGoal = user?.water_goal_ml || getDefaultWaterGoal(user?.profile || {});

      return NextResponse.json({
        date,
        total_ml: 0,
        goal_ml: waterGoal,
        percentage: 0,
        remaining_ml: waterGoal,
        entries: [],
      });
    }
  } catch (error) {
    console.error('Delete water error:', error);
    return NextResponse.json({ detail: 'Failed to delete water' }, { status: 500 });
  }
}

async function checkWaterAchievement(userId: string) {
  const achievements = await getCollection(COLLECTIONS.ACHIEVEMENTS);
  const today = new Date().toISOString().split('T')[0];
  
  // Check 7-day streak
  const waterLogs = await getCollection(COLLECTIONS.WATER_LOGS);
  const recentLogs = await waterLogs.find({
    user_id: userId,
    date: { $lte: today }
  }).sort({ date: -1 }).limit(7).toArray();

  if (recentLogs.length >= 7) {
    const users = await getCollection(COLLECTIONS.USERS);
    const user = await users.findOne({ id: userId }, { projection: { profile: 1, water_goal_ml: 1 } });
    const waterGoal = user?.water_goal_ml || getDefaultWaterGoal(user?.profile || {});
    
    const allMetGoal = recentLogs.every(log => log.amount_ml >= waterGoal);
    if (allMetGoal) {
      const existing = await achievements.findOne({ user_id: userId, id: 'water_7_day_streak' });
      if (!existing) {
        await achievements.insertOne({
          id: 'water_7_day_streak',
          user_id: userId,
          type: 'water_goal',
          title: 'Hydration Hero!',
          description: 'Met water goal 7 days in a row',
          icon: '💧',
          unlocked_at: new Date().toISOString(),
        });
      }
    }
  }
}