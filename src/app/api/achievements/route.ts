import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { ObjectId } from 'mongodb';

async function getCurrentUserId(): Promise<string | null> {
  const token = await getTokenFromCookies();
  if (!token) return null;
  const payload = await verifyToken(token);
  return payload?.sub || null;
}

const ACHIEVEMENT_DEFINITIONS = {
  first_meal: {
    type: 'first_meal',
    title: 'First Bite',
    description: 'Logged your first meal',
    icon: '🍽️',
  },
  week_streak: {
    type: 'week_streak',
    title: 'Week Warrior',
    description: 'Logged meals 7 days in a row',
    icon: '🔥',
  },
  month_streak: {
    type: 'month_streak',
    title: 'Monthly Master',
    description: 'Logged meals 30 days in a row',
    icon: '🏆',
  },
  weight_goal: {
    type: 'weight_goal',
    title: 'Goal Getter',
    description: 'Reached your weight goal',
    icon: '⚖️',
  },
  water_goal: {
    type: 'water_goal',
    title: 'Hydration Hero',
    description: 'Met water goal 7 days in a row',
    icon: '💧',
  },
  meal_plan_master: {
    type: 'meal_plan_master',
    title: 'Planner Pro',
    description: 'Created 4 weekly meal plans',
    icon: '📅',
  },
  social_butterfly: {
    type: 'social_butterfly',
    title: 'Social Butterfly',
    description: 'Followed 10 users',
    icon: '🦋',
  },
  recipe_creator: {
    type: 'recipe_creator',
    title: 'Recipe Creator',
    description: 'Created 5 custom meals',
    icon: '👨‍🍳',
  },
  macro_master: {
    type: 'macro_master',
    title: 'Macro Master',
    description: 'Hit protein goal 7 days in a row',
    icon: '💪',
  },
  early_bird: {
    type: 'early_bird',
    title: 'Early Bird',
    description: 'Logged breakfast before 8 AM for 7 days',
    icon: '🌅',
  },
  night_owl: {
    type: 'night_owl',
    title: 'Night Owl',
    description: 'Logged dinner after 8 PM for 7 days',
    icon: '🌙',
  },
  variety_seeker: {
    type: 'variety_seeker',
    title: 'Variety Seeker',
    description: 'Tried 20 different meals',
    icon: '🌈',
  },
} as const;

export async function GET(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const achievements = await getCollection(COLLECTIONS.ACHIEVEMENTS);
    const userAchievements = await achievements.find({ user_id: userId }).sort({ unlocked_at: -1 }).toArray();

    // Build full list with locked/unlocked status
    const allAchievements = Object.entries(ACHIEVEMENT_DEFINITIONS).map(([id, def]) => {
      const earned = userAchievements.find(a => a.id === id);
      return {
        id,
        ...def,
        unlocked: !!earned,
        unlocked_at: earned?.unlocked_at || null,
        progress: earned?.progress || 0,
        target: earned?.target || 1,
      };
    });

    return NextResponse.json({
      achievements: allAchievements,
      unlocked_count: userAchievements.length,
      total_count: Object.keys(ACHIEVEMENT_DEFINITIONS).length,
    });
  } catch (error) {
    console.error('Get achievements error:', error);
    return NextResponse.json({ detail: 'Failed to get achievements' }, { status: 500 });
  }
}

// Check and award achievements
export async function POST(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { trigger } = body; // Optional specific trigger to check

    const achievements = await getCollection(COLLECTIONS.ACHIEVEMENTS);
    const userAchievements = await achievements.find({ user_id: userId }).toArray();
    const earnedIds = new Set(userAchievements.map(a => a.id));

    const newlyUnlocked = [];

    // Check each achievement
    for (const [id, def] of Object.entries(ACHIEVEMENT_DEFINITIONS)) {
      if (earnedIds.has(id)) continue;
      if (trigger && trigger !== id) continue;

      const unlocked = await checkAchievement(userId, id);
      if (unlocked) {
        const achievement = {
          id,
          user_id: userId,
          type: def.type,
          title: def.title,
          description: def.description,
          icon: def.icon,
          unlocked_at: new Date().toISOString(),
        };
        await achievements.insertOne(achievement);
        newlyUnlocked.push(achievement);
      }
    }

    return NextResponse.json({ unlocked: newlyUnlocked });
  } catch (error) {
    console.error('Check achievements error:', error);
    return NextResponse.json({ detail: 'Failed to check achievements' }, { status: 500 });
  }
}

