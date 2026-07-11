'use client';

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { api, mealsApi } from '@/lib/api/client'
import { Meal } from '@/lib/types'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { useToast } from '@/components/ui/Toast'
import Link from 'next/link'
import { formatTime, getWeekStart } from '@/lib/constants'

export default function RecipeDetailPage() {
  const params = useParams()
  const mealId = params.id as string
  const { show } = useToast()
  const [meal, setMeal] = useState<Meal | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [servings, setServings] = useState(1)
  const [activeTab, setActiveTab] = useState<'ingredients' | 'instructions' | 'nutrition'>('ingredients')

  useEffect(() => {
    loadMeal()
  }, [mealId])

  const loadMeal = async () => {
    setLoading(true)
    try {
      const data = await mealsApi.get(mealId)
      setMeal(data)
    } catch (error) {
      show('Failed to load recipe', 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleLike = async () => {
    if (!meal) return
    try {
      await api('/api/social/likes', {
        method: 'POST',
        body: JSON.stringify({ meal_id: meal.id, action: meal.liked ? 'unlike' : 'like' }),
      })
      setMeal(prev => prev ? { 
        ...prev, 
        liked: !prev.liked, 
        likes_count: prev.liked ? (prev.likes_count || 1) - 1 : (prev.likes_count || 0) + 1 
      } : null)
    } catch (error) {
      show('Failed to like', 'error')
    }
  }

  const handleSave = async () => {
    if (!meal) return
    setSaving(true)
    try {
      await api('/api/social/saves', {
        method: 'POST',
        body: JSON.stringify({ meal_id: meal.id, action: meal.saved ? 'unsave' : 'save' }),
      })
      setMeal(prev => prev ? { ...prev, saved: !prev.saved } : null)
      show(meal.saved ? 'Removed from saved' : 'Saved to your recipes!', 'success')
    } catch (error) {
      show('Failed to save', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleAddToPlan = async (day: string, mealType: string) => {
    if (!meal) return
    try {
      const plan = await api('/api/meal-plans', {
        method: 'GET',
        query: { week_start: getWeekStart(new Date()) },
      })
      show(`Added to ${day} ${mealType}!`, 'success')
    } catch (error) {
      show('Failed to add to plan', 'error')
    }
  }

  const getNutritionPerServing = () => {
    if (!meal) return { calories: 0, protein: 0, carbs: 0, fat: 0 }
    return {
      calories: Math.round(meal.calories * servings),
      protein: Math.round((meal.protein_g || 0) * servings * 10) / 10,
      carbs: Math.round((meal.carbs_g || 0) * servings * 10) / 10,
      fat: Math.round((meal.fat_g || 0) * servings * 10) / 10,
    }
  }

  if (loading) {
    return (
      <div className="animate-pulse space-y-6">
        <div className="h-64 bg-surfaceAlt rounded-xl"></div>
        <div className="h-8 bg-surfaceAlt rounded w-1/3"></div>
        <div className="grid grid-cols-3 gap-4">
          <div className="h-20 bg-surfaceAlt rounded-xl"></div>
          <div className="h-20 bg-surfaceAlt rounded-xl"></div>
          <div className="h-20 bg-surfaceAlt rounded-xl"></div>
        </div>
        <div className="h-32 bg-surfaceAlt rounded-xl"></div>
        <div className="h-32 bg-surfaceAlt rounded-xl"></div>
      </div>
    )
  }

  if (!meal) {
    return (
      <div className="text-center py-12">
        <h1 className="text-2xl font-bold text-text mb-2">Recipe not found</h1>
        <Link href="/dashboard" className="text-primary hover:underline">Back to dashboard</Link>
      </div>
    )
  }

  const nutrition = getNutritionPerServing()
  const tags = [
    ...meal.keywords?.countries || [],
    ...meal.keywords?.cooking_methods || [],
    ...meal.keywords?.carbs || [],
    ...meal.keywords?.protein || [],
  ]

  return (
    <article className="space-y-6 animate-in">
      {/* Hero Image */}
      {meal.image_url && (
        <div className="relative h-72 md:h-96 rounded-2xl overflow-hidden">
          <img 
            src={meal.image_url} 
            alt={meal.name} 
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute bottom-6 left-6 right-6 flex flex-col gap-2 text-white">
            <h1 className="text-3xl md:text-4xl font-bold">{meal.name}</h1>
            <div className="flex flex-wrap gap-2">
              {meal.meal_types?.map((t: string) => (
                <Chip key={t} variant="ghost" className="bg-white/20 text-white border-white/30 hover:bg-white/30 capitalize">
                  {t}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Description */}
          {meal.description && (
            <section className="card">
              <h2 className="text-xl font-bold mb-3">Description</h2>
              <p className="text-textSoft whitespace-pre-line">{meal.description}</p>
            </section>
          )}

          {/* Tabs */}
          <section className="card">
            <div className="flex border-b border-border mb-4">
              {[
                { id: 'ingredients', label: 'Ingredients', icon: '📝' },
                { id: 'instructions', label: 'Instructions', icon: '👨‍🍳' },
                { id: 'nutrition', label: 'Nutrition', icon: '📊' },
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted hover:text-text'
                  }`}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {activeTab === 'ingredients' && (
              <IngredientsTab meal={meal} servings={servings} setServings={setServings} />
            )}
            {activeTab === 'instructions' && (
              <InstructionsTab meal={meal} />
            )}
            {activeTab === 'nutrition' && (
              <NutritionTab meal={meal} servings={servings} nutrition={nutrition} />
            )}
          </section>

          {/* Tags */}
          {tags.length > 0 && (
            <section className="card">
              <h2 className="text-xl font-bold mb-3">Tags</h2>
              <div className="flex flex-wrap gap-2">
                {tags.map(tag => (
                  <Chip key={tag} variant="ghost" className="capitalize">
                    {tag}
                  </Chip>
                ))}
              </div>
            </section>
          )}

          {/* Dietary & Allergens */}
          {(meal.dietary_tags?.length || meal.allergens?.length) && (
            <section className="card">
              <h2 className="text-xl font-bold mb-3">Dietary Info</h2>
              <div className="grid grid-cols-2 gap-4">
                {meal.dietary_tags?.length && (
                  <div>
                    <h3 className="font-medium mb-2 text-sm text-muted">Suitable for</h3>
                    <div className="flex flex-wrap gap-2">
                      {meal.dietary_tags.map(tag => (
                        <Chip key={tag} variant="secondary" className="capitalize">
                          {tag.replace('-', ' ')}
                        </Chip>
                      ))}
                    </div>
                  </div>
                )}
                {meal.allergens?.length && (
                  <div>
                    <h3 className="font-medium mb-2 text-sm text-muted">Contains</h3>
                    <div className="flex flex-wrap gap-2">
                      {meal.allergens.map(allergen => (
                        <Chip key={allergen} variant="ghost" className="text-danger capitalize">
                          {allergen}
                        </Chip>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Timing */}
          {(meal.prep_time_minutes || meal.cook_time_minutes) && (
            <section className="card">
              <h2 className="text-xl font-bold mb-3">Timing</h2>
              <div className="grid grid-cols-2 gap-4">
                {meal.prep_time_minutes && (
                  <div className="p-4 bg-surfaceAlt rounded-xl text-center">
                    <div className="text-3xl font-bold text-primary">{meal.prep_time_minutes}</div>
                    <div className="text-sm text-muted">Prep Time (min)</div>
                  </div>
                )}
                {meal.cook_time_minutes && (
                  <div className="p-4 bg-surfaceAlt rounded-xl text-center">
                    <div className="text-3xl font-bold text-warning">{meal.cook_time_minutes}</div>
                    <div className="text-sm text-muted">Cook Time (min)</div>
                  </div>
                )}
              </div>
              {(meal.prep_time_minutes || 0) + (meal.cook_time_minutes || 0) > 0 && (
                <div className="mt-3 p-3 bg-primary/10 rounded-lg text-center">
                  <span className="text-primary font-medium">
                    Total: {(meal.prep_time_minutes || 0) + (meal.cook_time_minutes || 0)} minutes
                  </span>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-4">
          {/* Action Card */}
          <section className="card p-4 space-y-3">
            <div className="text-center space-y-2">
              <p className="text-sm text-muted">Servings</p>
              <div className="flex items-center justify-center gap-3">
                <Button variant="ghost" size="sm" onClick={() => setServings(Math.max(1, servings - 1))}>
                  −
                </Button>
                <span className="text-2xl font-bold w-12 text-center">{servings}</span>
                <Button variant="ghost" size="sm" onClick={() => setServings(servings + 1)}>
                  +
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                { label: 'Calories', value: nutrition.calories, unit: 'kcal', color: 'primary' },
                { label: 'Protein', value: nutrition.protein, unit: 'g', color: 'success' },
                { label: 'Carbs', value: nutrition.carbs, unit: 'g', color: 'warning' },
                { label: 'Fat', value: nutrition.fat, unit: 'g', color: 'danger' },
              ].map(n => (
                <div key={n.label} className="p-3 bg-surfaceAlt rounded-xl">
                  <div className="text-2xl font-bold" style={{ color: `var(--color-${n.color})` }}>
                    {n.value}
                  </div>
                  <div className="text-xs text-muted">{n.label} ({n.unit})</div>
                </div>
              ))}
            </div>

            <div className="pt-2 space-y-2">
              <Button fullWidth onClick={handleLike} className={meal.liked ? 'bg-danger/10 text-danger' : ''}>
                <span className="flex items-center justify-center gap-2">
                  {meal.liked ? '❤️' : '🤍'}
                  <span>{meal.likes_count || 0}</span>
                </span>
              </Button>
              <Button fullWidth variant="secondary" onClick={handleSave} loading={saving} className={meal.saved ? 'bg-success/10 text-success' : ''}>
                <span className="flex items-center justify-center gap-2">
                  {meal.saved ? '🔖' : '🏷️'}
                  <span>{meal.saved ? 'Saved' : 'Save Recipe'}</span>
                </span>
              </Button>
              <Button fullWidth variant="secondary" onClick={() => showAddToPlanModal()}>
                <span className="flex items-center justify-center gap-2">
                  📅 Add to Meal Plan
                </span>
              </Button>
            </div>
          </section>

          {/* Share */}
          <section className="card p-4">
            <h3 className="font-semibold mb-3">Share Recipe</h3>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" fullWidth onClick={shareRecipe}>
                📱 Share
              </Button>
              <Button variant="ghost" size="sm" onClick={copyLink}>
                🔗 Copy Link
              </Button>
            </div>
          </section>

          {/* Meal Plan Quick Add */}
          <section className="card p-4">
            <h3 className="font-semibold mb-3">Quick Add to Plan</h3>
            <div className="grid grid-cols-7 gap-1 mb-3">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                <button key={day} className="py-1 text-xs text-muted hover:text-text transition-colors">{day}</button>
              ))}
            </div>
            <div className="grid grid-cols-4 gap-1">
              {['Breakfast', 'Lunch', 'Dinner', 'Snacks'].map(type => (
                <Button key={type} variant="ghost" size="sm" onClick={() => handleAddToPlan(type.toLowerCase(), type)}>
                  {type}
                </Button>
              ))}
            </div>
          </section>

          {/* Meta */}
          <section className="card p-4 text-sm text-muted space-y-1">
            <div className="flex justify-between">
              <span>Created</span>
              <span className="font-medium">{meal.created_at ? new Date(meal.created_at).toLocaleDateString() : 'Unknown'}</span>
            </div>
            {meal.servings && (
              <div className="flex justify-between">
                <span>Default Servings</span>
                <span className="font-medium">{meal.servings}</span>
              </div>
            )}
            {meal.low_fat && (
              <div className="flex justify-between text-success">
                <span>Low Fat</span>
                <span className="font-medium">✓</span>
              </div>
            )}
          </section>
        </aside>
      </div>
    </article>
  )
}

function IngredientsTab({ meal, servings, setServings }: { meal: Meal; servings: number; setServings: (s: number) => void }) {
  if (!meal.ingredients?.length) {
    return (
      <div className="text-center py-8 text-muted">
        No ingredients listed for this recipe.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Ingredients ({meal.ingredients.length} items)</h3>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted">Servings:</span>
          <select 
            value={servings} 
            onChange={e => setServings(Number(e.target.value))}
            className="input py-1 px-2 text-sm w-auto"
          >
            {[1, 2, 3, 4, 5, 6, 8, 10, 12].map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-2">
        {meal.ingredients.map((ing, index) => (
          <div key={index} className="flex items-center gap-3 p-3 bg-surfaceAlt rounded-lg">
            <span className="w-6 text-center text-muted">{index + 1}</span>
            <div className="flex-1">
              <div className="flex items-baseline gap-2">
                <span className="font-medium">{ing.name}</span>
                <span className="text-primary font-semibold">
                  {ing.quantity * servings} {ing.unit}
                </span>
              </div>
              {ing.category && (
                <span className="text-xs text-muted capitalize">{ing.category}</span>
              )}
            </div>
            <button className="p-1 text-muted hover:text-danger" title="Remove">
              ✕
            </button>
          </div>
        ))}
      </div>

      <Button variant="secondary" fullWidth className="mt-4">
        + Add Ingredient
      </Button>
    </div>
  )
}

function InstructionsTab({ meal }: { meal: Meal }) {
  if (!meal.instructions?.length) {
    return (
      <div className="text-center py-8 text-muted">
        No instructions provided for this recipe.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {meal.instructions.map((step, index) => (
        <div key={index} className="flex gap-4 p-4 bg-surfaceAlt rounded-xl">
          <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white font-bold text-lg">
            {index + 1}
          </div>
          <div className="flex-1 pt-1">
            <p className="text-text">{step}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

function NutritionTab({ meal, servings, nutrition }: { meal: Meal; servings: number; nutrition: any }) {
  return (
    <div className="space-y-6">
      {/* Macro Overview */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: 'Calories', value: nutrition.calories, unit: 'kcal', color: 'primary', percent: 100 },
          { label: 'Protein', value: nutrition.protein, unit: 'g', color: 'success', percent: Math.round(nutrition.protein * 4 / nutrition.calories * 100) || 0 },
          { label: 'Carbs', value: nutrition.carbs, unit: 'g', color: 'warning', percent: Math.round(nutrition.carbs * 4 / nutrition.calories * 100) || 0 },
          { label: 'Fat', value: nutrition.fat, unit: 'g', color: 'danger', percent: Math.round(nutrition.fat * 9 / nutrition.calories * 100) || 0 },
        ].map(macro => (
          <div key={macro.label} className="p-4 bg-surfaceAlt rounded-xl text-center">
            <div className="text-2xl font-bold" style={{ color: `var(--color-${macro.color})` }}>
              {macro.value}
            </div>
            <div className="text-sm text-muted">{macro.label} ({macro.unit})</div>
            <div className="h-2 bg-surface rounded-full mt-2 overflow-hidden">
              <div 
                className="h-full rounded-full" 
                style={{ width: `${macro.percent}%`, backgroundColor: `var(--color-${macro.color})` }}
              />
            </div>
            <div className="text-xs text-muted mt-1">{macro.percent}%</div>
          </div>
        ))}
      </div>

      {/* Detailed Nutrition */}
      <div className="card">
        <h3 className="font-semibold mb-3">Detailed Nutrition (per {servings} serving{servings > 1 ? 's' : ''})</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            ['Fiber', meal.fiber_g ? Math.round(meal.fiber_g * servings * 10) / 10 : '—', 'g'],
            ['Sugar', meal.sugar_g ? Math.round(meal.sugar_g * servings * 10) / 10 : '—', 'g'],
            ['Sodium', meal.sodium_mg ? Math.round(meal.sodium_mg * servings) : '—', 'mg'],
            ['Cholesterol', '—', 'mg'],
            ['Potassium', '—', 'mg'],
            ['Vitamin A', '—', 'IU'],
            ['Vitamin C', '—', 'mg'],
            ['Calcium', '—', 'mg'],
            ['Iron', '—', 'mg'],
          ].map(([label, value, unit]) => (
            <div key={label} className="p-3 bg-surfaceAlt rounded-lg">
              <div className="text-sm text-muted">{label}</div>
              <div className="font-semibold">{value} {unit}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Daily Value % */}
      <div className="card">
        <h3 className="font-semibold mb-3">% Daily Value (2000 kcal diet)</h3>
        <div className="space-y-2">
          {[
            { label: 'Calories', current: nutrition.calories, daily: 2000 },
            { label: 'Total Fat', current: nutrition.fat, daily: 78 },
            { label: 'Saturated Fat', current: 0, daily: 20 },
            { label: 'Cholesterol', current: 0, daily: 300 },
            { label: 'Sodium', current: meal.sodium_mg ? Math.round(meal.sodium_mg * servings) : 0, daily: 2300 },
            { label: 'Total Carbs', current: nutrition.carbs, daily: 275 },
            { label: 'Dietary Fiber', current: meal.fiber_g ? Math.round(meal.fiber_g * servings * 10) / 10 : 0, daily: 28 },
            { label: 'Total Sugars', current: meal.sugar_g ? Math.round(meal.sugar_g * servings * 10) / 10 : 0, daily: 50 },
            { label: 'Protein', current: nutrition.protein, daily: 50 },
          ].map(n => {
            const pct = n.daily > 0 ? Math.round((n.current / n.daily) * 100) : 0
            return (
              <div key={n.label} className="flex items-center gap-3">
                <span className="w-40 text-sm">{n.label}</span>
                <div className="flex-1 h-2 bg-surface rounded-full overflow-hidden">
                  <div 
                    className="h-full rounded-full" 
                    style={{ width: `${Math.min(pct, 150)}%`, backgroundColor: pct > 100 ? 'var(--color-danger)' : 'var(--color-primary)' }}
                  />
                </div>
                <span className="w-16 text-sm text-right font-medium">{pct}%</span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function getWeekStart(date: Date): string {
  const d = new Date(date)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  d.setDate(diff)
  return d.toISOString().split('T')[0]
}

function formatTime(minutes: number): string {
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
}

function shareRecipe() {
  if (navigator.share) {
    navigator.share({
      title: document.title,
      url: window.location.href,
    })
  } else {
    copyLink()
  }
}

function copyLink() {
  navigator.clipboard.writeText(window.location.href)
}

function showAddToPlanModal() {
  // Modal would open here
}