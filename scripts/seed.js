const { MongoClient } = require('mongodb');
const { hash } = require('@node-rs/bcrypt');
require('dotenv').config({ path: '.env.local' });

const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.MONGODB_DB || 'mealplanner';

if (!MONGODB_URI) {
  console.error('Please define MONGODB_URI in .env.local');
  process.exit(1);
}

const SEED_MEALS = [
  {
    name: "Pad Thai",
    description: "Stir-fried rice noodles with egg, tofu, peanuts, lime and tamarind sauce.",
    image_url: "https://images.unsplash.com/photo-1559314809-0d155014e29e?w=800&q=80",
    calories: 486, fat_g: 14.0, protein_g: 22.0, carbs_g: 65.0,
    keywords: { countries: ["thai"], cooking_methods: ["stir-fry"], carbs: ["noodles"], protein: ["egg", "tofu"] },
    dietary_tags: ["halal"], allergens: ["nuts", "egg", "soy"], low_fat: false,
  },
  {
    name: "Tom Yum Goong",
    description: "Spicy and sour Thai soup with shrimp, lemongrass, kaffir lime and chili.",
    image_url: "https://images.unsplash.com/photo-1569562211093-4ed0d0758f12?w=800&q=80",
    calories: 220, fat_g: 6.0, protein_g: 24.0, carbs_g: 12.0,
    keywords: { countries: ["thai"], cooking_methods: ["boil"], carbs: ["low-carbs"], protein: ["seafood"] },
    dietary_tags: ["gluten-free", "dairy-free", "halal"], allergens: ["shellfish"], low_fat: true,
  },
  {
    name: "Green Curry Chicken",
    description: "Aromatic Thai green curry with chicken, eggplant and Thai basil in coconut milk.",
    image_url: "https://images.unsplash.com/photo-1455619452474-d2be8b1e70cd?w=800&q=80",
    calories: 420, fat_g: 22.0, protein_g: 28.0, carbs_g: 28.0,
    keywords: { countries: ["thai"], cooking_methods: ["stew"], carbs: ["rice"], protein: ["chicken"] },
    dietary_tags: ["gluten-free", "dairy-free", "halal"], allergens: [], low_fat: false,
  },
  {
    name: "Som Tum (Papaya Salad)",
    description: "Refreshing spicy green papaya salad with lime, chili, peanuts and fish sauce.",
    image_url: "https://images.unsplash.com/photo-1626804475297-41608ea09aeb?w=800&q=80",
    calories: 150, fat_g: 4.0, protein_g: 5.0, carbs_g: 25.0,
    keywords: { countries: ["thai"], cooking_methods: ["boil"], carbs: ["low-carbs"], protein: ["seafood"] },
    dietary_tags: ["gluten-free", "dairy-free", "halal"], allergens: ["nuts", "shellfish"], low_fat: true,
  },
  {
    name: "Massaman Curry",
    description: "Rich Thai-Muslim curry with beef, potato, peanuts and warm spices.",
    image_url: "https://images.unsplash.com/photo-1604908554049-29cca5689e15?w=800&q=80",
    calories: 540, fat_g: 30.0, protein_g: 32.0, carbs_g: 35.0,
    keywords: { countries: ["thai"], cooking_methods: ["stew"], carbs: ["rice"], protein: ["beef"] },
    dietary_tags: ["gluten-free", "dairy-free", "halal"], allergens: ["nuts"], low_fat: false,
  },
  {
    name: "Khao Pad (Thai Fried Rice)",
    description: "Wok-fried jasmine rice with egg, scallions, garlic and choice of protein.",
    image_url: "https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=800&q=80",
    calories: 480, fat_g: 15.0, protein_g: 18.0, carbs_g: 65.0,
    keywords: { countries: ["thai"], cooking_methods: ["fry", "stir-fry"], carbs: ["rice"], protein: ["egg", "chicken"] },
    dietary_tags: ["dairy-free", "halal"], allergens: ["egg", "soy"], low_fat: false,
  },
  {
    name: "Pad Krapow Moo",
    description: "Stir-fried pork with holy basil, chili and garlic over jasmine rice with fried egg.",
    image_url: "https://images.unsplash.com/photo-1626506572149-c7e1bf06ca34?w=800&q=80",
    calories: 520, fat_g: 20.0, protein_g: 30.0, carbs_g: 55.0,
    keywords: { countries: ["thai"], cooking_methods: ["stir-fry"], carbs: ["rice"], protein: ["pork", "egg"] },
    dietary_tags: ["dairy-free"], allergens: ["egg", "soy"], low_fat: false,
  },
  {
    name: "Tom Kha Gai",
    description: "Coconut chicken soup with galangal, lemongrass and mushrooms.",
    image_url: "https://images.unsplash.com/photo-1547592180-85f173990554?w=800&q=80",
    calories: 290, fat_g: 18.0, protein_g: 22.0, carbs_g: 10.0,
    keywords: { countries: ["thai"], cooking_methods: ["boil"], carbs: ["low-carbs"], protein: ["chicken"] },
    dietary_tags: ["gluten-free", "dairy-free", "halal"], allergens: [], low_fat: false,
  },
  {
    name: "Pad See Ew",
    description: "Wide rice noodles stir-fried with Chinese broccoli, egg and dark soy.",
    image_url: "https://images.unsplash.com/photo-1567337710282-00832b415979?w=800&q=80",
    calories: 460, fat_g: 16.0, protein_g: 20.0, carbs_g: 60.0,
    keywords: { countries: ["thai"], cooking_methods: ["stir-fry"], carbs: ["noodles"], protein: ["egg", "chicken"] },
    dietary_tags: ["dairy-free", "halal"], allergens: ["egg", "soy", "gluten"], low_fat: false,
  },
  {
    name: "Khao Soi",
    description: "Northern Thai curry noodle soup with chicken, crispy noodles and coconut milk.",
    image_url: "https://images.unsplash.com/photo-1633437756019-d9a13fa3074d?w=800&q=80",
    calories: 550, fat_g: 24.0, protein_g: 28.0, carbs_g: 55.0,
    keywords: { countries: ["thai"], cooking_methods: ["boil"], carbs: ["noodles"], protein: ["chicken"] },
    dietary_tags: ["dairy-free", "halal"], allergens: ["gluten"], low_fat: false,
  },
  {
    name: "Larb Gai",
    description: "Minced chicken salad with lime, fish sauce, mint and toasted rice powder.",
    image_url: "https://images.unsplash.com/photo-1559847844-5315695dadae?w=800&q=80",
    calories: 240, fat_g: 8.0, protein_g: 28.0, carbs_g: 12.0,
    keywords: { countries: ["thai", "laos"], cooking_methods: ["stir-fry"], carbs: ["low-carbs"], protein: ["chicken"] },
    dietary_tags: ["gluten-free", "dairy-free", "halal"], allergens: [], low_fat: true,
  },
  {
    name: "Steamed Thai Fish",
    description: "Whole sea bass steamed with lime, garlic and chili — light and fragrant.",
    image_url: "https://images.unsplash.com/photo-1535399831218-d4c1d76a40b8?w=800&q=80",
    calories: 260, fat_g: 7.0, protein_g: 38.0, carbs_g: 6.0,
    keywords: { countries: ["thai"], cooking_methods: ["steam"], carbs: ["low-carbs"], protein: ["fish"] },
    dietary_tags: ["gluten-free", "dairy-free", "halal"], allergens: [], low_fat: true,
  },
  {
    name: "Mango Sticky Rice",
    description: "Sweet glutinous rice with ripe mango and coconut cream.",
    image_url: "https://images.unsplash.com/photo-1711161728687-7c4dcbe21176?w=800&q=80",
    calories: 380, fat_g: 10.0, protein_g: 5.0, carbs_g: 70.0,
    keywords: { countries: ["thai"], cooking_methods: ["steam"], carbs: ["rice"], protein: ["tofu"] },
    dietary_tags: ["vegan", "vegetarian", "gluten-free", "dairy-free", "halal"], allergens: [], low_fat: false,
  },
  {
    name: "Gai Yang (Thai Grilled Chicken)",
    description: "Marinated grilled chicken with coriander root, garlic and pepper.",
    image_url: "https://images.unsplash.com/photo-1598103442097-8b74394b95c6?w=800&q=80",
    calories: 310, fat_g: 12.0, protein_g: 40.0, carbs_g: 5.0,
    keywords: { countries: ["thai"], cooking_methods: ["grill"], carbs: ["low-carbs"], protein: ["chicken"] },
    dietary_tags: ["gluten-free", "dairy-free", "halal"], allergens: [], low_fat: true,
  },
  {
    name: "Pad Pak Ruam (Stir-fried Mixed Veg)",
    description: "Wok-tossed seasonal vegetables with garlic and oyster sauce. Light and nutritious.",
    image_url: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=800&q=80",
    calories: 180, fat_g: 6.0, protein_g: 6.0, carbs_g: 22.0,
    keywords: { countries: ["thai"], cooking_methods: ["stir-fry"], carbs: ["low-carbs"], protein: ["tofu"] },
    dietary_tags: ["vegetarian", "dairy-free"], allergens: ["shellfish", "soy"], low_fat: true,
  },
  {
    name: "Tonkotsu Ramen",
    description: "Rich pork bone broth ramen with chashu, soft egg and scallions.",
    image_url: "https://images.unsplash.com/photo-1591814468924-caf88d1232e1?w=800&q=80",
    calories: 600, fat_g: 26.0, protein_g: 30.0, carbs_g: 60.0,
    keywords: { countries: ["japanese"], cooking_methods: ["boil"], carbs: ["noodles"], protein: ["pork", "egg"] },
    dietary_tags: [], allergens: ["gluten", "egg", "soy"], low_fat: false,
  },
  {
    name: "Salmon Sashimi Bowl",
    description: "Fresh sliced salmon over seasoned sushi rice with seaweed and sesame.",
    image_url: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800&q=80",
    calories: 410, fat_g: 14.0, protein_g: 32.0, carbs_g: 38.0,
    keywords: { countries: ["japanese"], cooking_methods: ["steam"], carbs: ["rice"], protein: ["fish"] },
    dietary_tags: ["dairy-free", "halal"], allergens: ["soy"], low_fat: true,
  },
  {
    name: "Chicken Teriyaki",
    description: "Glazed grilled chicken with sweet soy sauce, served over rice.",
    image_url: "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=800&q=80",
    calories: 450, fat_g: 14.0, protein_g: 35.0, carbs_g: 45.0,
    keywords: { countries: ["japanese"], cooking_methods: ["grill"], carbs: ["rice"], protein: ["chicken"] },
    dietary_tags: ["dairy-free", "halal"], allergens: ["soy", "gluten"], low_fat: true,
  },
  {
    name: "Mapo Tofu",
    description: "Sichuan-style soft tofu in a fiery fermented bean and minced pork sauce.",
    image_url: "https://images.unsplash.com/photo-1582450871972-ab5ca641643d?w=800&q=80",
    calories: 380, fat_g: 22.0, protein_g: 22.0, carbs_g: 18.0,
    keywords: { countries: ["chinese"], cooking_methods: ["stir-fry"], carbs: ["rice"], protein: ["tofu", "pork"] },
    dietary_tags: ["dairy-free"], allergens: ["soy"], low_fat: false,
  },
  {
    name: "Steamed Dim Sum Dumplings",
    description: "Assorted pork and shrimp dumplings steamed in bamboo baskets.",
    image_url: "https://images.unsplash.com/photo-1496116218417-1a781b1c416c?w=800&q=80",
    calories: 320, fat_g: 10.0, protein_g: 18.0, carbs_g: 38.0,
    keywords: { countries: ["chinese"], cooking_methods: ["steam"], carbs: ["noodles"], protein: ["pork", "seafood"] },
    dietary_tags: ["dairy-free"], allergens: ["gluten", "soy", "shellfish"], low_fat: true,
  },
  {
    name: "Bibimbap",
    description: "Korean rice bowl with sautéed vegetables, beef, egg and gochujang.",
    image_url: "https://images.unsplash.com/photo-1553163147-622ab57be1c7?w=800&q=80",
    calories: 490, fat_g: 15.0, protein_g: 24.0, carbs_g: 60.0,
    keywords: { countries: ["korean"], cooking_methods: ["stir-fry"], carbs: ["rice"], protein: ["beef", "egg"] },
    dietary_tags: ["dairy-free"], allergens: ["egg", "soy"], low_fat: true,
  },
  {
    name: "Chicken Tikka Masala",
    description: "Tandoor-grilled chicken in a creamy tomato and spice sauce.",
    image_url: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=800&q=80",
    calories: 520, fat_g: 28.0, protein_g: 32.0, carbs_g: 30.0,
    keywords: { countries: ["indian"], cooking_methods: ["grill", "stew"], carbs: ["rice"], protein: ["chicken"] },
    dietary_tags: ["halal"], allergens: ["dairy"], low_fat: false,
  },
  {
    name: "Chana Masala",
    description: "Chickpea curry with onion, tomato and warm Indian spices.",
    image_url: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=800&q=80",
    calories: 320, fat_g: 8.0, protein_g: 16.0, carbs_g: 48.0,
    keywords: { countries: ["indian"], cooking_methods: ["stew"], carbs: ["rice"], protein: ["tofu"] },
    dietary_tags: ["vegan", "vegetarian", "gluten-free", "dairy-free", "halal"], allergens: [], low_fat: true,
  },
  {
    name: "Pho Bo",
    description: "Vietnamese beef noodle soup with rice noodles, herbs and lime.",
    image_url: "https://images.unsplash.com/photo-1583224994076-ae8423f44e83?w=800&q=80",
    calories: 400, fat_g: 9.0, protein_g: 28.0, carbs_g: 50.0,
    keywords: { countries: ["vietnamese"], cooking_methods: ["boil"], carbs: ["noodles"], protein: ["beef"] },
    dietary_tags: ["dairy-free", "halal"], allergens: [], low_fat: true,
  },
  {
    name: "Goi Cuon (Fresh Spring Rolls)",
    description: "Rice paper rolls with shrimp, pork, herbs and vermicelli.",
    image_url: "https://images.unsplash.com/photo-1559847844-d721426c2c12?w=800&q=80",
    calories: 230, fat_g: 4.0, protein_g: 14.0, carbs_g: 32.0,
    keywords: { countries: ["vietnamese"], cooking_methods: ["boil"], carbs: ["noodles"], protein: ["seafood", "pork"] },
    dietary_tags: ["gluten-free", "dairy-free"], allergens: ["shellfish"], low_fat: true,
  },
  {
    name: "Hummus & Grilled Veg Plate",
    description: "Smooth chickpea hummus with grilled vegetables, olive oil and pita.",
    image_url: "https://images.unsplash.com/photo-1571197119282-7c4e2c2dd3a4?w=800&q=80",
    calories: 310, fat_g: 12.0, protein_g: 12.0, carbs_g: 38.0,
    keywords: { countries: ["lebanon"], cooking_methods: ["grill"], carbs: ["bread"], protein: ["tofu"] },
    dietary_tags: ["vegan", "vegetarian", "dairy-free", "halal"], allergens: ["gluten"], low_fat: true,
  },
  {
    name: "Chicken Tacos",
    description: "Soft corn tortillas with lime-grilled chicken, salsa and avocado.",
    image_url: "https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=800&q=80",
    calories: 380, fat_g: 14.0, protein_g: 26.0, carbs_g: 38.0,
    keywords: { countries: ["mexican"], cooking_methods: ["grill"], carbs: ["bread"], protein: ["chicken"] },
    dietary_tags: ["gluten-free", "dairy-free", "halal"], allergens: [], low_fat: true,
  },
  {
    name: "Spaghetti Carbonara",
    description: "Classic Roman pasta with eggs, pecorino, guanciale and pepper.",
    image_url: "https://images.unsplash.com/photo-1612874742237-6526221588e3?w=800&q=80",
    calories: 620, fat_g: 30.0, protein_g: 25.0, carbs_g: 65.0,
    keywords: { countries: ["italian"], cooking_methods: ["boil"], carbs: ["pasta"], protein: ["egg", "pork"] },
    dietary_tags: [], allergens: ["gluten", "egg", "dairy"], low_fat: false,
  },
  {
    name: "Caprese Salad",
    description: "Buffalo mozzarella, ripe tomato, basil, olive oil — simple and light.",
    image_url: "https://images.unsplash.com/photo-1592417817098-8fd3d9eb14a5?w=800&q=80",
    calories: 250, fat_g: 18.0, protein_g: 14.0, carbs_g: 8.0,
    keywords: { countries: ["italian"], cooking_methods: ["boil"], carbs: ["low-carbs"], protein: ["tofu"] },
    dietary_tags: ["vegetarian", "gluten-free", "halal", "kosher"], allergens: ["dairy"], low_fat: false,
  },
  {
    name: "Ratatouille",
    description: "Provençal stewed vegetables with herbs de Provence — vibrant and healthy.",
    image_url: "https://images.unsplash.com/photo-1572453800999-e8d2d1589b7c?w=800&q=80",
    calories: 180, fat_g: 7.0, protein_g: 5.0, carbs_g: 28.0,
    keywords: { countries: ["french"], cooking_methods: ["stew"], carbs: ["low-carbs"], protein: ["tofu"] },
    dietary_tags: ["vegan", "vegetarian", "gluten-free", "dairy-free", "halal", "kosher"], allergens: [], low_fat: true,
  },
  {
    name: "Paella Valenciana",
    description: "Saffron rice with chicken, rabbit, beans and rosemary, cooked in a wide pan.",
    image_url: "https://images.unsplash.com/photo-1534080564583-6be75777b70a?w=800&q=80",
    calories: 560, fat_g: 18.0, protein_g: 32.0, carbs_g: 65.0,
    keywords: { countries: ["spanish"], cooking_methods: ["stew"], carbs: ["rice"], protein: ["chicken", "seafood"] },
    dietary_tags: ["dairy-free", "gluten-free"], allergens: ["shellfish"], low_fat: false,
  },
  {
    name: "Grilled Salmon & Quinoa",
    description: "Cedar-plank salmon with lemon-herb quinoa and steamed greens.",
    image_url: "https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=800&q=80",
    calories: 430, fat_g: 16.0, protein_g: 38.0, carbs_g: 32.0,
    keywords: { countries: ["american", "nordic"], cooking_methods: ["grill"], carbs: ["rice"], protein: ["fish"] },
    dietary_tags: ["gluten-free", "dairy-free", "halal", "kosher"], allergens: [], low_fat: true,
  },
  {
    name: "Cobb Salad",
    description: "Crisp lettuce with grilled chicken, avocado, egg, tomato and blue cheese.",
    image_url: "https://images.unsplash.com/photo-1546069901-d5bfd2cbfb1f?w=800&q=80",
    calories: 380, fat_g: 22.0, protein_g: 32.0, carbs_g: 14.0,
    keywords: { countries: ["american"], cooking_methods: ["grill"], carbs: ["low-carbs"], protein: ["chicken", "egg"] },
    dietary_tags: ["gluten-free", "halal"], allergens: ["egg", "dairy"], low_fat: false,
  },
  {
    name: "Bratwurst & Sauerkraut",
    description: "Smoky grilled pork sausage with tangy fermented cabbage and mustard.",
    image_url: "https://images.unsplash.com/photo-1601556123240-462c758a929c?w=800&q=80",
    calories: 520, fat_g: 38.0, protein_g: 22.0, carbs_g: 14.0,
    keywords: { countries: ["german"], cooking_methods: ["smoke", "grill"], carbs: ["low-carbs"], protein: ["pork"] },
    dietary_tags: ["dairy-free", "gluten-free"], allergens: [], low_fat: false,
  },
  {
    name: "Fish & Chips",
    description: "Beer-battered cod with crispy chips and mushy peas.",
    image_url: "https://images.unsplash.com/photo-1580217593608-61931cefc1c1?w=800&q=80",
    calories: 720, fat_g: 38.0, protein_g: 28.0, carbs_g: 70.0,
    keywords: { countries: ["british"], cooking_methods: ["fry"], carbs: ["bread"], protein: ["fish"] },
    dietary_tags: ["dairy-free"], allergens: ["gluten"], low_fat: false,
  },
  {
    name: "Nordic Smoked Salmon Toast",
    description: "Rye bread with cold-smoked salmon, dill cream and capers.",
    image_url: "https://images.unsplash.com/photo-1626202378416-86f23a7c30a4?w=800&q=80",
    calories: 320, fat_g: 12.0, protein_g: 22.0, carbs_g: 32.0,
    keywords: { countries: ["nordic"], cooking_methods: ["smoke"], carbs: ["bread"], protein: ["fish"] },
    dietary_tags: ["kosher"], allergens: ["gluten", "dairy"], low_fat: true,
  },
  {
    name: "Lao Sticky Rice & Grilled Pork",
    description: "Charcoal-grilled lemongrass pork with sticky rice and jeow bong.",
    image_url: "https://images.unsplash.com/photo-1606756790138-261d2b21cd75?w=800&q=80",
    calories: 480, fat_g: 18.0, protein_g: 28.0, carbs_g: 50.0,
    keywords: { countries: ["laos"], cooking_methods: ["grill"], carbs: ["rice"], protein: ["pork"] },
    dietary_tags: ["dairy-free", "gluten-free"], allergens: [], low_fat: false,
  },
  {
    name: "Tofu Stir-fry Bowl",
    description: "Pan-seared tofu with broccoli, bell pepper and ginger-soy glaze. Light & high-protein.",
    image_url: "https://images.unsplash.com/photo-1546069901-eacef0df6022?w=800&q=80",
    calories: 280, fat_g: 10.0, protein_g: 20.0, carbs_g: 28.0,
    keywords: { countries: ["chinese"], cooking_methods: ["stir-fry"], carbs: ["rice"], protein: ["tofu"] },
    dietary_tags: ["vegan", "vegetarian", "dairy-free", "halal", "kosher"], allergens: ["soy"], low_fat: true,
  },
];

