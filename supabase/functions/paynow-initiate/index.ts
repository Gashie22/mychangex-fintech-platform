import { serve } from "https://deno.land/std@0.177.0/http/server.ts"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { payload } = await req.json();
    const integrationKey = "052052cf-4273-434c-a88f-08f0c23ab422";

    const fields = [
      "resulturl", "returnurl", "reference", "amount", "id", 
      "additionalinfo", "authemail", "phone", "method", "status"
    ];

    let stringToHash = "";
    fields.forEach((key) => {
      // We force everything to a string and trim it
      const value = payload[key] ? String(payload[key]).trim() : "";
      stringToHash += value;
    });

    stringToHash += integrationKey;

    // CHECK THIS LOG IN SUPABASE
    console.log("🔐 HASHING_STRING_START >>>" + stringToHash + "<<< HASHING_STRING_END");

    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest("SHA-512", encoder.encode(stringToHash));
    const hash = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("").toUpperCase();

    return new Response(JSON.stringify({ hash }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});