import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const ANAM_API_KEY = Deno.env.get("ANAM_API_KEY");
    if (!ANAM_API_KEY) {
      throw new Error("ANAM_API_KEY not configured");
    }

    const { persona_id } = await req.json();

    // Create a session token from Anam
    const response = await fetch("https://api.anam.ai/v1/auth/session-token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${ANAM_API_KEY}`,
      },
      body: JSON.stringify({
        persona_id: persona_id || "default",
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Anam API error: ${response.status} ${error}`);
    }

    const data = await response.json();

    return new Response(JSON.stringify({ session_token: data.session_token }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
