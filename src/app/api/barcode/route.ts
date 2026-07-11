import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { ObjectId } from 'mongodb';

async function getCurrentUser(): Promise<{ id: string; is_admin: boolean } | null> {
  const token = await getTokenFromCookies();
  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload) return null;
  
  const users = await getCollection(COLLECTIONS.USERS);
  const user = await users.findOne({ id: payload.sub }, { projection: { is_admin: 1 } });
  if (!user) return null;
  
  return { id: user.id, is_admin: user.is_admin || false };
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const barcode = searchParams.get('barcode');
    
    if (!barcode) {
      return NextResponse.json({ detail: 'barcode parameter required' }, { status: 400 });
    }

    const barcodeCache = await getCollection(COLLECTIONS.BARCODE_CACHE);
    
    // Check cache first
    const cached = await barcodeCache.findOne({ barcode });
    if (cached) {
      // Check if cache is fresh (less than 30 days)
      const cacheAge = Date.now() - new Date(cached.cached_at).getTime();
      if (cacheAge < 30 * 24 * 60 * 60 * 1000) {
        return NextResponse.json({ ...cached.product, cached: true });
      }
    }

    // Try OpenFoodFacts API
    const product = await fetchFromOpenFoodFacts(barcode);
    
    if (!product) {
      return NextResponse.json({ detail: 'Product not found' }, { status: 404 });
    }

    // Cache the result
    await barcodeCache.updateOne(
      { barcode },
      { 
        $set: { 
          barcode, 
          product, 
          cached_at: new Date().toISOString() 
        } 
      },
      { upsert: true }
    );

    return NextResponse.json({ ...product, cached: false });
  } catch (error) {
    console.error('Barcode lookup error:', error);
    return NextResponse.json({ detail: 'Failed to lookup barcode' }, { status: 500 });
  }
}

async function fetchFromOpenFoodFacts(barcode: string): Promise<any | null> {
  try {
    const response = await fetch(`https://world.openfoodfacts.org/api/v0/product/${barcode}.json`, {
      headers: { 'User-Agent': 'MealRandom/1.0' },
      signal: AbortSignal.timeout(5000),
    });
    
    if (!response.ok) return null;
    
    const data = await response.json();
    
    if (data.status !== 1 || !data.product) return null;
    
    const p = data.product;
    
    // Parse nutrition
    const nutriments = p.nutriments || {};
    const servingSize = p.serving_size || '100g';
    
    return {
      barcode,
      product_name: p.product_name || p.product_name_en || 'Unknown Product',
      brand: p.brands || '',
      image_url: p.image_url || p.image_front_url || '',
      quantity: p.quantity || '',
      serving_size: servingSize,
      nutrition: {
        calories_per_100g: nutriments['energy-kcal_100g'] || nutriments['energy_100g'] ? Math.round(nutriments['energy_100g'] / 4.184) : null,
        protein_per_100g: nutriments['proteins_100g'] || null,
        carbs_per_100g: nutriments['carbohydrates_100g'] || null,
        fat_per_100g: nutriments['fat_100g'] || null,
        fiber_per_100g: nutriments['fiber_100g'] || null,
        sugar_per_100g: nutriments['sugars_100g'] || null,
        sodium_per_100g: nutriments['sodium_100g'] ? nutriments['sodium_100g'] * 1000 : null, // Convert g to mg
        salt_per_100g: nutriments['salt_100g'] || null,
      },
      ingredients: p.ingredients_text || p.ingredients_text_en || '',
      allergens: p.allergens_tags?.map((a: string) => a.replace('en:', '')) || [],
      additives: p.additives_tags?.map((a: string) => a.replace('en:', '')) || [],
      labels: p.labels_tags?.map((l: string) => l.replace('en:', '')) || [],
      categories: p.categories_tags?.map((c: string) => c.replace('en:', '')) || [],
      countries: p.countries_tags?.map((c: string) => c.replace('en:', '')) || [],
      nutri_score: p.nutriscore_grade || '',
      nova_group: p.nova_group || 0,
      eco_score: p.ecoscore_grade || '',
    };
  } catch (error) {
    console.error('OpenFoodFacts fetch error:', error);
    return null;
  }
}

// Admin: Bulk import from barcodes
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.is_admin) {
      return NextResponse.json({ detail: 'Admin only' }, { status: 403 });
    }

    const body = await request.json();
    const { barcodes } = body; // array of barcode strings
    
    if (!Array.isArray(barcodes) || barcodes.length === 0) {
      return NextResponse.json({ detail: 'barcodes array required' }, { status: 400 });
    }

    const results = [];
    const meals = await getCollection(COLLECTIONS.MEALS);
    
    for (const barcode of barcodes) {
      const product = await fetchFromOpenFoodFacts(barcode);
      if (product) {
        // Check if already exists as meal
        const existing = await meals.findOne({ barcode });
        if (!existing) {
          const meal = {
            id: new ObjectId().toString(),
            name: product.product_name,
            description: `Imported from barcode: ${product.brand}`,
            image_url: product.image_url,
            calories: product.nutrition.calories_per_100g || 0,
            fat_g: product.nutrition.fat_per_100g || 0,
            protein_g: product.nutrition.protein_per_100g || 0,
            carbs_g: product.nutrition.carbs_per_100g || 0,
            keywords: { countries: [], cooking_methods: [], carbs: [], protein: [] },
            dietary_tags: product.labels.filter(l => ['vegetarian', 'vegan', 'gluten-free', 'dairy-free'].includes(l)),
            allergens: product.allergens.map(a => a.toLowerCase()),
            low_fat: (product.nutrition.fat_per_100g || 100) < 3,
            barcode,
            created_by: user.id,
            created_at: new Date().toISOString(),
            is_public: true,
          };
          
          await meals.insertOne(meal);
          results.push({ barcode, status: 'created', meal });
        } else {
          results.push({ barcode, status: 'exists', meal: existing });
        }
      } else {
        results.push({ barcode, status: 'not_found' });
      }
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error('Bulk barcode import error:', error);
    return NextResponse.json({ detail: 'Failed to import barcodes' }, { status: 500 });
  }
}