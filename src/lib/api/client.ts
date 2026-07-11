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

  // For browser, cookies are automatically sent with credentials: 'include'
  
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

// Auth convenience functions
export const authApi = {
  login: (email: string, password: string) =>
    api<{ access_token: string; token_type: string }>('/auth/login', {
      method: 'POST',
      body: { email, password },
    }),
  register: (email: string, password: string) =>
    api<{ access_token: string; token_type: string }>('/auth/register', {
      method: 'POST',
      body: { email, password },
    }),
  logout: () => api('/auth/logout', { method: 'POST' }),
  me: () => api('/users/me'),
  updateProfile: (profile: any) =>
    api('/users/me/profile', { method: 'PUT', body: profile }),
};

// Meals
export const mealsApi = {
  list: (q?: string) => api<any[]>(`/meals${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  create: (meal: any) => api('/meals', { method: 'POST', body: meal }),
  update: (id: string, meal: any) => api(`/meals/${id}`, { method: 'PUT', body: meal }),
  delete: (id: string) => api(`/meals/${id}`, { method: 'DELETE' }),
  random: (keywords: any, excludeIds: string[] = []) =>
    api('/meals/random', { method: 'POST', body: { keywords, exclude_ids: excludeIds } }),
};

// Logs
export const logsApi = {
  today: () => api('/logs/today'),
  add: (mealId: string) => api('/logs/add', { method: 'POST', body: { meal_id: mealId } }),
  clear: () => api('/logs/clear', { method: 'DELETE' }),
  deleteEntry: (entryId: string) => api(`/logs/entry/${entryId}`, { method: 'DELETE' }),
};

// Keywords
export const keywordsApi = {
  get: () => api('/keywords'),
};

// Admin / Spoonacular
export const spoonacularApi = {
  search: (query: string = 'thai', number: number = 10) =>
    api(`/spoonacular/search?query=${encodeURIComponent(query)}&number=${number}`),
  import: (results: any[]) => api('/spoonacular/import', { method: 'POST', body: { results } }),
};