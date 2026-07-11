import { MongoClient, Db, Collection } from 'mongodb';

const MONGODB_URI = process.env.MONGODB_URI!;
const DB_NAME = process.env.MONGODB_DB || 'mealplanner';

if (!MONGODB_URI) {
  throw new Error('Please define the MONGODB_URI environment variable');
}

let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;

export async function connectToDatabase(): Promise<{ client: MongoClient; db: Db }> {
  if (cachedClient && cachedDb) {
    return { client: cachedClient, db: cachedDb };
  }

  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  const db = client.db(DB_NAME);

  cachedClient = client;
  cachedDb = db;

  return { client, db };
}

export async function getCollection<T>(name: string): Promise<Collection<T>> {
  const { db } = await connectToDatabase();
  return db.collection<T>(name);
}

// Collection names
export const COLLECTIONS = {
  USERS: 'users',
  MEALS: 'meals',
  LOGS: 'logs',
} as const;

// Indexes
export async function createIndexes() {
  const { db } = await connectToDatabase();
  
  await db.collection(COLLECTIONS.USERS).createIndex({ email: 1 }, { unique: true });
  await db.collection(COLLECTIONS.USERS).createIndex({ id: 1 }, { unique: true });
  
  await db.collection(COLLECTIONS.MEALS).createIndex({ id: 1 }, { unique: true });
  await db.collection(COLLECTIONS.MEALS).createIndex({ name: 'text' });
  
  await db.collection(COLLECTIONS.LOGS).createIndex({ user_id: 1, date: 1 }, { unique: true });
  await db.collection(COLLECTIONS.LOGS).createIndex({ user_id: 1 });
}