'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { api, shoppingListsApi, mealPlansApi } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { ShoppingList, ShoppingItem } from '@/lib/types';
import { getWeekStart, getWeekEnd, formatDate, SHOPPING_CATEGORIES } from '@/lib/constants';
import { generateShoppingListFromMealPlan } from '@/lib/constants';

export function ShoppingListPage() {
  const { user, refresh } = useAuth();
  const { show } = useToast();
  const [list, setList] = useState<ShoppingList | null>(null);
  const [weekStart, setWeekStart] = useState<string>(() => getWeekStart(new Date()));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showAddItem, setShowAddItem] = useState(false);
  const [newItem, setNewItem] = useState({
    name: '',
    quantity: '',
    unit: '',
    category: 'other',
    notes: '',
  });

  useEffect(() => {
    loadList();
  }, [weekStart]);

  const loadList = async () => {
    setLoading(true);
    try {
      const data = await shoppingListsApi.get(weekStart);
      setList(data);
    } catch (error) {
      console.error('Failed to load shopping list:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (list) {
        await shoppingListsApi.update(weekStart, { items: list.items });
      } else {
        await shoppingListsApi.create({ week_start: weekStart, items: [] });
      }
      show('Shopping list saved!', 'success');
    } catch (error: any) {
      show(error?.message || 'Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateFromPlan = async () => {
    try {
      const plan = await mealPlansApi.get(weekStart);
      if (!plan || !plan.meals) {
        show('No meal plan for this week', 'warning');
        return;
      }

      const items = generateShoppingListFromMealPlan(plan);
      const itemsWithIds = items.map(item => ({
        ...item,
        id: crypto.randomUUID(),
        completed: false,
        meal_ids: item.meal_ids || [],
      }));

      setList(prev => prev ? { ...prev, items: itemsWithIds } : {
        week_start: weekStart,
        items: itemsWithIds,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      show('Shopping list generated from meal plan!', 'success');
    } catch (error: any) {
      show(error?.message || 'Failed to generate', 'error');
    }
  };

  const handleAddItem = () => {
    if (!newItem.name.trim()) return;
    
    const item: ShoppingItem = {
      id: crypto.randomUUID(),
      name: newItem.name.trim(),
      quantity: newItem.quantity,
      unit: newItem.unit,
      category: newItem.category,
      completed: false,
      meal_ids: [],
      notes: newItem.notes,
      sort_order: list?.items.length || 0,
    };

    setList(prev => prev ? { 
      ...prev, 
      items: [...prev.items, item] 
    } : {
      week_start: weekStart,
      items: [item],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    setNewItem({ name: '', quantity: '', unit: '', category: 'other', notes: '' });
    setShowAddItem(false);
    show('Item added', 'success');
  };

  const handleToggleItem = (itemId: string) => {
    setList(prev => prev ? {
      ...prev,
      items: prev.items.map(item => 
        item.id === itemId ? { ...item, completed: !item.completed } : item
      )
    } : null);
  };

  const handleDeleteItem = (itemId: string) => {
    setList(prev => prev ? {
      ...prev,
      items: prev.items.filter(item => item.id !== itemId)
    } : null);
  };

  const handleChangeWeek = (delta: number) => {
    const current = new Date(weekStart);
    current.setDate(current.getDate() + delta * 7);
    setWeekStart(current.toISOString().split('T')[0]);
  };

  const getCategoryItems = (category: string) => {
    return list?.items.filter(item => item.category === category) || [];
  };

  const getUncheckedCount = () => {
    return list?.items.filter(item => !item.completed).length || 0;
  };

  const getCheckedCount = () => {
    return list?.items.filter(item => item.completed).length || 0;
  };

  const getWeekLabel = () => {
    const start = new Date(weekStart);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  };

  return (
    <div className="space-y-6 animate-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">Shopping List</h1>
          <p className="text-muted">{getWeekLabel()}</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm" onClick={() => handleChangeWeek(-1)} disabled={loading}>
            ← Prev
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleChangeWeek(1)} disabled={loading}>
            Next →
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setWeekStart(getWeekStart(new Date()))} disabled={loading}>
            This Week
          </Button>
          <Button onClick={handleGenerateFromPlan} disabled={loading} className="gap-2">
            📋 From Meal Plan
          </Button>
          <Button onClick={() => setShowAddItem(true)} className="gap-2">
            + Add Item
          </Button>
          <Button onClick={handleSave} loading={saving} disabled={!list || saving}>
            Save
          </Button>
        </div>
      </div>

      {/* Progress */}
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <span className="font-medium">Progress</span>
          <span className="text-muted">{getCheckedCount()} / {getCheckedCount() + getUncheckedCount()} items</span>
        </div>
        <div className="h-3 bg-surfaceAlt rounded-full overflow-hidden">
          <div 
            className="h-full bg-primary rounded-full transition-all duration-300"
            style={{ width: `${getUncheckedCount() + getCheckedCount() > 0 ? (getCheckedCount() / (getCheckedCount() + getUncheckedCount())) * 100 : 0}%` }}
          />
        </div>
      </div>

      {/* Categories */}
      <div className="space-y-4">
        {SHOPPING_CATEGORIES.map(category => {
          const items = getCategoryItems(category);
          if (items.length === 0) return null;
          
          const uncheckedItems = items.filter(i => !i.completed);
          const checkedItems = items.filter(i => i.completed);
          
          return (
            <div key={category} className="card">
              <h3 className="text-lg font-semibold capitalize mb-3 flex items-center gap-2">
                <span className="text-primary">{category.charAt(0).toUpperCase() + category.slice(1)}</span>
                <span className="text-sm text-muted px-2 py-0.5 bg-surfaceAlt rounded-full">
                  {uncheckedItems.length} pending
                </span>
              </h3>
              
              <div className="space-y-2">
                {/* Unchecked items first */}
                {uncheckedItems.map(item => (
                  <div key={item.id} className="flex items-center gap-3 p-3 bg-surfaceAlt rounded-lg hover:bg-border/50 transition-colors">
                    <input
                      type="checkbox"
                      checked={item.completed}
                      onChange={() => handleToggleItem(item.id)}
                      className="w-5 h-5 text-primary rounded border-border focus:ring-2 focus:ring-primary"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{item.name}</p>
                      <div className="flex items-center gap-2 text-sm text-muted mt-1">
                        {item.quantity && <span>{item.quantity}{item.unit && ` ${item.unit}`}</span>}
                        {item.notes && <span className="truncate">{item.notes}</span>}
                        {item.meal_ids && item.meal_ids.length > 0 && (
                          <span className="text-primary text-xs">{item.meal_ids.length} meal(s)</span>
                        )}
                      </div>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => handleDeleteItem(item.id)} className="text-danger">
                      ✕
                    </Button>
                  </div>
                ))}
                
                {/* Checked items */}
                {checkedItems.length > 0 && (
                  <details className="mt-2">
                    <summary className="text-sm text-muted cursor-pointer p-2 rounded-lg hover:bg-surfaceAlt">
                      Completed ({checkedItems.length})
                    </summary>
                    <div className="space-y-1 pt-2 border-t border-border">
                      {checkedItems.map(item => (
                        <div key={item.id} className="flex items-center gap-3 p-2 opacity-50">
                          <input
                            type="checkbox"
                            checked={item.completed}
                            onChange={() => handleToggleItem(item.id)}
                            className="w-5 h-5 text-primary rounded border-border"
                          />
                          <span className="flex-1 line-through text-sm text-muted">{item.name}</span>
                          {item.quantity && <span className="text-sm text-muted">{item.quantity}{item.unit && ` ${item.unit}`}</span>}
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            </div>
          );
        })}
        
        {list && list.items.length === 0 && (
          <div className="card text-center py-12">
            <p className="text-muted mb-4">Your shopping list is empty</p>
            <Button onClick={() => setShowAddItem(true)} className="gap-2">
              + Add First Item
            </Button>
          </div>
        )}
      </div>

      {/* Add Item Modal */}
      {showAddItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-surface rounded-2xl max-w-md w-full p-6">
            <h2 className="text-xl font-bold mb-4">Add Item</h2>
            <div className="space-y-3">
              <Input
                label="Item Name"
                value={newItem.name}
                onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                placeholder="e.g., Chicken breast"
                autoFocus
              />
              <div className="grid grid-cols-3 gap-2">
                <Input
                  label="Quantity"
                  value={newItem.quantity}
                  onChange={(e) => setNewItem({ ...newItem, quantity: e.target.value })}
                  placeholder="2"
                  type="number"
                  step="0.1"
                />
                <Input
                  label="Unit"
                  value={newItem.unit}
                  onChange={(e) => setNewItem({ ...newItem, unit: e.target.value })}
                  placeholder="lb, kg, pcs"
                />
                <Input
                  label="Category"
                  value={newItem.category}
                  onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
                  placeholder="meat"
                />
              </div>
              <Input
                label="Notes (optional)"
                value={newItem.notes}
                onChange={(e) => setNewItem({ ...newItem, notes: e.target.value })}
                placeholder="e.g., Organic, skinless"
              />
              <div className="flex gap-2 pt-2">
                <Button variant="secondary" onClick={() => setShowAddItem(false)} className="flex-1">
                  Cancel
                </Button>
                <Button onClick={handleAddItem} className="flex-1">
                  Add
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}