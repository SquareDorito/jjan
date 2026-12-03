# Jjan! (짠)

A clean, minimal native iOS & Android social drink tracker built with **Expo (React Native + TypeScript)** and **Supabase**.

## Features
- **Minimal Drink Picker:** Grouped by drink categories (Beer, Soju & Sake, Cocktails, Wine, Seltzer & Cider, Spirits, Zero Proof) + instant text search + crisp minimal vector drink depictions. No crowdsourced photo clutter.
- **BeReal-Style Dual Photos:** Captures back + front camera back-to-back and displays a tappable Picture-in-Picture overlay to swap views.
- **Simple Location Pins:** Optional GPS pin on check-in, tappable location chips on every feed post, and a native Friends Map tab.
- **Clean Feed & Cheers:** Chronological friend feed with 1-tap `🍻` reactions and push notifications.
- **Dark & Light Mode:** System-aware by default, with a manual System / Light / Dark switcher in Friends.

---

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Set up Supabase
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste the contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**.
3. Copy `.env.example` to `.env` and fill in your **Project URL** and **anon public key** (from **Project Settings → API**):
   ```bash
   cp .env.example .env
   ```
4. *(Optional, for friend push notifications)* Deploy the Edge Function:
   ```bash
   supabase functions deploy notify-friends
   ```

> **Want to preview immediately?** Even before setting up `.env`, you can launch the app and tap **Preview in Demo Mode** on the sign-in screen.

### 3. Run on your iPhone or Android
```bash
npx expo start
```
Scan the QR code with **Expo Go** (iOS Camera app or Android Expo Go app).
