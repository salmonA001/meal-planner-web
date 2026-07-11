import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { hashPassword, createToken, setTokenCookie, verifyAdminCredentials } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { RegisterInput } from '@/lib/types';
import { Profile } from '@/lib/constants';
import { ObjectId } from 'mongodb';

export async function POST(request: NextRequest) {
  try {
    const body: RegisterInput = await request.json();
    const { email, password } = body;
    
    if (!email || !password) {
      return NextResponse.json({ detail: 'Email and password required' }, { status: 400 });
    }
    
    if (password.length < 6) {
      return NextResponse.json({ detail: 'Password must be at least 6 characters' }, { status: 400 });
    }

    const users = await getCollection(COLLECTIONS.USERS);
    const existing = await users.findOne({ email: email.toLowerCase() });
    if (existing) {
      return NextResponse.json({ detail: 'Email already registered' }, { status: 400 });
    }

    const userId = new ObjectId().toString();
    const hashedPassword = await hashPassword(password);
    const isAdmin = verifyAdminCredentials(email, password);

    const defaultProfile: Profile = {
      dietary_preferences: [],
      allergies: [],
      purpose: 'random',
    };

    const doc = {
      id: userId,
      email: email.toLowerCase(),
      hashed_password: hashedPassword,
      is_admin: isAdmin,
      profile: defaultProfile,
      created_at: new Date().toISOString(),
    };

    await users.insertOne(doc);
    
    const token = await createToken(userId, email.toLowerCase(), isAdmin);
    await setTokenCookie(token);

    return NextResponse.json({ access_token: token, token_type: 'bearer' });
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json({ detail: 'Registration failed' }, { status: 500 });
  }
}