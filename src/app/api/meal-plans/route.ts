import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { MealPlan, MealPlanInput, PlannedMeal } from '@/lib/types';
import { ObjectId } from 'mongodb';
import { getWeekStart } from '@/lib/constants';

async function getCurrentUserId(): Promise<string | null> {
  const token = await getTokenFromCookies();
  if (!token) return null;
  const payload = await verifyToken(token);
  return payload?.sub || null;
}

function validateMealPlan(meals: MealPlanInput['meals']): string | null {
  if (!meals || typeof meals !== 'object') return 'Meals object is required';
  
  for (const [day, dayMeals] of Object.entries(meals)) {
    if (!['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].includes(day)) {
      return `Invalid day: ${day}`;
    }
    
    if (dayMeals && typeof dayMeals === 'object') {
      for (const [mealType, meal] of Object.entries(dayMeals)) {
        if (mealType === 'snacks' && Array.isArray(meal)) {
          for (const snack of meal) {
            if (snack && (!snack.meal_id || !snack.meal_name || !snack.calories)) {
              return `Invalid snack on ${day}`;
            }
          }
        } else if (meal && (!meal.meal_id || !meal.meal_name || !meal.calories)) {
          return `Invalid ${mealType} on ${day}`;
        }
      }
    }
  }
  
  return null;
}

export async function GET(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const weekStart = searchParams.get('week_start') || getWeekStart();
    
    const mealPlans = await getCollection<MealPlan>(COLLECTIONS.MEAL_PLANS);
    const plan = await mealPlans.findOne({ user_id: userId, week_start: weekStart });
    
    return NextResponse.json(plan || { week_start: weekStart, meals: {} });
  } catch (error) {
    console.error('Get meal plan error:', error);
    return NextResponse.json({ detail: 'Failed to get meal plan' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body: MealPlanInput = await request.json();
    const { week_start, meals } = body;
    
    if (!week_start || !meals) {
      return NextResponse.json({ detail: 'week_start and meals are required' }, { status: 400 });
    }

    const validationError = validateMealPlan(meals);
    if (validationError) {
      return NextResponse.json({ detail: validationError }, { status: 400 });
    }

    const mealPlans = await getCollection<MealPlan>(COLLECTIONS.MEAL_PLANS);
    const now = new Date().toISOString();
    
    const plan: MealPlan = {
      id: new ObjectId().toString(),
      user_id: userId,
      week_start,
      meals,
      created_at: now,
      updated_at: now,
    };

    await mealPlans.updateOne(
      { user_id: userId, week_start },
      { $set: plan },
      { upsert: true }
    );

    return NextResponse.json(plan);
  } catch (error) {
    console.error('Create/update meal plan error:', error);
    return NextResponse.json({ detail: 'Failed to save meal plan' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { week_start, meals } = body;
    
    if (!week_start) {
      return NextResponse.json({ detail: 'week_start is required' }, { status: 400 });
    }

    if (meals) {
      const validationError = validateMealPlan(meals);
      if (validationError) {
        return NextResponse.json({ detail: validationError }, { status: 400 });
      }
    }

    const mealPlans = await getCollection<MealPlan>(COLLECTIONS.MEAL_PLANS);
    const now = new Date().toISOString();
    
    const update: any = { updated_at: now };
    if (meals) update.meals = meals;
    
    const result = await mealPlans.updateOne(
      { user_id: userId, week_start },
      { $set: update }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ detail: 'Meal plan not found' }, { status: 404 });
    }

    const plan = await mealPlans.findOne({ user_id: userId, week_start });
    return NextResponse.json(plan);
  } catch (error) {
    console.error('Update meal plan error:', error);
    return NextResponse.json({ detail: 'Failed to update meal plan' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const weekStart = searchParams.get('week_start');
    
    if (!weekStart) {
      return NextResponse.json({ detail: 'week_start is required' }, { status: 400 });
    }

    const mealPlans = await getCollection<MealPlan>(COLLECTIONS.MEAL_PLANS);
    const result = await mealPlans.deleteOne({ user_id: userId, week_start: weekStart });
    
    if (result.deletedCount === 0) {
      return NextResponse.json({ detail: 'Meal plan not found' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Delete meal plan error:', error);
    return NextResponse.json({ detail: 'Failed to delete meal plan' }, { status: 500 });
  }
}