// Quill — Supabase configuration
// Replace REPLACE_ME values with your project credentials from:
// https://app.supabase.com → Project Settings → API
window.QUILL_CONFIG = {
  supabaseUrl: 'https://sdfriqnsjhbqibwfdcrj.supabase.co',
  supabaseAnonKey: 'sb_publishable_Q1X-j5y5AJ3syej6damaAg_x2kdjUjO'
};

// Initialize Supabase client only when credentials are set
(function () {
  const cfg = window.QUILL_CONFIG;
  if (cfg.supabaseUrl !== 'REPLACE_ME' && cfg.supabaseAnonKey !== 'REPLACE_ME') {
    window._sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true }
    });
  }
})();
