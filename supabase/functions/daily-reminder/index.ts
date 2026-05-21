import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

serve(async (req) => {
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "https://ofyocawcybfwaoyionyt.supabase.co",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9meW9jYXdjeWJmd2FveWlvbnl0Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1NzI1MzcwMCwiZXhwIjoyMDcyODI5NzAwfQ.FyladfOXEjA8hP8A7Z-QCCzV8TUDolJji47N8fZAFcA"
  );

  try {
    const { data: tokens, error: fetchError } = await supabaseClient
      .from('user_push_tokens')
      .select('expo_push_token');

    if (fetchError) throw fetchError;
    if (!tokens || tokens.length === 0) return new Response("No tokens");

    // --- NEW LOGIC: GROUP BY EXPERIENCE ID ---
    // Expo tokens are usually unique to the project they were generated in.
    // We will send messages one by one to ensure different projects don't clash.
    
    const results = [];
    
    for (const tokenEntry of tokens) {
      if (!tokenEntry.expo_push_token) continue;

      try {
        const res = await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: tokenEntry.expo_push_token,
            title: '☀️ Good Morning!',
            body: 'Time to settle up! Check your change and transact with MyChangeX today.',
            sound: 'default',
            data: { screen: 'Home' },
          }),
        });
        const data = await res.json();
        results.push(data);
      } catch (err) {
        console.error(`Error sending to ${tokenEntry.expo_push_token}:`, err.message);
      }
    }

    return new Response(JSON.stringify({ success: true, processed: results.length }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
})