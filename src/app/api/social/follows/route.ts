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

// Follow/Unfollow user
export async function POST(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { target_user_id, action } = body; // action: 'follow' or 'unfollow'

    if (!target_user_id || !action) {
      return NextResponse.json({ detail: 'target_user_id and action required' }, { status: 400 });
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

    const existing = await follows.findOne({ follower_id: userId, following_id: target_user_id });

    if (action === 'follow') {
      if (existing) {
        return NextResponse.json({ detail: 'Already following' }, { status: 400 });
      }

      await follows.insertOne({
        id: new ObjectId().toString(),
        follower_id: userId,
        following_id: target_user_id,
        created_at: new Date().toISOString(),
      });

      // Update counts
      await users.updateOne({ id: userId }, { $inc: { following_count: 1 } });
      await users.updateOne({ id: target_user_id }, { $inc: { followers_count: 1 } });

      // Create notification
      await createNotification(target_user_id, 'follow', {
        title: 'New Follower!',
        message: `${userId} started following you`,
        data: { follower_id: userId },
      });

      return NextResponse.json({ following: true });
    } else if (action === 'unfollow') {
      if (!existing) {
        return NextResponse.json({ detail: 'Not following' }, { status: 400 });
      }

      await follows.deleteOne({ id: existing.id });

      // Update counts
      await users.updateOne({ id: userId }, { $inc: { following_count: -1 } });
      await users.updateOne({ id: target_user_id }, { $inc: { followers_count: -1 } });

      return NextResponse.json({ following: false });
    }

    return NextResponse.json({ detail: 'Invalid action' }, { status: 400 });
  } catch (error) {
    console.error('Follow error:', error);
    return NextResponse.json({ detail: 'Failed to follow/unfollow' }, { status: 500 });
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
    const type = searchParams.get('type'); // 'followers' or 'following'
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    const follows = await getCollection(COLLECTIONS.FOLLOWS);
    const users = await getCollection(COLLECTIONS.USERS);

    let query: any = {};
    if (type === 'followers') {
      query.following_id = targetUserId;
    } else if (type === 'following') {
      query.follower_id = targetUserId;
    } else {
      return NextResponse.json({ detail: 'type must be followers or following' }, { status: 400 });
    }

    const total = await follows.countDocuments(query);
    const followDocs = await follows.find(query)
      .sort({ created_at: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray();

    // Get user details
    const userIds = followDocs.map(f => type === 'followers' ? f.follower_id : f.following_id);
    const userDocs = await users.find({ id: { $in: userIds } }).toArray();
    const userMap = new Map(userDocs.map(u => [u.id, u]));

    const results = followDocs.map(f => {
      const uid = type === 'followers' ? f.follower_id : f.following_id;
      const user = userMap.get(uid);
      return {
        id: f.id,
        user_id: uid,
        email: user?.email || '',
        display_name: user?.profile?.display_name || user?.email?.split('@')[0] || 'User',
        avatar_url: user?.profile?.avatar_url || null,
        followed_at: f.created_at,
        is_following: false, // Would need to check current user's follows
      };
    });

    // Check which ones current user is following
    if (targetUserId !== userId) {
      const currentUserFollows = await follows.find({ 
        follower_id: userId, 
        following_id: { $in: userIds } 
      }).toArray();
      const followingSet = new Set(currentUserFollows.map(f => f.following_id));
      
      results.forEach(r => {
        r.is_following = followingSet.has(r.user_id);
      });
    }

    return NextResponse.json({
      users: results,
      pagination: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get follows error:', error);
    return NextResponse.json({ detail: 'Failed to get follows' }, { status: 500 });
  }
}

// Check if user follows another user
async function isFollowing(userId: string, targetUserId: string): Promise<boolean> {
  const follows = await getCollection(COLLECTIONS.FOLLOWS);
  const follow = await follows.findOne({ follower_id: userId, following_id: targetUserId });
  return !!follow;
}

async function createNotification(userId: string, type: string, payload: { title: string; message: string; data?: any }) {
  const notifications = await getCollection(COLLECTIONS.NOTIFICATIONS);
  await notifications.insertOne({
    id: new ObjectId().toString(),
    user_id: userId,
    type,
    title: payload.title,
    message: payload.message,
    data: payload.data || {},
    read: false,
    created_at: new Date().toISOString(),
  });
}