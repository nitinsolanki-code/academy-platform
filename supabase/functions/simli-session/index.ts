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
    const SIMLI_API_KEY = Deno.env.get("SIMLI_API_KEY");
    if (!SIMLI_API_KEY) {
      throw new Error("SIMLI_API_KEY not configured");
    }

    const body = await req.json();
    const faceId = body.faceId || body.face_id;
    const maxSessionLength = body.maxSessionLength || 1800; // 30 min default
    const handleSilence = body.handleSilence !== undefined ? body.handleSilence : true;

    if (!faceId) {
      return new Response(JSON.stringify({ error: "faceId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Create Simli session token
    const res = await fetch("https://api.simli.ai/compose/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-simli-api-key": SIMLI_API_KEY,
      },
      body: JSON.stringify({
        faceId,
        maxSessionLength,
        maxIdleTime: 300,
        handleSilence, // true = Simli handles idle animation during silence
      }),
    });

    const resText = await res.text();

    if (!res.ok) {
      throw new Error(`Simli API ${res.status}: ${resText}`);
    }

    let data;
    try {
      data = JSON.parse(resText);
    } catch {
      throw new Error(`Simli returned non-JSON: ${resText.substring(0, 200)}`);
    }

    const token = data.session_token || data.sessionToken || data.token;

    if (!token) {
      throw new Error(`No token in Simli response. Keys: ${Object.keys(data).join(", ")}`);
    }

    return new Response(JSON.stringify({ session_token: token }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("simli-session error:", err.message);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