async function checkAchievement(userId: string, id: string): Promise<boolean> {
  const logs = await getCollection(COLLECTIONS.LOGS);
  const meals = await getCollection(COLLECTIONS.MEALS);
  const waterLogs = await getCollection(COLLECTIONS.WATER_LOGS);
  const weightLogs = await getCollection(COLLECTIONS.WEIGHT_LOGS);
  const mealPlans = await getCollection(COLLECTIONS.MEAL_PLANS);
  const follows = await getCollection(COLLECTIONS.FOLLOWS);
  const users = await getCollection(COLLECTIONS.USERS);

  const today = new Date().toISOString().split('T')[0];

  switch (id) {
    case 'first_meal': {
      const count = await logs.countDocuments({ user_id: userId });
      return count > 0;
    }

    case 'week_streak': {
      // Check 7 consecutive days of logging
      const dates = await logs.find({ user_id: userId }).project({ date: 1 }).toArray();
      const uniqueDates = [...new Set(dates.map(d => d.date))].sort().reverse();
      
      let streak = 0;
      let expectedDate = today;
      
      for (const date of uniqueDates) {
        if (date === expectedDate || (streak === 0 && date === expectedDate)) {
          streak++;
          const d = new Date(expectedDate);
          d.setDate(d.getDate() - 1);
          expectedDate = d.toISOString().split('T')[0];
        } else if (date < expectedDate) {
          break;
        }
      }
      return streak >= 7;
    }

    case 'month_streak': {
      const dates = await logs.find({ user_id: userId }).project({ date: 1 }).toArray();
      const uniqueDates = [...new Set(dates.map(d => d.date))].sort().reverse();
      
      let streak = 0;
      let expectedDate = today;
      
      for (const date of uniqueDates) {
        if (date === expectedDate || (streak === 0 && date === expectedDate)) {
          streak++;
          const d = new Date(expectedDate);
          d.setDate(d.getDate() - 1);
          expectedDate = d.toISOString().split('T')[0];
        } else if (date < expectedDate) {
          break;
        }
      }
      return streak >= 30;
    }

    case 'weight_goal': {
      const weightEntries = await weightLogs.find({ user_id: userId }).sort({ date: 1 }).toArray();
      if (weightEntries.length < 2) return false;
      
      const profile = await users.findOne({ id: userId }, { projection: { profile: 1 } });
      if (!profile?.profile?.weight_kg) return false;
      
      const startWeight = weightEntries[0].weight_kg;
      const currentWeight = weightEntries[weightEntries.length - 1].weight_kg;
      const targetWeight = profile.profile.weight_kg; // This is their goal weight
      
      // Assuming goal is to lose weight
      return currentWeight <= targetWeight;
    }

    case 'water_goal': {
      const user = await users.findOne({ id: userId }, { projection: { water_goal_ml: 1, profile: 1 } });
      const waterGoal = user?.water_goal_ml || 2000;
      
      const dates = await waterLogs.find({ user_id: userId, amount_ml: { $gte: waterGoal } }).project({ date: 1 }).toArray();
      const uniqueDates = [...new Set(dates.map(d => d.date))].sort().reverse();
      
      let streak = 0;
      let expectedDate = today;
      
      for (const date of uniqueDates) {
        if (date === expectedDate || (streak === 0 && date === expectedDate)) {
          streak++;
          const d = new Date(expectedDate);
          d.setDate(d.getDate() - 1);
          expectedDate = d.toISOString().split('T')[0];
        } else if (date < expectedDate) {
          break;
        }
      }
      return streak >= 7;
    }

    case 'meal_plan_master': {
      const count = await mealPlans.countDocuments({ user_id: userId });
      return count >= 4;
    }

    case 'social_butterfly': {
      const count = await follows.countDocuments({ follower_id: userId });
      return count >= 10;
    }

    case 'recipe_creator': {
      const count = await meals.countDocuments({ created_by: userId });
      return count >= 5;
    }

    case 'macro_master': {
      // Would need protein goal tracking - simplified for now
      return false;
    }

    case 'early_bird': {
      // Check breakfast logged before 8 AM for 7 days
      const recentLogs = await logs.find({ 
        user_id: userId,
        'entries.meal_type': 'breakfast'
      }).sort({ date: -1 }).limit(30).toArray();
      
      let streak = 0;
      let expectedDate = today;
      
      for (const log of recentLogs) {
        const breakfastEntries = log.entries.filter((e: any) => e.meal_type === 'breakfast');
        const earlyEntry = breakfastEntries.find((e: any) => {
          const hour = new Date(e.added_at).getHours();
          return hour < 8;
        });
        
        if (earlyEntry && log.date === expectedDate) {
          streak++;
          const d = new Date(expectedDate);
          d.setDate(d.getDate() - 1);
          expectedDate = d.toISOString().split('T')[0];
        } else if (log.date < expectedDate) {
          break;
        }
      }
      return streak >= 7;
    }

    case 'variety_seeker': {
      const mealIds = await logs.aggregate([
        { $match: { user_id: userId } },
        { $unwind: '$entries' },
        { $group: { _id: '$entries.meal_id' } },
        { $count: 'count' }
      ]).toArray();
      
      return (mealIds[0]?.count || 0) >= 20;
    }
  }

  return false;
}

// Helper to award achievement
export async function awardAchievement(userId: string, id: string): Promise<boolean> {
  const achievements = await getCollection(COLLECTIONS.ACHIEVEMENTS);
  const existing = await achievements.findOne({ user_id: userId, id });
  if (existing) return false;

  const def = ACHIEVEMENT_DEFINITIONS[id as keyof typeof ACHIEVEMENT_DEFINITIONS];
  if (!def) return false;

  await achievements.insertOne({
    id,
    user_id: userId,
    type: def.type,
    title: def.title,
    description: def.description,
    icon: def.icon,
    unlocked_at: new Date().toISOString(),
  });

  return true;
}