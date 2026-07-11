'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { api, socialApi } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';

interface FeedItem {
  id: string;
  user_id: string;
  user_name: string;
  user_avatar?: string;
  type: 'meal_log' | 'meal_plan' | 'recipe' | 'weight_update' | 'achievement';
  content: any;
  created_at: string;
  likes_count: number;
  comments_count: number;
  is_liked: boolean;
  is_following?: boolean;
}

interface User {
  id: string;
  email: string;
  profile: any;
  is_admin: boolean;
  followers_count?: number;
  following_count?: number;
  is_following?: boolean;
}

export default function SocialPage() {
  const { user } = useAuth();
  const { show } = useToast();
  const [tab, setTab] = useState<'feed' | 'discover' | 'following' | 'followers'>('feed');
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    loadData();
  }, [tab, searchQuery, page]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (tab === 'feed') {
        const data = await api<{ items: FeedItem[] }>('/api/social/feed');
        setFeed(data.items);
      } else if (tab === 'discover') {
        const data = await socialApi.searchUsers(searchQuery);
        setUsers(data.users);
      } else if (tab === 'following') {
        const data = await socialApi.getFollows(user?.id || '', 'following');
        setUsers(data.users);
      } else if (tab === 'followers') {
        const data = await socialApi.getFollows(user?.id || '', 'followers');
        setUsers(data.users);
      }
    } catch (error) {
      console.error('Load social error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFollow = async (targetUserId: string, action: 'follow' | 'unfollow') => {
    try {
      await api('/api/social/follows', {
        method: 'POST',
        body: JSON.stringify({ target_user_id, action }),
      });
      show(action === 'follow' ? 'Following!' : 'Unfollowed', 'success');
      loadData();
    } catch (error: any) {
      show(error?.message || 'Failed', 'error');
    }
  };

  const handleLike = async (feedItem: FeedItem) => {
    if (!feedItem.content.meal_id) return;
    try {
      await api('/api/social/likes', {
        method: 'POST',
        body: JSON.stringify({ meal_id: feedItem.content.meal_id, action: feedItem.is_liked ? 'unlike' : 'like' }),
      });
      setFeed(prev => prev.map(item => 
        item.id === feedItem.id 
          ? { ...item, is_liked: !item.is_liked, likes_count: feedItem.is_liked ? item.likes_count - 1 : item.likes_count + 1 }
          : item
      ));
    } catch (error) {
      show('Failed to like', 'error');
    }
  };

  const tabs = [
    { id: 'feed', label: 'Feed', icon: '🏠' },
    { id: 'discover', label: 'Discover', icon: '🔍' },
    { id: 'following', label: 'Following', icon: '👥' },
    { id: 'followers', label: 'Followers', icon: '👤' },
  ];

  return (
    <div className="space-y-6 animate-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text">Community</h1>
          <p className="text-muted">Connect with other food lovers</p>
        </div>
        {tab === 'discover' && (
          <Input
            value={searchQuery}
            onChange={e => { setSearchQuery(e.target.value); setPage(1); }}
            placeholder="Search users..."
            className="w-64"
          />
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-surfaceAlt p-1 rounded-xl">
        {tabs.map(t => (
          <Button
            key={t.id}
            variant={tab === t.id ? 'primary' : 'ghost'}
            size="sm"
            className="flex-1 gap-2"
            onClick={() => { setTab(t.id as any); setPage(1); }}
          >
            <span>{t.icon}</span>
            <span>{t.label}</span>
          </Button>
        ))}
      </div>

      {loading && (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-24 bg-surfaceAlt rounded-xl"></div>
          ))}
        </div>
      )}

      {tab === 'feed' && !loading && (
        <div className="space-y-4">
          {feed.length === 0 ? (
            <div className="card text-center py-12">
              <div className="text-4xl mb-3">🍽️</div>
              <h3 className="text-xl font-bold mb-2">Your feed is empty</h3>
              <p className="text-muted mb-4">Follow some users or log meals to see activity here</p>
              <Button onClick={() => setTab('discover')}>Discover People</Button>
            </div>
          ) : (
            feed.map(item => (
              <FeedItem 
                key={item.id} 
                item={item} 
                currentUserId={user?.id}
                onLike={handleLike}
                onFollow={handleFollow}
              />
            ))
          )}
        </div>
      )}

      {(tab === 'discover' || tab === 'following' || tab === 'followers') && !loading && (
        <div className="space-y-3">
          {users.length === 0 ? (
            <div className="card text-center py-12">
              <div className="text-4xl mb-3">🔍</div>
              <h3 className="text-xl font-bold mb-2">No users found</h3>
              <p className="text-muted">Try a different search or check back later</p>
            </div>
          ) : (
            users.map(u => (
              <UserCard 
                key={u.id} 
                user={u} 
                currentUserId={user?.id}
                onFollow={handleFollow}
              />
            ))
          )}
          {users.length > 0 && (
            <div className="flex justify-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => setPage(p => p - 1)} disabled={page <= 1}>
                Previous
              </Button>
              <span className="flex items-center px-4 text-muted">Page {page}</span>
              <Button variant="secondary" size="sm" onClick={() => setPage(p => p + 1)}>
                Next
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function FeedItem({ item, currentUserId, onLike, onFollow }: { 
  item: FeedItem; 
  currentUserId: string | undefined;
  onLike: (item: FeedItem) => void;
  onFollow: (userId: string, action: 'follow' | 'unfollow') => void;
}) {
  const isOwn = item.user_id === currentUserId;
  const timeAgo = getTimeAgo(item.created_at);

  const renderContent = () => {
    switch (item.type) {
      case 'meal_log':
        return (
          <div className="flex gap-3">
            {item.content.meal_image && (
              <img src={item.content.meal_image} alt={item.content.meal_name} className="w-16 h-16 rounded-lg object-cover" />
            )}
            <div className="flex-1">
              <p className="font-medium">{item.content.meal_name}</p>
              <p className="text-sm text-muted">{item.content.calories} kcal</p>
            </div>
          </div>
        );
      case 'recipe':
        return (
          <div className="p-3 bg-surfaceAlt rounded-lg">
            <p className="font-medium">🍳 Shared a recipe: {item.content.meal_name}</p>
            <p className="text-sm text-muted">{item.content.description}</p>
          </div>
        );
      case 'meal_plan':
        return (
          <div className="p-3 bg-surfaceAlt rounded-lg">
            <p className="font-medium">📅 Created a meal plan for {item.content.week_start}</p>
            <p className="text-sm text-muted">{item.content.meals_count} meals planned</p>
          </div>
        );
      case 'weight_update':
        return (
          <div className="p-3 bg-surfaceAlt rounded-lg">
            <p className="font-medium">⚖️ Weight update: {item.content.weight_kg} kg</p>
            {item.content.change && (
              <p className={`text-sm ${item.content.change > 0 ? 'text-danger' : 'text-success'}`}>
                {item.content.change > 0 ? '+' : ''}{item.content.change} kg this week
              </p>
            )}
          </div>
        );
      case 'achievement':
        return (
          <div className="p-3 bg-gradient-to-r from-yellow-400 to-orange-500 rounded-lg text-white">
            <p className="font-medium">{item.content.icon} Achievement Unlocked: {item.content.title}</p>
            <p className="text-sm opacity-90">{item.content.description}</p>
          </div>
        );
      default:
        return <div>Activity</div>;
    }
  };

  return (
    <article className="card p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3 flex-1">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
            {item.user_name.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-medium">{item.user_name}</span>
              {item.is_following && <Chip variant="ghost" className="text-xs">Following</Chip>}
              {!isOwn && !item.is_following && (
                <Button variant="ghost" size="sm" onClick={() => onFollow(item.user_id, 'follow')}>
                  Follow
                </Button>
              )}
            </div>
            <p className="text-xs text-muted">{timeAgo}</p>
          </div>
        </div>
        {isOwn && (
          <Button variant="ghost" size="sm">⋮</Button>
        )}
      </div>

      {renderContent()}

      <div className="flex items-center gap-4 mt-4 pt-4 border-t border-border">
        <Button 
          variant={item.is_liked ? 'secondary' : 'ghost'} 
          size="sm" 
          className={item.is_liked ? 'text-danger' : ''}
          onClick={() => onLike(item)}
        >
          ❤️ {item.likes_count}
        </Button>
        <Button variant="ghost" size="sm">
          💬 {item.comments_count}
        </Button>
        <Button variant="ghost" size="sm">
          🔗 Share
        </Button>
      </div>
    </article>
  );
}

function UserCard({ user, currentUserId, onFollow }: { 
  user: User; 
  currentUserId: string | undefined;
  onFollow: (userId: string, action: 'follow' | 'unfollow') => void;
}) {
  const isOwn = user.id === currentUserId;
  const isFollowing = user.is_following;

  return (
    <article className="card p-4 flex items-center gap-4">
      <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
        {user.email.charAt(0).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium truncate">{user.profile?.display_name || user.email.split('@')[0]}</span>
          {user.is_admin && <Chip variant="primary" className="text-xs">Admin</Chip>}
        </div>
        <p className="text-sm text-muted">
          {user.followers_count || 0} followers · {user.following_count || 0} following
        </p>
      </div>
      {isOwn ? (
        <Chip variant="ghost">You</Chip>
      ) : isFollowing ? (
        <Button variant="ghost" size="sm" onClick={() => onFollow(user.id, 'unfollow')}>
          Following
        </Button>
      ) : (
        <Button size="sm" onClick={() => onFollow(user.id, 'follow')}>
          Follow
        </Button>
      )}
    </article>
  );
}

function getTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}