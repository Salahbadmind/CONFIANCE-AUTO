-- ==============================================================================
-- KADEX DZ SHOWROOM - COMPLETE SUPABASE SQL SCHEMA, TABLES & STORAGE
-- Copy and execute this entire script in your Supabase SQL Editor:
-- https://supabase.com/dashboard/project/_/sql
-- ==============================================================================

-- 1. Create the cars table (Algeria catalog, rental dates & bookings)
CREATE TABLE IF NOT EXISTS public.cars (
    id TEXT PRIMARY KEY,
    brand TEXT NOT NULL,
    model TEXT NOT NULL,
    year NUMERIC DEFAULT 2024,
    "priceDzd" NUMERIC DEFAULT 0,
    "priceFormatted" TEXT,
    location TEXT DEFAULT 'algeria',
    "serviceType" TEXT DEFAULT 'algeria_showroom',
    "mainImage" TEXT,
    images TEXT[],
    phone TEXT DEFAULT '+213 550 12 34 56',
    whatsapp TEXT DEFAULT '+213550123456',
    mileage TEXT DEFAULT '0 كم',
    transmission TEXT DEFAULT 'Automatic',
    "fuelType" TEXT DEFAULT 'Essence',
    color TEXT,
    "exteriorColor" TEXT,
    "interiorColor" TEXT,
    "ficheTechnique" TEXT,
    "ficheTechniqueName" TEXT,
    specs TEXT[],
    description JSONB DEFAULT '{"ar": "", "fr": "", "en": ""}'::jsonb,
    featured BOOLEAN DEFAULT true,
    "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    "rentalMinDays" NUMERIC DEFAULT 1,
    "rentalAvailability" TEXT DEFAULT 'both',
    "rentalPriceWithoutDriver" NUMERIC,
    "rentalPriceWithDriver" NUMERIC,
    "rentalConditionsAr" TEXT,
    "rentalUnavailableDates" JSONB DEFAULT '[]'::jsonb,
    "rentalBookings" JSONB DEFAULT '[]'::jsonb,
    "shippingDuration" TEXT
);

-- Ensure all new columns exist (Migration for existing tables)
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS "serviceType" TEXT DEFAULT 'algeria_showroom';
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS "ficheTechnique" TEXT;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS "ficheTechniqueName" TEXT;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS "exteriorColor" TEXT;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS "interiorColor" TEXT;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS "rentalMinDays" NUMERIC DEFAULT 1;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS "rentalAvailability" TEXT DEFAULT 'both';
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS "rentalPriceWithoutDriver" NUMERIC;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS "rentalPriceWithDriver" NUMERIC;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS "rentalConditionsAr" TEXT;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS "rentalUnavailableDates" JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS "rentalBookings" JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS rental_unavailable_dates JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS rental_bookings JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.cars ADD COLUMN IF NOT EXISTS "shippingDuration" TEXT;

-- 2. Create the showroom_info table (CMS settings & Contact Info)
CREATE TABLE IF NOT EXISTS public.showroom_info (
    id TEXT PRIMARY KEY DEFAULT 'main',
    name TEXT DEFAULT 'KADEX DZ',
    tagline TEXT,
    "taglineAr" TEXT,
    "taglineFr" TEXT,
    "taglineEn" TEXT,
    "logoUrl" TEXT,
    phone1 TEXT DEFAULT '+213 550 12 34 56',
    phone2 TEXT DEFAULT '+213 770 98 76 54',
    whatsapp TEXT DEFAULT '+213550123456',
    email TEXT DEFAULT 'contact@kadex-dz.com',
    "adminEmail" TEXT DEFAULT 'admin@nacer.dz',
    "adminPassword" TEXT DEFAULT 'naceradmin#2026!Pass',
    "addressAr" TEXT DEFAULT 'حي البساتين، الشراقة (مقابل المركز التجاري)، الجزائر العاصمة',
    "addressFr" TEXT DEFAULT 'Cité Les Bosquets, Chéraga, Alger, Algérie',
    "addressEn" TEXT DEFAULT 'Les Bosquets, Cheraga, Algiers, Algeria',
    "workingHoursAr" TEXT DEFAULT 'السبت - الخميس: 08:30 صباحاً - 19:00 مساءً | الجمعة: مغلق',
    "workingHoursFr" TEXT DEFAULT 'Sam - Jeu: 08h30 - 19h00 | Vendredi: Fermé',
    "workingHoursEn" TEXT DEFAULT 'Sat - Thu: 08:30 AM - 07:00 PM | Friday: Closed',
    "googleMapsUrl" TEXT DEFAULT 'https://maps.google.com/?q=Cheraga+Algiers',
    "mapEmbedUrl" TEXT DEFAULT 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3197.830607928237!2d2.9482110764126746!3d36.76672327003784!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x128faf838423f001%3A0x6b8014522810a955!2sCheraga%2C%20Algiers%2C%20Algeria!5e0!3m2!1sen!2sdz!4v1710000000000!5m2!1sen!2sdz',
    facebook TEXT DEFAULT 'https://facebook.com',
    instagram TEXT DEFAULT 'https://instagram.com',
    tiktok TEXT DEFAULT 'https://tiktok.com',
    "heroBgType" TEXT DEFAULT 'gradient',
    "heroBgUrl" TEXT,
    "heroOverlayOpacity" NUMERIC DEFAULT 75,
    "serviceTypes" JSONB DEFAULT '[]'::jsonb
);