async function seed() {
  const client = new MongoClient(MONGODB_URI);
  
  try {
    await client.connect();
    console.log('Connected to MongoDB');
    
    const db = client.db(DB_NAME);
    
    // Create indexes
    await db.collection('users').createIndex({ email: 1 }, { unique: true });
    await db.collection('users').createIndex({ id: 1 }, { unique: true });
    await db.collection('meals').createIndex({ id: 1 }, { unique: true });
    await db.collection('meals').createIndex({ name: 'text' });
    await db.collection('logs').createIndex({ user_id: 1, date: 1 }, { unique: true });
    await db.collection('logs').createIndex({ user_id: 1 });
    
    // Insert meals
    const mealsCollection = db.collection('meals');
    const existingCount = await mealsCollection.countDocuments();
    
    if (existingCount === 0) {
      const crypto = require('crypto');
      const mealsWithIds = SEED_MEALS.map(meal => ({
        ...meal,
        id: crypto.randomUUID(),
      }));
      
      await mealsCollection.insertMany(mealsWithIds);
      console.log(`Inserted ${mealsWithIds.length} meals`);
    } else {
      console.log(`Meals already exist (${existingCount})`);
    }
    
    // Create admin user
    const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD;
    
    if (adminEmail && adminPassword) {
      const usersCollection = db.collection('users');
      const existingAdmin = await usersCollection.findOne({ email: adminEmail });
      
      if (!existingAdmin) {
        const hashedPassword = await hash(adminPassword, 12);
        await usersCollection.insertOne({
          id: require('crypto').randomUUID(),
          email: adminEmail,
          hashed_password: hashedPassword,
          is_admin: true,
          profile: {
            dietary_preferences: [],
            allergies: [],
            purpose: 'random',
          },
          created_at: new Date().toISOString(),
        });
        console.log('Admin user created');
      } else {
        console.log('Admin user already exists');
      }
    }
    
    console.log('Seeding complete!');
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  } finally {
    await client.close();
  }
}

seed();