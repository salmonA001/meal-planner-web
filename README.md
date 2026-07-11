# MealRandom Web App

A modern, mobile-first meal planner and randomizer built with Next.js 14, MongoDB, and Tailwind CSS. Deployable to Vercel with MongoDB Atlas.

## Features

- **Secure Authentication**: JWT-based auth with HTTP-only cookies
- **Smart Meal Randomization**: Filter by cuisine, cooking method, carbs, protein
- **Diet Mode**: Automatic 400 kcal deficit for weight management
- **Daily Calorie Tracking**: Visual bento-style dashboard
- **Admin Dashboard**: CRUD meals + Spoonacular API import
- **Responsive Design**: Works on mobile and desktop

## Tech Stack

- **Frontend**: Next.js 14 (App Router), React 18, TypeScript
- **Styling**: Tailwind CSS with custom design system
- **Database**: MongoDB with native driver
- **Auth**: jose (JWT), @node-rs/bcrypt
- **Deployment**: Vercel + MongoDB Atlas

## Quick Start

### 1. Clone and Install

```bash
git clone <your-repo>
cd meal-planner-web
npm install
```

### 2. Environment Variables

Copy `.env.example` to `.env.local` and fill in:

```env
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/mealplanner
JWT_SECRET=your-32-char-secret-key
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=secure-password
SPOONACULAR_API_KEY=your-key
```

### 3. Seed Database

```bash
npm run seed
```

### 4. Development

```bash
npm run dev
```

Open http://localhost:3000

## Deployment to Vercel

### Option 1: Vercel CLI

```bash
npm i -g vercel
vercel
```

### Option 2: GitHub Integration

1. Push to GitHub
2. Import project in Vercel dashboard
3. Add environment variables in Vercel project settings
4. Deploy

### Required Environment Variables (Vercel Dashboard)

| Variable | Description |
|----------|-------------|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | 32+ character random string |
| `ADMIN_EMAIL` | Admin user email |
| `ADMIN_PASSWORD` | Admin user password |
| `SPOONACULAR_API_KEY` | Optional: for recipe import |

## Project Structure

```
src/
├── app/
│   ├── (auth)/           # Login, register pages
│   ├── (dashboard)/      # Protected dashboard routes
│   │   ├── page.tsx      # Home dashboard
│   │   ├── random/       # Random meal page
│   │   ├── profile/      # User profile
│   │   └── admin/        # Admin panel
│   ├── api/              # API routes
│   │   ├── auth/         # Register, login, logout
│   │   ├── users/        # User profile
│   │   ├── meals/        # Meal CRUD + random
│   │   ├── logs/         # Daily food log
│   │   ├── keywords/     # Filter options
│   │   └── spoonacular/  # Recipe import
│   ├── layout.tsx        # Root layout
│   └── providers.tsx     # Context providers
├── components/
│   ├── ui/               # Button, Input, Chip, Toast
│   ├── providers/        # AuthProvider, ToastProvider
│   └── dashboard/        # Page components
├── lib/
│   ├── api/client.ts     # API client
│   ├── auth/             # JWT, bcrypt, context
│   ├── db/               # MongoDB connection
│   ├── constants/        # Meal logic, keywords
│   └── types/            # TypeScript interfaces
└── styles/globals.css    # Tailwind + custom styles
```

## API Endpoints

### Auth
- `POST /api/auth/register` - Create account
- `POST /api/auth/login` - Sign in
- `POST /api/auth/logout` - Sign out

### Users
- `GET /api/users/me` - Current user
- `PUT /api/users/me/profile` - Update profile

### Meals
- `GET /api/meals` - List meals (with `?q=` search)
- `POST /api/meals` - Create meal (admin)
- `PUT /api/meals/[id]` - Update meal (admin)
- `DELETE /api/meals/[id]` - Delete meal (admin)
- `POST /api/meals/random` - Get random meal

### Logs
- `GET /api/logs/today` - Today's log
- `POST /api/logs/add` - Add meal to log
- `DELETE /api/logs/clear` - Clear today
- `DELETE /api/logs/entry/[id]` - Remove entry

### Admin
- `GET /api/spoonacular/search?query=thai` - Search recipes
- `POST /api/spoonacular/import` - Import recipes

## Design System

Colors and spacing match the original design guidelines:

- **Primary**: `#1A1A2E` (dark navy)
- **Secondary**: `#F5F0E1` (warm cream)
- **Accent**: `#E8A87C` (warm orange)
- **Background**: `#FDFBF7` (off-white)
- **Success**: `#2E7D32`
- **Danger**: `#D32F2F`

Fonts: Inter (headings) + Manrope (body)

## Scripts

```bash
npm run dev       # Development server
npm run build     # Production build
npm run start     # Production server
npm run lint      # ESLint
npm run seed      # Seed database
```

## License

MIT