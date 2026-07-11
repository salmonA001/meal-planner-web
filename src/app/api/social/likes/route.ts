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

// Like/Unlike meal
export async function POST(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { meal_id, action } = body; // action: 'like' or 'unlike'

    if (!meal_id || !action) {
      return NextResponse.json({ detail: 'meal_id and action required' }, { status: 400 });
    }

    const likes = await getCollection(COLLECTIONS.LIKES);
    const meals = await getCollection(COLLECTIONS.MEALS);
    const notifications = await getCollection(COLLECTIONS.NOTIFICATIONS);
    const users = await getCollection(COLLECTIONS.USERS);

    // Check meal exists
    const meal = await meals.findOne({ id: meal_id });
    if (!meal) {
      return NextResponse.json({ detail: 'Meal not found' }, { status: 404 });
    }

    const existing = await likes.findOne({ user_id: userId, meal_id });

    if (action === 'like') {
      if (existing) {
        return NextResponse.json({ detail: 'Already liked' }, { status: 400 });
      }

      await likes.insertOne({
        id: new ObjectId().toString(),
        user_id: userId,
        meal_id,
        created_at: new Date().toISOString(),
      });

      // Update meal like count
      await meals.updateOne({ id: meal_id }, { $inc: { likes_count: 1 } });

      // Create notification for meal author
      if (meal.created_by && meal.created_by !== userId) {
        const liker = await users.findOne({ id: userId });
        await notifications.insertOne({
          id: new ObjectId().toString(),
          user_id: meal.created_by,
          type: 'like',
          title: 'New Like!',
          message: `${liker?.email || 'Someone'} liked your meal "${meal.name}"`,
          data: { meal_id, liker_id: userId },
          read: false,
          created_at: new Date().toISOString(),
        });
      }

      return NextResponse.json({ liked: true, likes_count: (meal.likes_count || 0) + 1 });
    } else if (action === 'unlike') {
      if (!existing) {
        return NextResponse.json({ detail: 'Not liked' }, { status: 400 });
      }

      await likes.deleteOne({ id: existing.id });
      await meals.updateOne({ id: meal_id }, { $inc: { likes_count: -1 } });

      return NextResponse.json({ liked: false, likes_count: Math.max(0, (meal.likes_count || 1) - 1) });
    }

    return NextResponse.json({ detail: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Like error:', error);
    return NextResponse.json({ detail: 'Failed to like/unlike' }, { status: 500 });
  }
}

// Get likes for a meal
export async function GET(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const meal_id = searchParams.get('meal_id');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    const likes = await getCollection(COLLECTIONS.LIKES);
    const users = await getCollection(COLLECTIONS.USERS);

    if (meal_id) {
      // Get likes for specific meal
      const total = await likes.countDocuments({ meal_id });
      const likeDocs = await likes.find({ meal_id })
        .sort({ created_at: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray();

      const userIds = likeDocs.map(l => l.user_id);
      const userDocs = await users.find({ id: { $in: userIds } }).toArray();
      const userMap = new Map(userDocs.map(u => [u.id, u]));

      const results = likeDocs.map(l => ({
        id: l.id,
        user_id: l.user_id,
        meal_id: l.meal_id,
        created_at: l.created_at,
        user: userMap.get(l.user_id) ? {
          id: userMap.get(l.user_id)!.id,
          email: userMap.get(l.user_id)!.email,
          display_name: userMap.get(l.user_id)!.profile?.display_name || userMap.get(l.user_id)!.email?.split('@')[0],
          avatar_url: userMap.get(l.user_id)!.profile?.avatar_url || null,
        } : null,
      }));

      return NextResponse.json({
        likes: results,
        pagination: { page, limit, total, total_pages: Math.ceil(total / limit) },
      });
    }

    // Get current user's liked meals
    const userLikes = await likes.find({ user_id }).sort({ created_at: -1 }).toArray();
    const mealIds = userLikes.map(l => l.meal_id);
    
    return NextResponse.json({ liked_meal_ids: mealIds });
  } catch (error) {
    console.error('Get likes error:', error);
    return NextResponse.json({ detail: 'Failed to get likes' }, { status: 500 });
  }
}