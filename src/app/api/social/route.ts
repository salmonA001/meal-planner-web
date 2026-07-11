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

// Follow/Unfollow
export async function POST(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { action, target_user_id } = body; // action: 'follow' | 'unfollow'
    
    if (!target_user_id || !['follow', 'unfollow'].includes(action)) {
      return NextResponse.json({ detail: 'target_user_id and valid action required' }, { status: 400 });
    }

    if (target_user_id === userId) {
      return NextResponse.json({ detail: 'Cannot follow yourself' }, { status: 400 });
    }

    const follows = await getCollection(COLLECTIONS.FOLLOWS);
    const users = await getCollection(COLLECTIONS.USERS);
    
    // Check target user exists
    const targetUser = await users.findOne({ id: target_user_id });
    if (!targetUser) {
      return NextResponse.json({ detail: 'User not found' }, { status: 404 });
    }

    if (action === 'follow') {
      const existing = await follows.findOne({ follower_id: userId, following_id: target_user_id });
      if (existing) {
        return NextResponse.json({ detail: 'Already following' }, { status: 400 });
      }

      const followDoc = {
        id: new ObjectId().toString(),
        follower_id: userId,
        following_id: target_user_id,
        created_at: new Date().toISOString(),
      };

      await follows.insertOne(followDoc);
      
      // Update counts
      await users.updateOne({ id: userId }, { $inc: { following_count: 1 } });
      await users.updateOne({ id: target_user_id }, { $inc: { followers_count: 1 } });

      // Create notification
      await createNotification(target_user_id, 'follow', {
        title: 'New follower',
        body: 'Someone started following you',
        data: { follower_id: userId },
      });

      return NextResponse.json({ following: true, followers_count: (targetUser.followers_count || 0) + 1 });
    } else {
      const result = await follows.deleteOne({ follower_id: userId, following_id: target_user_id });
      if (result.deletedCount === 0) {
        return NextResponse.json({ detail: 'Not following' }, { status: 400 });
      }

      await users.updateOne({ id: userId }, { $inc: { following_count: -1 } });
      await users.updateOne({ id: target_user_id }, { $inc: { followers_count: -1 } });

      return NextResponse.json({ following: false, followers_count: Math.max(0, (targetUser.followers_count || 1) - 1) });
    }
  } catch (error) {
    console.error('Follow error:', error);
    return NextResponse.json({ detail: 'Failed to process follow' }, { status: 500 });
  }
}

// Get followers/following
export async function GET(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const targetUserId = searchParams.get('user_id') || userId;
    const type = searchParams.get('type'); // 'followers' | 'following'
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    const follows = await getCollection(COLLECTIONS.FOLLOWS);
    const users = await getCollection(COLLECTIONS.USERS);

    let query: any = {};
    if (type === 'followers') {
      query = { following_id: targetUserId };
    } else if (type === 'following') {
      query = { follower_id: targetUserId };
    } else {
      // Return both counts
      const [followersCount, followingCount] = await Promise.all([
        follows.countDocuments({ following_id: targetUserId }),
        follows.countDocuments({ follower_id: targetUserId }),
      ]);
      return NextResponse.json({ followers_count: followersCount, following_count: followingCount });
    }

    const skip = (page - 1) * limit;
    const followsList = await follows.find(query).sort({ created_at: -1 }).skip(skip).limit(limit).toArray();
    
    const userIds = type === 'followers' 
      ? followsList.map(f => f.follower_id) 
      : followsList.map(f => f.following_id);
    
    const userList = await users.find({ id: { $in: userIds } }).project({ hashed_password: 0 }).toArray();
    
    // Add is_following flag for current user
    const currentUserFollows = await follows.find({ 
      follower_id: userId, 
      following_id: { $in: userIds } 
    }).toArray();
    const followingSet = new Set(currentUserFollows.map(f => f.following_id));

    const enrichedUsers = userList.map(u => ({
      ...u,
      is_following: followingSet.has(u.id),
    }));

    return NextResponse.json({ users: enrichedUsers, page, limit, has_more: followsList.length === limit });
  } catch (error) {
    console.error('Get social error:', error);
    return NextResponse.json({ detail: 'Failed to get social data' }, { status: 500 });
  }
}

// Feed
async function getFeed(userId: string, page: number, limit: number) {
  const follows = await getCollection(COLLECTIONS.FOLLOWS);
  const users = await getCollection(COLLECTIONS.USERS);
  const meals = await getCollection(COLLECTIONS.MEALS);
  const likes = await getCollection(COLLECTIONS.LIKES);
  const comments = await getCollection(COLLECTIONS.COMMENTS);

  // Get following IDs
  const following = await follows.find({ follower_id: userId }).project({ following_id: 1 }).toArray();
  const followingIds = following.map(f => f.following_id);
  followingIds.push(userId); // Include own posts

  // Get recent meals from followed users (public or from followed users)
  const recentMeals = await meals.find({
    $or: [
      { is_public: true, author_id: { $in: followingIds } },
      { author_id: userId }, // Own meals
    ],
    created_at: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString() }, // Last 30 days
  }).sort({ created_at: -1 }).limit(limit * 2).toArray();

  // Enrich with user data and likes
  const authorIds = [...new Set(recentMeals.map(m => m.author_id).filter(Boolean))];
  const authorMap = new Map();
  if (authorIds.length > 0) {
    const authors = await users.find({ id: { $in: authorIds } }).project({ hashed_password: 0 }).toArray();
    authors.forEach(a => authorMap.set(a.id, a));
  }

  const mealIds = recentMeals.map(m => m.id);
  const userLikes = await likes.find({ user_id: userId, meal_id: { $in: mealIds } }).toArray();
  const likedSet = new Set(userLikes.map(l => l.meal_id));

  const commentCounts = await comments.aggregate([
    { $match: { meal_id: { $in: mealIds } } },
    { $group: { _id: '$meal_id', count: { $sum: 1 } } }
  ]).toArray();
  const commentCountMap = new Map(commentCounts.map(c => [c._id, c.count]));

  const feedItems = recentMeals.map(meal => ({
    id: meal.id,
    type: 'meal_log' as const,
    user_id: meal.author_id,
    user_name: authorMap.get(meal.author_id)?.display_name || authorMap.get(meal.author_id)?.email || 'Unknown',
    user_avatar: authorMap.get(meal.author_id)?.avatar_url,
    content: {
      meal_id: meal.id,
      meal_name: meal.name,
      meal_image: meal.image_url,
      calories: meal.calories,
    },
    created_at: meal.created_at,
    likes_count: meal.likes_count || 0,
    comments_count: commentCountMap.get(meal.id) || 0,
    is_liked: likedSet.has(meal.id),
  }));

  return feedItems;
}

async function createNotification(userId: string, type: string, content: { title: string; body: string; data?: any }) {
  const notifications = await getCollection(COLLECTIONS.NOTIFICATIONS);
  await notifications.insertOne({
    id: new ObjectId().toString(),
    user_id: userId,
    type,
    ...content,
    read: false,
    created_at: new Date().toISOString(),
  });
}