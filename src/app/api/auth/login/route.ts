import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyPassword, createToken, setTokenCookie } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { User } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;
    
    if (!email || !password) {
      return NextResponse.json({ detail: 'Email and password required' }, { status: 400 });
    }

    const users = await getCollection<User>(COLLECTIONS.USERS);
    const user = await users.findOne({ email: email.toLowerCase() });
    
    if (!user || !(await verifyPassword(password, user.hashed_password))) {
      return NextResponse.json({ detail: 'Incorrect email or password' }, { status: 401 });
    }

    const token = await createToken(user.id, user.email, user.is_admin || false);
    await setTokenCookie(token);

    return NextResponse.json({ access_token: token, token_type: 'bearer' });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ detail: 'Login failed' }, { status: 500 });
  }
}