# Xtrendz architecture

Xtrendz is a standalone frontend rendered from a Supabase-backed source of truth. The browser uses Supabase Auth, PostgREST, and Realtime with the public anon key; row-level security remains the authorization boundary.

The UI preserves the existing dark chrome social-app design and demo interactions while replacing feed, social, notifications, conversations, messages, and RTC-session state with backend reads and writes whenever an authenticated session is present. Feature media uses user-scoped storage paths and application metadata rather than hardcoded ownership.
