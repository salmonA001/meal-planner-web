import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { WeightEntry, WeightEntryInput } from '@/lib/types';
import { ObjectId } from 'mongodb';

async function getCurrentUser(): Promise<{ id: string; profile: any } | null> {
  const token = await getTokenFromCookies();
  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload) return null;
  
  const users = await getCollection(COLLECTIONS.USERS);
  const user = await users.findOne({ id: payload.sub }, { projection: { profile: 1 } });
  if (!user) return null;
  
  return { id: user.id, profile: user.profile };
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const range = searchParams.get('range'); // 'week', 'month', 'year', 'all'
    const startDate = searchParams.get('start_date');
    const endDate = searchParams.get('end_date');
    
    const weightLogs = await getCollection<WeightEntry>(COLLECTIONS.WEIGHT_LOGS);
    
    let query: any = { user_id: user.id };
    
    if (startDate && endDate) {
      query.date = { $gte: startDate, $lte: endDate };
    } else if (range) {
      const end = new Date();
      const start = new Date();
      
      switch (range) {
        case 'week':
          start.setDate(start.getDate() - 7);
          break;
        case 'month':
          start.setMonth(start.getMonth() - 1);
          break;
        case 'year':
          start.setFullYear(start.getFullYear() - 1);
          break;
        case 'all':
        default:
          start.setFullYear(2000); // Far past
      }
      
      query.date = { 
        $gte: start.toISOString().split('T')[0], 
        $lte: end.toISOString().split('T')[0] 
      };
    }
    
    const entries = await weightLogs.find(query).sort({ date: 1 }).toArray();
    
    // Calculate trends
    let trend = 0;
    let weeklyChange = 0;
    let monthlyChange = 0;
    
    if (entries.length >= 2) {
      const latest = entries[entries.length - 1];
      const previous = entries[entries.length - 2];
      trend = Math.round((latest.weight_kg - previous.weight_kg) * 100) / 100;
    }
    
    if (entries.length >= 2) {
      const now = new Date();
      const weekAgo = new Date(now);
      weekAgo.setDate(weekAgo.getDate() - 7);
      const monthAgo = new Date(now);
      monthAgo.setMonth(monthAgo.getMonth() - 1);
      
      const weekAgoEntry = entries.find(e => new Date(e.date) >= weekAgo);
      const monthAgoEntry = entries.find(e => new Date(e.date) >= monthAgo);
      
      if (weekAgoEntry) {
        weeklyChange = Math.round((entries[entries.length - 1].weight_kg - weekAgoEntry.weight_kg) * 100) / 100;
      }
      if (monthAgoEntry) {
        monthlyChange = Math.round((entries[entries.length - 1].weight_kg - monthAgoEntry.weight_kg) * 100) / 100;
      }
    }
    
    return NextResponse.json({
      entries,
      stats: {
        current: entries.length > 0 ? entries[entries.length - 1].weight_kg : null,
        start: entries.length > 0 ? entries[0].weight_kg : null,
        total_change: entries.length > 1 ? Math.round((entries[entries.length - 1].weight_kg - entries[0].weight_kg) * 100) / 100 : 0,
        trend,
        weekly_change: weeklyChange,
        monthly_change: monthlyChange,
        count: entries.length,
      },
    });
  } catch (error) {
    console.error('Get weight logs error:', error);
    return NextResponse.json({ detail: 'Failed to get weight logs' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body: WeightEntryInput = await request.json();
    const { date, weight_kg, body_fat_pct, muscle_mass_kg, notes } = body;
    
    if (!date || !weight_kg || weight_kg <= 0) {
      return NextResponse.json({ detail: 'date and weight_kg (positive) are required' }, { status: 400 });
    }

    const weightLogs = await getCollection<WeightEntry>(COLLECTIONS.WEIGHT_LOGS);
    
    // Check if entry already exists for this date
    const existing = await weightLogs.findOne({ user_id: user.id, date });
    if (existing) {
      // Update existing
      await weightLogs.updateOne(
        { id: existing.id },
        { $set: { weight_kg, body_fat_pct, muscle_mass_kg, notes, updated_at: new Date().toISOString() } }
      );
      
      const updated = await weightLogs.findOne({ id: existing.id });
      return NextResponse.json(updated);
    }

    const now = new Date().toISOString();
    const entry: WeightEntry = {
      id: new ObjectId().toString(),
      user_id: user.id,
      date,
      weight_kg,
      body_fat_pct,
      muscle_mass_kg,
      notes,
      created_at: now,
    };

    await weightLogs.insertOne(entry);

    // Update user streak
    await updateWeightStreak(user.id);
    
    // Check for achievements
    await checkWeightAchievements(user.id);

    return NextResponse.json(entry);
  } catch (error) {
    console.error('Add weight entry error:', error);
    return NextResponse.json({ detail: 'Failed to add weight entry' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const entryId = searchParams.get('entry_id');
    const date = searchParams.get('date');
    
    if (!entryId && !date) {
      return NextResponse.json({ detail: 'entry_id or date is required' }, { status: 400 });
    }

    const weightLogs = await getCollection<WeightEntry>(COLLECTIONS.WEIGHT_LOGS);
    const query: any = { user_id: user.id };
    if (entryId) query.id = entryId;
    if (date) query.date = date;
    
    const result = await weightLogs.deleteOne(query);
    
    if (result.deletedCount === 0) {
      return NextResponse.json({ detail: 'Entry not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Delete weight entry error:', error);
    return NextResponse.json({ detail: 'Failed to delete weight entry' }, { status: 500 });
  }
}

async function updateWeightStreak(userId: string) {
  const weightLogs = await getCollection<WeightEntry>(COLLECTIONS.WEIGHT_LOGS);
  const entries = await weightLogs.find({ user_id: userId }).sort({ date: 1 }).toArray();
  
  if (entries.length < 2) return;
  
  let currentStreak = 1;
  let longestStreak = 1;
  let tempStreak = 1;
  
  for (let i = 1; i < entries.length; i++) {
    const prevDate = new Date(entries[i - 1].date);
    const currDate = new Date(entries[i].date);
    const diffDays = Math.floor((currDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays <= 7) { // Within a week counts as streak
      tempStreak++;
      currentStreak = tempStreak;
    } else {
      tempStreak = 1;
    }
    longestStreak = Math.max(longestStreak, tempStreak);
  }
  
  const users = await getCollection(COLLECTIONS.USERS);
  await users.updateOne(
    { id: userId },
    { $set: { current_streak: currentStreak, longest_streak: longestStreak } }
  );
}

async function checkWeightAchievements(userId: string) {
  const weightLogs = await getCollection<WeightEntry>(COLLECTIONS.WEIGHT_LOGS);
  const achievements = await getCollection(COLLECTIONS.ACHIEVEMENTS);
  
  const entries = await weightLogs.find({ user_id: userId }).sort({ date: 1 }).toArray();
  if (entries.length === 0) return;
  
  const firstWeight = entries[0].weight_kg;
  const currentWeight = entries[entries.length - 1].weight_kg;
  const weightLoss = firstWeight - currentWeight;
  
  // Weight loss milestones
  const milestones = [1, 2.5, 5, 10, 15, 20, 25, 30]; // kg
  
  for (const milestone of milestones) {
    if (weightLoss >= milestone) {
      const achievementId = `weight_loss_${milestone}kg`;
      const existing = await achievements.findOne({ user_id: userId, id: achievementId });
      if (!existing) {
        await achievements.insertOne({
          id: achievementId,
          user_id: userId,
          type: 'weight_goal',
          title: `Lost ${milestone}kg!`,
          description: `You've lost ${milestone}kg since starting`,
          icon: '🏆',
          unlocked_at: new Date().toISOString(),
        });
      }
    }
  }
}