-- Ensure columns exist in showroom_info
ALTER TABLE public.showroom_info ADD COLUMN IF NOT EXISTS "tagline" TEXT;
ALTER TABLE public.showroom_info ADD COLUMN IF NOT EXISTS "taglineAr" TEXT;
ALTER TABLE public.showroom_info ADD COLUMN IF NOT EXISTS "taglineFr" TEXT;
ALTER TABLE public.showroom_info ADD COLUMN IF NOT EXISTS "taglineEn" TEXT;
ALTER TABLE public.showroom_info ADD COLUMN IF NOT EXISTS "logoUrl" TEXT;
ALTER TABLE public.showroom_info ADD COLUMN IF NOT EXISTS "adminEmail" TEXT;
ALTER TABLE public.showroom_info ADD COLUMN IF NOT EXISTS "adminPassword" TEXT;
ALTER TABLE public.showroom_info ADD COLUMN IF NOT EXISTS "mapEmbedUrl" TEXT;
ALTER TABLE public.showroom_info ADD COLUMN IF NOT EXISTS "heroOverlayOpacity" NUMERIC;
ALTER TABLE public.showroom_info ADD COLUMN IF NOT EXISTS "heroBgType" TEXT;
ALTER TABLE public.showroom_info ADD COLUMN IF NOT EXISTS "heroBgUrl" TEXT;
ALTER TABLE public.showroom_info ADD COLUMN IF NOT EXISTS "serviceTypes" JSONB;

-- 3. Enable Row Level Security (RLS) & Set Permissive Policies for Web App
ALTER TABLE public.cars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.showroom_info ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public all on cars" ON public.cars;
CREATE POLICY "Allow public all on cars" ON public.cars FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public all on showroom_info" ON public.showroom_info;
CREATE POLICY "Allow public all on showroom_info" ON public.showroom_info FOR ALL USING (true) WITH CHECK (true);

-- 4. Enable Realtime Publications (for instant sync between admin and showroom)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND tablename = 'cars'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.cars;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND tablename = 'showroom_info'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.showroom_info;
    END IF;
END $$;

-- 5. Storage Buckets Setup & Storage Policies (Cars & Showroom media)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES 
  ('cars', 'cars', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']),
  ('showroom', 'showroom', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/quicktime', 'video/webm'])
ON CONFLICT (id) DO UPDATE SET public = true;

-- Storage Object Public Access Policies
DROP POLICY IF EXISTS "Public Select Cars Bucket" ON storage.objects;
CREATE POLICY "Public Select Cars Bucket" ON storage.objects FOR SELECT USING (bucket_id = 'cars');

DROP POLICY IF EXISTS "Public Select Showroom Bucket" ON storage.objects;
CREATE POLICY "Public Select Showroom Bucket" ON storage.objects FOR SELECT USING (bucket_id = 'showroom');

DROP POLICY IF EXISTS "Public Insert Cars Bucket" ON storage.objects;
CREATE POLICY "Public Insert Cars Bucket" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'cars');

DROP POLICY IF EXISTS "Public Insert Showroom Bucket" ON storage.objects;
CREATE POLICY "Public Insert Showroom Bucket" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'showroom');

DROP POLICY IF EXISTS "Public Update Cars Bucket" ON storage.objects;
CREATE POLICY "Public Update Cars Bucket" ON storage.objects FOR UPDATE USING (bucket_id = 'cars') WITH CHECK (bucket_id = 'cars');

DROP POLICY IF EXISTS "Public Update Showroom Bucket" ON storage.objects;
CREATE POLICY "Public Update Showroom Bucket" ON storage.objects FOR UPDATE USING (bucket_id = 'showroom') WITH CHECK (bucket_id = 'showroom');

DROP POLICY IF EXISTS "Public Delete Cars Bucket" ON storage.objects;
CREATE POLICY "Public Delete Cars Bucket" ON storage.objects FOR DELETE USING (bucket_id = 'cars');

DROP POLICY IF EXISTS "Public Delete Showroom Bucket" ON storage.objects;
CREATE POLICY "Public Delete Showroom Bucket" ON storage.objects FOR DELETE USING (bucket_id = 'showroom');
