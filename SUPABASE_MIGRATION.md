# Switching to Your Personal Supabase Account

Follow these steps to migrate the project to your own Supabase account:

## 1. Create a New Supabase Project
- Log in to your [Supabase Dashboard](https://supabase.com/dashboard).
- Create a new project.
- Copy your **Project URL** and **API Key (service_role)** and **Anon Public Key**.

## 2. Update Environment Variables
- In the project root, update the `.env` file (or your hosting provider's environment variables):
  - `VITE_SUPABASE_URL`: Your new Supabase Project URL.
  - `VITE_SUPABASE_PUBLISHABLE_KEY`: Your new Supabase Anon Public Key.
  - `VITE_SUPABASE_PROJECT_ID`: Your new Supabase Project ID (the part between `https://` and `.supabase.co`).

## 3. Run Database Migrations
- Use the Supabase CLI to apply the migrations in the `supabase/migrations/` folder to your new project:
  ```bash
  supabase link --project-ref your-project-id
  supabase db push
  ```
- Alternatively, you can copy the contents of the SQL files in `supabase/migrations/` and run them in the Supabase SQL Editor in the order of their timestamps.

## 4. Deploy Edge Functions
- Deploy the `generate-image` function to your new project:
  ```bash
  supabase functions deploy generate-image
  ```

## 5. Set Edge Function Secrets
- Set the `FAL_KEY` secret in your new Supabase project so the Edge Function can call the fal.ai API:
  ```bash
  supabase secrets set FAL_KEY=your_fal_api_key_here
  ```
- Also ensure `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are available to your Edge Functions (Supabase usually sets these automatically).

## 6. Configure Storage
- The migrations should create the necessary buckets (`generated-images`, `user-uploads`, `avatars`).
- Verify that the RLS policies for storage are correctly applied in the Supabase Dashboard under **Storage > Policies**.
