import { SignJWT, jwtVerify, JWTPayload } from 'jose';
import { hash, verify } from '@node-rs/bcrypt';
import { cookies } from 'next/headers';

const JWT_SECRET = process.env.JWT_SECRET!;
const JWT_ALGORITHM = 'HS256';
const ACCESS_TOKEN_EXPIRE_MINUTES = parseInt(process.env.ACCESS_TOKEN_EXPIRE_MINUTES || '10080', 10); // 7 days
const ADMIN_EMAIL = process.env.ADMIN_EMAIL?.toLowerCase() || '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';

if (!JWT_SECRET) {
  throw new Error('Please define the JWT_SECRET environment variable');
}

const secretKey = new TextEncoder().encode(JWT_SECRET);

export interface TokenPayload extends JWTPayload {
  sub: string;
  email: string;
  is_admin: boolean;
}

export async function hashPassword(password: string): Promise<string> {
  return hash(password, 12);
}

export async function verifyPassword(password: string, hashed: string): Promise<boolean> {
  return verify(password, hashed);
}

export async function createToken(userId: string, email: string, isAdmin: boolean): Promise<string> {
  return new SignJWT({ sub: userId, email, is_admin: isAdmin })
    .setProtectedHeader({ alg: JWT_ALGORITHM })
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_EXPIRE_MINUTES}m`)
    .sign(secretKey);
}

export async function verifyToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey);
    return payload as unknown as TokenPayload;
  } catch {
    return null;
  }
}

export async function getTokenFromCookies(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get('mr_token')?.value || null;
}

export async function setTokenCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set('mr_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7, // 7 days
    path: '/',
  });
}

export async function clearTokenCookie() {
  const cookieStore = await cookies();
  cookieStore.delete('mr_token');
}

export function isAdminEmail(email: string): boolean {
  return email.toLowerCase() === ADMIN_EMAIL;
}

export function verifyAdminCredentials(email: string, password: string): boolean {
  return email.toLowerCase() === ADMIN_EMAIL && password === ADMIN_PASSWORD;
}

export const ACCESS_TOKEN_EXPIRE_MINUTES_CONFIG = ACCESS_TOKEN_EXPIRE_MINUTES;