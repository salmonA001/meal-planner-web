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

// Get notifications
export async function GET(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const unreadOnly = searchParams.get('unread') === 'true';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    const notifications = await getCollection(COLLECTIONS.NOTIFICATIONS);
    
    const query: any = { user_id: userId };
    if (unreadOnly) query.read = false;

    const skip = (page - 1) * limit;
    const [items, total, unreadCount] = await Promise.all([
      notifications.find(query).sort({ created_at: -1 }).skip(skip).limit(limit).toArray(),
      notifications.countDocuments(query),
      notifications.countDocuments({ user_id: userId, read: false }),
    ]);

    return NextResponse.json({
      items,
      total,
      unread_count: unreadCount,
      page,
      limit,
      total_pages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    return NextResponse.json({ detail: 'Failed to get notifications' }, { status: 500 });
  }
}

// Mark as read
export async function PATCH(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { notification_ids, read_all } = body;

    const notifications = await getCollection(COLLECTIONS.NOTIFICATIONS);

    if (read_all) {
      await notifications.updateMany(
        { user_id: userId, read: false },
        { $set: { read: true } }
      );
      return NextResponse.json({ ok: true });
    }

    if (notification_ids && Array.isArray(notification_ids)) {
      await notifications.updateMany(
        { user_id: userId, id: { $in: notification_ids } },
        { $set: { read: true } }
      );
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ detail: 'notification_ids or read_all required' }, { status: 400 });
  } catch (error) {
    console.error('Mark notifications error:', error);
    return NextResponse.json({ detail: 'Failed to update notifications' }, { status: 500 });
  }
}

// Delete notification
export async function DELETE(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const notificationId = searchParams.get('notification_id');
    const allRead = searchParams.get('all_read') === 'true';

    const notifications = await getCollection(COLLECTIONS.NOTIFICATIONS);

    if (allRead) {
      await notifications.deleteMany({ user_id: userId, read: true });
      return NextResponse.json({ ok: true });
    }

    if (notificationId) {
      const result = await notifications.deleteOne({ id: notificationId, user_id: userId });
      if (result.deletedCount === 0) {
        return NextResponse.json({ detail: 'Notification not found' }, { status: 404 });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ detail: 'notification_id or all_read required' }, { status: 400 });
  } catch (error) {
    console.error('Delete notification error:', error);
    return NextResponse.json({ detail: 'Failed to delete notification' }, { status: 500 });
  }
}