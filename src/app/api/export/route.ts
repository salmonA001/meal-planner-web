import { NextRequest, NextResponse } from 'next/server';
import { getCollection } from '@/lib/db/mongodb';
import { verifyToken, getTokenFromCookies } from '@/lib/auth/jwt';
import { COLLECTIONS } from '@/lib/db/mongodb';
import { ExportOptions, ExportData, DailyLog, MealPlan, ShoppingList, Meal, WaterEntry, WeightEntry } from '@/lib/types';

async function getCurrentUserId(): Promise<string | null> {
  const token = await getTokenFromCookies();
  if (!token) return null;
  const payload = await verifyToken(token);
  return payload?.sub || null;
}

export async function POST(request: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) {
      return NextResponse.json({ detail: 'Not authenticated' }, { status: 401 });
    }

    const body: ExportOptions = await request.json();
    const { format = 'json', date_range, include } = body;

    if (!date_range?.start || !date_range?.end) {
      return NextResponse.json({ detail: 'date_range with start and end is required' }, { status: 400 });
    }

    // Fetch all data
    const [
      users,
      meals,
      logs,
      mealPlans,
      shoppingLists,
      waterLogs,
      weightLogs,
    ] = await Promise.all([
      getCollection(COLLECTIONS.USERS).findOne({ id: userId }, { projection: { hashed_password: 0 } }),
      getCollection<Meal>(COLLECTIONS.MEALS).find({}).toArray(),
      getCollection<DailyLog>(COLLECTIONS.LOGS).find({
        user_id: userId,
        date: { $gte: date_range.start, $lte: date_range.end }
      }).toArray(),
      getCollection<MealPlan>(COLLECTIONS.MEAL_PLANS).find({
        user_id: userId,
        week_start: { $gte: date_range.start, $lte: date_range.end }
      }).toArray(),
      getCollection<ShoppingList>(COLLECTIONS.SHOPPING_LISTS).find({
        user_id: userId,
        week_start: { $gte: date_range.start, $lte: date_range.end }
      }).toArray(),
      getCollection<WaterEntry>(COLLECTIONS.WATER_LOGS).find({
        user_id: userId,
        date: { $gte: date_range.start, $lte: date_range.end }
      }).toArray(),
      getCollection<WeightEntry>(COLLECTIONS.WEIGHT_LOGS).find({
        user_id: userId,
        date: { $gte: date_range.start, $lte: date_range.end }
      }).toArray(),
    ]);

    // Filter meals to only user's meals if they created them, or all if admin
    const userMeals = users?.is_admin ? meals : meals.filter(m => m.created_by === userId || !m.created_by);

    const exportData: ExportData = {
      user: users ? {
        id: users.id,
        email: users.email,
        is_admin: users.is_admin,
        profile: users.profile,
        daily_calorie_target: users.daily_calorie_target,
        daily_calorie_adjusted: users.daily_calorie_adjusted,
      } : null,
      meals: include.meals ? userMeals : [],
      logs: include.meals ? logs : [],
      meal_plans: include.meal_plans ? mealPlans : [],
      shopping_lists: include.meal_plans ? shoppingLists : [],
      water_logs: include.water ? waterLogs.map(w => ({ date: w.date, amount_ml: w.amount_ml })) : [],
      weight_logs: include.weight ? weightLogs.map(w => ({ date: w.date, weight_kg: w.weight_kg })) : [],
      exported_at: new Date().toISOString(),
    };

    const timestamp = new Date().toISOString().split('T')[0];
    const filename = `mealrandom-export-${timestamp}`;

    if (format === 'csv') {
      // Generate multiple CSV files
      const csvFiles: Record<string, string> = {};
      
      // Profile CSV
      if (exportData.user) {
        csvFiles['profile.csv'] = `field,value\n` +
          `id,${exportData.user.id}\n` +
          `email,${exportData.user.email}\n` +
          `is_admin,${exportData.user.is_admin}\n` +
          `weight_kg,${exportData.user.profile.weight_kg || ''}\n` +
          `height_cm,${exportData.user.profile.height_cm || ''}\n` +
          `purpose,${exportData.user.profile.purpose}\n` +
          `dietary_preferences,"${exportData.user.profile.dietary_preferences.join(';')}"\n` +
          `allergies,"${exportData.user.profile.allergies.join(';')}"\n`;
      }

      // Meals CSV
      if (include.meals && exportData.meals.length > 0) {
        const headers = ['id', 'name', 'description', 'calories', 'protein_g', 'carbs_g', 'fat_g', 'low_fat', 'dietary_tags', 'allergens', 'countries', 'cooking_methods', 'carbs', 'protein'];
        const rows = exportData.meals.map(m => [
          m.id,
          `"${m.name.replace(/"/g, '""')}"`,
          `"${m.description.replace(/"/g, '""')}"`,
          m.calories,
          m.protein_g,
          m.carbs_g,
          m.fat_g,
          m.low_fat,
          `"${m.dietary_tags.join(';')}"`,
          `"${m.allergens.join(';')}"`,
          `"${m.keywords.countries.join(';')}"`,
          `"${m.keywords.cooking_methods.join(';')}"`,
          `"${m.keywords.carbs.join(';')}"`,
          `"${m.keywords.protein.join(';')}"`,
        ]);
        csvFiles['meals.csv'] = headers.join(',') + '\n' + rows.map(r => r.join(',')).join('\n');
      }

      // Logs CSV
      if (include.meals && exportData.logs.length > 0) {
        const headers = ['date', 'entry_id', 'meal_id', 'meal_name', 'calories', 'meal_type', 'servings', 'added_at'];
        const rows: string[][] = [];
        exportData.logs.forEach(log => {
          log.entries.forEach(entry => {
            rows.push([
              log.date,
              entry.entry_id,
              entry.meal_id,
              `"${entry.name.replace(/"/g, '""')}"`,
              entry.calories,
              entry.meal_type || '',
              entry.servings || 1,
              entry.added_at,
            ]);
          });
        });
        csvFiles['logs.csv'] = headers.join(',') + '\n' + rows.map(r => r.join(',')).join('\n');
      }

      // Water CSV
      if (include.water && exportData.water_logs.length > 0) {
        csvFiles['water.csv'] = 'date,amount_ml\n' + exportData.water_logs.map(w => `${w.date},${w.amount_ml}`).join('\n');
      }

      // Weight CSV
      if (include.weight && exportData.weight_logs.length > 0) {
        csvFiles['weight.csv'] = 'date,weight_kg\n' + exportData.weight_logs.map(w => `${w.date},${w.weight_kg}`).join('\n');
      }

      // Meal Plans CSV
      if (include.meal_plans && exportData.meal_plans.length > 0) {
        const headers = ['week_start', 'day', 'meal_type', 'meal_id', 'meal_name', 'calories', 'servings'];
        const rows: string[][] = [];
        exportData.meal_plans.forEach(plan => {
          for (const [day, meals] of Object.entries(plan.meals)) {
            for (const [type, meal] of Object.entries(meals)) {
              if (type === 'snacks' && Array.isArray(meal)) {
                meal.forEach(snack => {
                  rows.push([plan.week_start, day, 'snack', snack.meal_id, `"${snack.meal_name.replace(/"/g, '""')}"`, snack.calories, snack.servings]);
                });
              } else if (meal) {
                const m = meal as any;
                rows.push([plan.week_start, day, type, m.meal_id, `"${m.meal_name.replace(/"/g, '""')}"`, m.calories, m.servings]);
              }
            }
          }
        });
        csvFiles['meal_plans.csv'] = headers.join(',') + '\n' + rows.map(r => r.join(',')).join('\n');
      }

      // Return as zip or just first file for simplicity
      const csvContent = Object.entries(csvFiles).map(([name, content]) => `=== ${name} ===\n${content}`).join('\n\n');
      
      return new NextResponse(csvContent, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="${filename}.csv"`,
        },
      });
    }

    if (format === 'pdf') {
      // Simple HTML that can be printed to PDF
      const html = generatePDFHtml(exportData);
      
      return new NextResponse(html, {
        headers: {
          'Content-Type': 'text/html',
          'Content-Disposition': `attachment; filename="${filename}.html"`,
        },
      });
    }

    // Default JSON
    return NextResponse.json(exportData, {
      headers: {
        'Content-Disposition': `attachment; filename="${filename}.json"`,
      },
    });
  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json({ detail: 'Failed to export data' }, { status: 500 });
  }
}

function generatePDFHtml(data: ExportData): string {
  return `<!DOCTYPE html>
<html>
<head>
  <title>MealRandom Export</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 40px; color: #333; }
    h1 { color: #1A1A2E; border-bottom: 2px solid #E8A87C; padding-bottom: 10px; }
    h2 { color: #2E7D32; margin-top: 30px; }
    table { width: 100%; border-collapse: collapse; margin: 15px 0; }
    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
    th { background: #1A1A2E; color: white; }
    tr:nth-child(even) { background: #f9f9f9; }
    .summary { background: #F5F0E1; padding: 20px; border-radius: 8px; margin: 20px 0; }
    .meta { color: #666; font-size: 0.9em; }
  </style>
</head>
<body>
  <h1>MealRandom Data Export</h1>
  <p class="meta">Exported on: ${data.exported_at}</p>
  
  ${data.user ? `
  <h2>Profile</h2>
  <table>
    <tr><th>Field</th><th>Value</th></tr>
    <tr><td>ID</td><td>${data.user.id}</td></tr>
    <tr><td>Email</td><td>${data.user.email}</td></tr>
    <tr><td>Admin</td><td>${data.user.is_admin ? 'Yes' : 'No'}</td></tr>
    <tr><td>Weight</td><td>${data.user.profile.weight_kg || 'Not set'} kg</td></tr>
    <tr><td>Height</td><td>${data.user.profile.height_cm || 'Not set'} cm</td></tr>
    <tr><td>Purpose</td><td>${data.user.profile.purpose}</td></tr>
    <tr><td>Daily Target</td><td>${data.user.daily_calorie_target || 'Not calculated'}</td></tr>
    <tr><td>Adjusted Target</td><td>${data.user.daily_calorie_adjusted || 'Not calculated'}</td></tr>
    <tr><td>Dietary Preferences</td><td>${data.user.profile.dietary_preferences.join(', ') || 'None'}</td></tr>
    <tr><td>Allergies</td><td>${data.user.profile.allergies.join(', ') || 'None'}</td></tr>
  </table>
  ` : ''}

  ${data.meals.length > 0 ? `
  <h2>Meals (${data.meals.length})</h2>
  <table>
    <tr><th>Name</th><th>Calories</th><th>Protein</th><th>Carbs</th><th>Fat</th><th>Low Fat</th><th>Dietary</th><th>Allergens</th></tr>
    ${data.meals.map(m => `
      <tr>
        <td>${m.name}</td>
        <td>${m.calories}</td>
        <td>${m.protein_g}g</td>
        <td>${m.carbs_g}g</td>
        <td>${m.fat_g}g</td>
        <td>${m.low_fat ? 'Yes' : 'No'}</td>
        <td>${m.dietary_tags.join(', ') || 'None'}</td>
        <td>${m.allergens.join(', ') || 'None'}</td>
      </tr>
    `).join('')}
  </table>
  ` : ''}

  ${data.logs.length > 0 ? `
  <h2>Food Logs (${data.logs.length} days)</h2>
  ${data.logs.map(log => `
    <h3>${log.date} - ${log.consumed}/${log.target} kcal</h3>
    <table>
      <tr><th>Meal</th><th>Calories</th><th>Type</th><th>Time</th></tr>
      ${log.entries.map(e => `
        <tr><td>${e.name}</td><td>${e.calories}</td><td>${e.meal_type || 'N/A'}</td><td>${new Date(e.added_at).toLocaleTimeString()}</td></tr>
      `).join('')}
    </table>
  `).join('')}
  ` : ''}

  ${data.water_logs.length > 0 ? `
  <h2>Water Tracking</h2>
  <table>
    <tr><th>Date</th><th>Amount (ml)</th></tr>
    ${data.water_logs.map(w => `<tr><td>${w.date}</td><td>${w.amount_ml}</td></tr>`).join('')}
  </table>
  ` : ''}

  ${data.weight_logs.length > 0 ? `
  <h2>Weight Tracking</h2>
  <table>
    <tr><th>Date</th><th>Weight (kg)</th></tr>
    ${data.weight_logs.map(w => `<tr><td>${w.date}</td><td>${w.weight_kg}</td></tr>`).join('')}
  </table>
  ` : ''}

  <div class="summary">
    <p>This export contains your personal health data. Keep it secure.</p>
    <p>Generated by MealRandom - Your Smart Meal Planner</p>
  </div>
</body>
</html>`;
}