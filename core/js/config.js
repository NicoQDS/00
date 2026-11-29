/*
 * =============================================================================
 * core/js/config.js — the address and public key of our Supabase project
 * =============================================================================
 *
 * WHAT THIS FILE IS
 *   The two values the app needs to talk to our Supabase project. Nothing else.
 *
 * WHO USES IT
 *   Only core/js/supabase.js, which opens the connection with these values.
 *
 * WHERE TO FIND THE VALUES (GUIDE.md step 2.7)
 *   Supabase dashboard → your project → "Project Settings" → "API Keys" (or "API",
 *   or the "Connect" button at the top):
 *     - SUPABASE_URL:      the "Project URL", like https://abcdefgh.supabase.co
 *     - SUPABASE_ANON_KEY: the "publishable" key (starts with sb_publishable_...)
 *                          or, on older projects, the "anon public" key
 *                          (a long text starting with eyJ...).
 *   NEVER paste the "secret" / "service_role" key here: that one bypasses all
 *   security rules and must stay private.
 *
 * WHY IT'S OK THAT THIS KEY IS PUBLIC
 *   This file is visible to anyone (the code is on GitHub and in every browser).
 *   That's by design: the publishable/anon key only lets someone *ask* the
 *   database. What they actually get is decided by the security rules (RLS) in
 *   supabase/00-core.sql and supabase/calendar.sql: without logging in as Nico or
 *   Cri, the answer is always "nothing".
 *
 * "export const" means: this value can be imported (used) by other files.
 * =============================================================================
 */

// Project URL. Replace the text between the quotes.
export const SUPABASE_URL = 'https://fkitgnjttpmllparribk.supabase.co';

// Publishable (or anon public) key. Replace the text between the quotes.
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZraXRnbmp0dHBtbGxwYXJyaWJrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NDY4NDQsImV4cCI6MjExMTUyMjg0NH0.jIw2FPcvcrwhZ7LEwkn2OtL3tUnRTZhAfgFGDtPDos4';
