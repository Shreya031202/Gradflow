const SUPABASE_URL = 'https://hmkqqmrwxynmaonqpskp.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imhta3FxbXJ3eHlubWFvbnFwc2twIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY3ODE5MDMsImV4cCI6MjA5MjM1NzkwM30.Asoe6Hw7YHkzretJR_wgp66urZWcnnVIearZkLGzLL8';

window.sbClient = null;
try {
  if (window.supabase) {
    window.sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  } else {
    console.error("Supabase CDN not loaded.");
  }
} catch (err) {
  console.error("Supabase init error (likely an invalid key):", err);
}
