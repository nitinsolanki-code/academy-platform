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
      throw new Error("ANAM_API_KEY not configured in Supabase secrets");
    }

    const body = await req.json();
    const avatarId = body.avatarId || body.avatar_id || body.persona_id;

    if (!avatarId) {
      return new Response(JSON.stringify({ error: "avatarId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Create ephemeral session token with audio passthrough enabled
    // This lets Anam provide video only while ElevenLabs handles voice
    const response = await fetch("https://api.anam.ai/v1/auth/session-token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${ANAM_API_KEY}`,
      },
      body: JSON.stringify({
        personaConfig: {
          avatarId: avatarId,
          enableAudioPassthrough: true,
        },
      }),
    });

    const responseText = await response.text();

    if (!response.ok) {
      throw new Error(`Anam API ${response.status}: ${responseText}`);
    }

    let data;
    try {
      data = JSON.parse(responseText);
    } catch {
      throw new Error(`Anam API returned non-JSON: ${responseText.substring(0, 200)}`);
    }

    const token = data.sessionToken || data.session_token || data.token || data.access_token;

    if (!token) {
      throw new Error(`Anam API returned no token. Keys: ${Object.keys(data).join(', ')}. Response: ${responseText.substring(0, 300)}`);
    }

    return new Response(JSON.stringify({ session_token: token }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("anam-session error:", err.message);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
