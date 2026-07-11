const API_BASE = process.env.NEXT_PUBLIC_API_BASE || '/api';

interface RequestOptions extends RequestInit {
  auth?: boolean;
}

export async function api<T = any>(path: string, options: RequestOptions = {}): Promise<T> {
  const { auth = true, ...fetchOptions } = options;
  
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...fetchOptions.headers,
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...fetchOptions,
    headers,
    credentials: 'include',
  });

  const text = await response.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { detail: text };
  }

  if (!response.ok) {
    const message = json?.detail || `Request failed (${response.status})`;
    throw new Error(typeof message === 'string' ? message : JSON.stringify(message));
  }

  return json as T;
}

// Auth API
export const authApi = {
  login: (email: string, password: string) => 
    api<{ access_token: string; token_type: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      auth: false,
    }),
  
  register: (email: string, password: string) => 
    api<{ access_token: string; token_type: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      auth: false,
    }),
  
  logout: () => 
    api('/auth/logout', { method: 'POST' }),
  
  me: () => 
    api('/users/me'),
  
  updateProfile: (profile: any) => 
    api('/users/me/profile', { method: 'PUT', body: JSON.stringify(profile) }),
};

// Meals API
export const mealsApi = {
  list: (q?: string) => 
    api<any[]>(`/meals${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  
  get: (id: string) => 
    api(`/meals/${id}`),
  
  create: (meal: any) => 
    api('/meals', { method: 'POST', body: JSON.stringify(meal) }),
  
  update: (id: string, meal: any) => 
    api(`/meals/${id}`, { method: 'PUT', body: JSON.stringify(meal) }),
  
  delete: (id: string) => 
    api(`/meals/${id}`, { method: 'DELETE' }),
  
  random: (keywords: any, excludeIds: string[] = []) => 
    api('/meals/random', { method: 'POST', body: JSON.stringify({ keywords, exclude_ids: excludeIds }) }),
};

// Logs API
export const logsApi = {
  today: () => 
    api('/logs/today'),
  
  add: (mealId: string) => 
    api('/logs/add', { method: 'POST', body: JSON.stringify({ meal_id: mealId }) }),
  
  clear: () => 
    api('/logs/clear', { method: 'DELETE' }),
  
  deleteEntry: (entryId: string) => 
    api(`/logs/entry/${entryId}`, { method: 'DELETE' }),
};

// Keywords API
export const keywordsApi = {
  get: () => 
    api('/keywords'),
};

// Meal Plans API
export const mealPlansApi = {
  get: (weekStart: string) => 
    api(`/meal-plans?week_start=${weekStart}`),
  
  create: (data: any) => 
    api('/meal-plans', { method: 'POST', body: JSON.stringify(data) }),
  
  update: (weekStart: string, meals: any) => 
    api('/meal-plans', { method: 'PUT', body: JSON.stringify({ week_start: weekStart, meals }) }),
  
  delete: (weekStart: string) => 
    api(`/meal-plans?week_start=${weekStart}`, { method: 'DELETE' }),
};

// Shopping Lists API
export const shoppingListsApi = {
  get: (weekStart: string) => 
    api(`/shopping-lists?week_start=${weekStart}`),
  
  create: (data: any) => 
    api('/shopping-lists', { method: 'POST', body: JSON.stringify(data) }),
  
  update: (weekStart: string, data: any) => 
    api('/shopping-lists', { method: 'PUT', body: JSON.stringify({ week_start: weekStart, ...data }) }),
  
  delete: (weekStart: string) => 
    api(`/shopping-lists?week_start=${weekStart}`, { method: 'DELETE' }),
};

// Water API
export const waterApi = {
  get: (date?: string, range?: string) => {
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    if (range) params.set('range', range);
    return api(`/water?${params.toString()}`);
  },
  
  add: (amount_ml: number, date?: string) => 
    api('/water', { method: 'POST', body: JSON.stringify({ amount_ml, date }) }),
  
  update: (amount_ml: number, date: string) => 
    api('/water', { method: 'PUT', body: JSON.stringify({ amount_ml, date }) }),
  
  delete: (date: string, entryId?: string) => {
    const params = new URLSearchParams();
    params.set('date', date);
    if (entryId) params.set('entry_id', entryId);
    return api(`/water?${params.toString()}`, { method: 'DELETE' });
  },
};

// Weight API
export const weightApi = {
  get: (range?: string, startDate?: string, endDate?: string) => {
    const params = new URLSearchParams();
    if (range) params.set('range', range);
    if (startDate) params.set('start_date', startDate);
    if (endDate) params.set('end_date', endDate);
    return api(`/weight?${params.toString()}`);
  },
  
  add: (data: { date: string; weight_kg: number; body_fat_pct?: number; notes?: string }) => 
    api('/weight', { method: 'POST', body: JSON.stringify(data) }),
  
  delete: (entryId?: string, date?: string) => {
    const params = new URLSearchParams();
    if (entryId) params.set('entry_id', entryId);
    if (date) params.set('date', date);
    return api(`/weight?${params.toString()}`, { method: 'DELETE' });
  },
};

// Barcode API
export const barcodeApi = {
  get: (barcode: string) => 
    api(`/barcode?barcode=${encodeURIComponent(barcode)}`),
  
  add: (data: any) => 
    api('/barcode', { method: 'POST', body: JSON.stringify(data) }),
};

// Social API
export const socialApi = {
  follow: (targetUserId: string, action: 'follow' | 'unfollow') => 
    api('/social/follows', { method: 'POST', body: JSON.stringify({ target_user_id: targetUserId, action }) }),
  
  getFollows: (userId: string, type: 'followers' | 'following', page = 1, limit = 20) => 
    api(`/social/follows?user_id=${userId}&type=${type}&page=${page}&limit=${limit}`),
  
  searchUsers: (query: string) => 
    api(`/social/users?q=${encodeURIComponent(query)}`),
  
  getFeed: () => 
    api('/social/feed'),
  
  likeMeal: (mealId: string, action: 'like' | 'unlike') => 
    api('/social/likes', { method: 'POST', body: JSON.stringify({ meal_id: mealId, action }) }),
  
  saveMeal: (mealId: string, action: 'save' | 'unsave') => 
    api('/social/saves', { method: 'POST', body: JSON.stringify({ meal_id: mealId, action }) }),
  
  getComments: (mealId: string, page = 1, limit = 20) => 
    api(`/social/comments?meal_id=${mealId}&page=${page}&limit=${limit}`),
  
  addComment: (mealId: string, content: string) => 
    api('/social/comments', { method: 'POST', body: JSON.stringify({ meal_id: mealId, content }) }),
  
  updateComment: (commentId: string, content: string) => 
    api('/social/comments', { method: 'PUT', body: JSON.stringify({ comment_id: commentId, content }) }),
  
  deleteComment: (commentId: string) => 
    api(`/social/comments?comment_id=${commentId}`, { method: 'DELETE' }),
};

// Notifications API
export const notificationsApi = {
  get: (unreadOnly = false, page = 1, limit = 20) => 
    api(`/notifications?unread=${unreadOnly}&page=${page}&limit=${limit}`),
  
  markRead: (notificationIds: string[], readAll = false) => 
    api('/notifications', { method: 'PATCH', body: JSON.stringify({ notification_ids: notificationIds, read_all: readAll }) }),
  
  delete: (notificationId?: string, allRead = false) => {
    const params = new URLSearchParams();
    if (notificationId) params.set('notification_id', notificationId);
    if (allRead) params.set('all_read', 'true');
    return api(`/notifications?${params.toString()}`, { method: 'DELETE' });
  },
};

// Achievements API
export const achievementsApi = {
  get: () => 
    api('/achievements'),
  
  check: (trigger?: string) => 
    api('/achievements', { method: 'POST', body: JSON.stringify({ trigger }) }),
};

// Push API
export const pushApi = {
  getVapidKey: () => 
    api('/push'),
  
  subscribe: (endpoint: string, keys: { p256dh: string; auth: string }) => 
    api('/push', { method: 'POST', body: JSON.stringify({ endpoint, keys }) }),
  
  unsubscribe: (endpoint: string) => 
    api('/push', { method: 'DELETE', body: JSON.stringify({ endpoint }) }),
};

// Spoonacular API
export const spoonacularApi = {
  search: (query = 'thai', number = 10) => 
    api(`/spoonacular/search?query=${encodeURIComponent(query)}&number=${number}`),
  
  import: (results: any[]) => 
    api('/spoonacular/import', { method: 'POST', body: JSON.stringify({ results }) }),
};

// Export API
export const exportApi = {
  export: (options: {
    format: 'json' | 'csv' | 'pdf';
    date_range: { start: string; end: string };
    include: {
      meals: boolean;
      logs: boolean;
      water: boolean;
      weight: boolean;
      meal_plans: boolean;
      shopping_lists: boolean;
    };
  }) => 
    api('/export', { method: 'POST', body: JSON.stringify(options) }),
};

// Spoonacular API (legacy endpoint)
export const spoonacularApiLegacy = {
  search: (query = 'thai', number = 10) => 
    api(`/spoonacular/search?query=${encodeURIComponent(query)}&number=${number}`),
  
  import: (results: any[]) => 
    api('/spoonacular/import', { method: 'POST', body: JSON.stringify({ results }) }),
};

// Nutrition API
export const nutritionApi = {
  get: (start: string, end: string) => 
    api(`/nutrition?start=${start}&end=${end}`),
};