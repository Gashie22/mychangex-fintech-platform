import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

serve(async (req) => {
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "https://ofyocawcybfwaoyionyt.supabase.co",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9meW9jYXdjeWJmd2FveWlvbnl0Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1NzI1MzcwMCwiZXhwIjoyMDcyODI5NzAwfQ.FyladfOXEjA8hP8A7Z-QCCzV8TUDolJji47N8fZAFcA"
  );

  try {
    // 1. Get the current day of the week in Harare time (0 = Sunday, 1 = Monday, etc.)
    // Note: If your database server handles UTC, this will accurately track days.
    const dayOfWeek = new Date().getDay();

    // 2. Define our weekly messaging matrix
    const messagesByDay = [
      { title: "☀️ Happy Sunday!", body: "Plan your weekly budget early. Check your change on MyChangeX!" },
      { title: "🚀 Monday Motivation", body: "New week, new transactions! Don't forget to settle up your balances today." },
      { title: "💼 Tuesday Check-in", body: "Keep your records tidy. Track your change and airtime purchases easily." },
      { title: "🐫 Wednesday Wind-down", body: "Halfway through the week! Settle up your quick debts with MyChangeX." },
      { title: "📈 Thursday Tracker", body: "Are your balances matching up? Open your wallet to confirm your change." },
      { title: "🎉 Friday Feeling!", body: "Time to wrap up the week. Make your weekend airtime runs smoothly right now." },
      { title: "🛒 Saturday Shopping", body: "Out and about running errands? Use MyChangeX to manage your small change seamlessly." }
    ];

    const todaysTemplate = messagesByDay[dayOfWeek];

    // 3. Query tokens AND join the profiles/users table to get the username
    // Note: Adjust 'profiles(username)' if your user profile table name is different
    const { data: tokens, error: fetchError } = await supabaseClient
      .from('user_push_tokens')
      .select(`
        expo_push_token,
        profiles (
          username
        )
      `);

    if (fetchError) throw fetchError;
    if (!tokens || tokens.length === 0) return new Response("No tokens");

    const results = [];
    
    for (const tokenEntry of tokens) {
      if (!tokenEntry.expo_push_token) continue;

      // Extract the username safely. Fallback to "there" if it's blank.
      const rawName = tokenEntry.profiles?.username || "";
      const formattedName = rawName ? ` ${rawName}` : ""; 
      
      // Personalize the text template
      const personalizedBody = `Hey${formattedName}! ${todaysTemplate.body}`;

      try {
        const res = await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: tokenEntry.expo_push_token,
            title: todaysTemplate.title,
            body: personalizedBody,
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

    return new Response(JSON.stringify({ success: true, processed: results.length, dayIndex: dayOfWeek }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
})