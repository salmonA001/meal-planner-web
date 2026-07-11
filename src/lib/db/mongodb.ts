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
  MEAL_PLANS: 'meal_plans',
  SHOPPING_LISTS: 'shopping_lists',
  WATER_LOGS: 'water_logs',
  WEIGHT_LOGS: 'weight_logs',
  FOLLOWS: 'follows',
  LIKES: 'likes',
  SAVES: 'saves',
  COMMENTS: 'comments',
  NOTIFICATIONS: 'notifications',
  ACHIEVEMENTS: 'achievements',
  PUSH_SUBSCRIPTIONS: 'push_subscriptions',
  BARCODE_CACHE: 'barcode_cache',
} as const;

// Indexes
export async function createIndexes() {
  const { db } = await connectToDatabase();
  
  // Users
  await db.collection(COLLECTIONS.USERS).createIndex({ email: 1 }, { unique: true });
  await db.collection(COLLECTIONS.USERS).createIndex({ id: 1 }, { unique: true });
  
  // Meals
  await db.collection(COLLECTIONS.MEALS).createIndex({ id: 1 }, { unique: true });
  await db.collection(COLLECTIONS.MEALS).createIndex({ name: 'text', description: 'text' });
  await db.collection(COLLECTIONS.MEALS).createIndex({ dietary_tags: 1 });
  await db.collection(COLLECTIONS.MEALS).createIndex({ meal_types: 1 });
  await db.collection(COLLECTIONS.MEALS).createIndex({ low_fat: 1 });
  await db.collection(COLLECTIONS.MEALS).createIndex({ created_by: 1 });
  
  // Logs
  await db.collection(COLLECTIONS.LOGS).createIndex({ user_id: 1, date: 1 }, { unique: true });
  await db.collection(COLLECTIONS.LOGS).createIndex({ user_id: 1 });
  
  // Meal Plans
  await db.collection(COLLECTIONS.MEAL_PLANS).createIndex({ user_id: 1, week_start: 1 }, { unique: true });
  await db.collection(COLLECTIONS.MEAL_PLANS).createIndex({ user_id: 1 });
  
  // Shopping Lists
  await db.collection(COLLECTIONS.SHOPPING_LISTS).createIndex({ user_id: 1, week_start: 1 }, { unique: true });
  await db.collection(COLLECTIONS.SHOPPING_LISTS).createIndex({ user_id: 1 });
  
  // Water Logs
  await db.collection(COLLECTIONS.WATER_LOGS).createIndex({ user_id: 1, date: 1 }, { unique: true });
  await db.collection(COLLECTIONS.WATER_LOGS).createIndex({ user_id: 1 });
  
  // Weight Logs
  await db.collection(COLLECTIONS.WEIGHT_LOGS).createIndex({ user_id: 1, date: 1 }, { unique: true });
  await db.collection(COLLECTIONS.WEIGHT_LOGS).createIndex({ user_id: 1 });
  
  // Follows
  await db.collection(COLLECTIONS.FOLLOWS).createIndex({ follower_id: 1, following_id: 1 }, { unique: true });
  await db.collection(COLLECTIONS.FOLLOWS).createIndex({ follower_id: 1 });
  await db.collection(COLLECTIONS.FOLLOWS).createIndex({ following_id: 1 });
  
  // Likes
  await db.collection(COLLECTIONS.LIKES).createIndex({ user_id: 1, meal_id: 1 }, { unique: true });
  await db.collection(COLLECTIONS.LIKES).createIndex({ user_id: 1 });
  await db.collection(COLLECTIONS.LIKES).createIndex({ meal_id: 1 });
  
  // Saves
  await db.collection(COLLECTIONS.SAVES).createIndex({ user_id: 1, meal_id: 1 }, { unique: true });
  await db.collection(COLLECTIONS.SAVES).createIndex({ user_id: 1 });
  await db.collection(COLLECTIONS.SAVES).createIndex({ meal_id: 1 });
  
  // Comments
  await db.collection(COLLECTIONS.COMMENTS).createIndex({ meal_id: 1 });
  await db.collection(COLLECTIONS.COMMENTS).createIndex({ user_id: 1 });
  await db.collection(COLLECTIONS.COMMENTS).createIndex({ created_at: -1 });
  
  // Notifications
  await db.collection(COLLECTIONS.NOTIFICATIONS).createIndex({ user_id: 1, read: 1, created_at: -1 });
  await db.collection(COLLECTIONS.NOTIFICATIONS).createIndex({ user_id: 1, created_at: -1 });
  
  // Achievements
  await db.collection(COLLECTIONS.ACHIEVEMENTS).createIndex({ user_id: 1, type: 1 }, { unique: true });
  await db.collection(COLLECTIONS.ACHIEVEMENTS).createIndex({ user_id: 1 });
  
  // Push Subscriptions
  await db.collection(COLLECTIONS.PUSH_SUBSCRIPTIONS).createIndex({ user_id: 1 });
  await db.collection(COLLECTIONS.PUSH_SUBSCRIPTIONS).createIndex({ endpoint: 1 }, { unique: true });
  
  // Barcode Cache
  await db.collection(COLLECTIONS.BARCODE_CACHE).createIndex({ barcode: 1 }, { unique: true });
  await db.collection(COLLECTIONS.BARCODE_CACHE).createIndex({ created_at: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 }); // 30 days TTL
}