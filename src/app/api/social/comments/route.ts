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

// Get comments for a meal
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

    if (!meal_id) {
      return NextResponse.json({ detail: 'meal_id required' }, { status: 400 });
    }

    const comments = await getCollection(COLLECTIONS.COMMENTS);
    const users = await getCollection(COLLECTIONS.USERS);

    const total = await comments.countDocuments({ meal_id });
    const commentDocs = await comments.find({ meal_id })
      .sort({ created_at: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray();

    const userIds = commentDocs.map(c => c.user_id);
    const userDocs = await users.find({ id: { $in: userIds } }).toArray();
    const userMap = new Map(userDocs.map(u => [u.id, u]));

    const results = commentDocs.map(c => {
      const user = userMap.get(c.user_id);
      return {
        id: c.id,
        meal_id: c.meal_id,
        user_id: c.user_id,
        content: c.content,
        created_at: c.created_at,
        updated_at: c.updated_at,
        user: user ? {
          id: user.id,
          email: user.email,
          display_name: user.profile?.display_name || user.email?.split('@')[0] || 'User',
          avatar_url: user.profile?.avatar_url || null,
        } : null,
        can_edit: c.user_id === userId,
      };
    });

    return NextResponse.json({
      comments: results,
      pagination: { page, limit, total, total_pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Get comments error:', error);
    return NextResponse.json({ detail: 'Failed to get comments' }, { status: 500 });
  }
}

// Add comment
export async function POST(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { meal_id, content } = body;

    if (!meal_id || !content?.trim()) {
      return NextResponse.json({ detail: 'meal_id and content required' }, { status: 400 });
    }

    const comments = await getCollection(COLLECTIONS.COMMENTS);
    const meals = await getCollection(COLLECTIONS.MEALS);
    const users = await getCollection(COLLECTIONS.USERS);
    const notifications = await getCollection(COLLECTIONS.NOTIFICATIONS);

    // Check meal exists
    const meal = await meals.findOne({ id: meal_id });
    if (!meal) {
      return NextResponse.json({ detail: 'Meal not found' }, { status: 404 });
    }

    const comment = {
      id: new ObjectId().toString(),
      meal_id,
      user_id: userId,
      content: content.trim(),
      created_at: new Date().toISOString(),
    };

    await comments.insertOne(comment);

    // Update meal comment count
    await meals.updateOne({ id: meal_id }, { $inc: { comments_count: 1 } });

    // Notify meal author
    if (meal.created_by && meal.created_by !== userId) {
      const commenter = await users.findOne({ id: userId });
      await notifications.insertOne({
        id: new ObjectId().toString(),
        user_id: meal.created_by,
        type: 'comment',
        title: 'New Comment!',
        message: `${commenter?.email || 'Someone'} commented on "${meal.name}"`,
        data: { meal_id, comment_id: comment.id },
        read: false,
        created_at: new Date().toISOString(),
      });
    }

    // Notify other commenters (mentions not implemented yet)
    return NextResponse.json({
      ...comment,
      user: {
        id: userId,
        email: '', // Will be filled by frontend
        display_name: '',
        avatar_url: null,
      },
      can_edit: true,
    });
  } catch (error) {
    console.error('Add comment error:', error);
    return NextResponse.json({ detail: 'Failed to add comment' }, { status: 500 });
  }
}

// Update comment
export async function PUT(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { comment_id, content } = body;

    if (!comment_id || !content?.trim()) {
      return NextResponse.json({ detail: 'comment_id and content required' }, { status: 400 });
    }

    const comments = await getCollection(COLLECTIONS.COMMENTS);
    const comment = await comments.findOne({ id: comment_id });

    if (!comment) {
      return NextResponse.json({ detail: 'Comment not found' }, { status: 404 });
    }

    if (comment.user_id !== userId) {
      return NextResponse.json({ detail: 'Cannot edit other users\' comments' }, { status: 403 });
    }

    await comments.updateOne(
      { id: comment_id },
      { $set: { content: content.trim(), updated_at: new Date().toISOString() } }
    );

    return NextResponse.json({ ok: true, content: content.trim() });
  } catch (error) {
    console.error('Update comment error:', error);
    return NextResponse.json({ detail: 'Failed to update comment' }, { status: 500 });
  }
}

// Delete comment
export async function DELETE(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const comment_id = searchParams.get('comment_id');

    if (!comment_id) {
      return NextResponse.json({ detail: 'comment_id required' }, { status: 400 });
    }

    const comments = await getCollection(COLLECTIONS.COMMENTS);
    const meals = await getCollection(COLLECTIONS.MEALS);

    const comment = await comments.findOne({ id: comment_id });
    if (!comment) {
      return NextResponse.json({ detail: 'Comment not found' }, { status: 404 });
    }

    if (comment.user_id !== userId) {
      return NextResponse.json({ detail: 'Cannot delete other users\' comments' }, { status: 403 });
    }

    await comments.deleteOne({ id: comment_id });
    await meals.updateOne({ id: comment.meal_id }, { $inc: { comments_count: -1 } });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Delete comment error:', error);
    return NextResponse.json({ detail: 'Failed to delete comment' }, { status: 500 });
  }
}