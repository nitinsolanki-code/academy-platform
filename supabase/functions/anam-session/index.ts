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
    const ELEVENLABS_API_KEY = Deno.env.get("ELEVENLABS_API_KEY");

    if (!ANAM_API_KEY) {
      throw new Error("ANAM_API_KEY not configured");
    }

    const body = await req.json();
    const avatarId = body.avatarId || body.avatar_id || body.persona_id;
    const agentId = body.agentId || body.agent_id;
    const mode = body.mode || "integrated"; // "integrated" (ElevenLabs+Anam) or "passthrough" (video only)

    if (!avatarId) {
      return new Response(JSON.stringify({ error: "avatarId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let sessionTokenBody: Record<string, unknown>;

    if (mode === "integrated" && ELEVENLABS_API_KEY && agentId) {
      // === SERVER-SIDE ELEVENLABS INTEGRATION ===
      // Anam manages the ElevenLabs connection — single audio+video stream
      // Ref: https://anam.ai/docs/integrations/elevenlabs/agents

      // Step 1: Get signed URL from ElevenLabs
      const elUrl = `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agentId)}`;
      const elRes = await fetch(elUrl, {
        headers: {
          "xi-api-key": ELEVENLABS_API_KEY,
          "Cache-Control": "no-store",
        },
      });

      if (!elRes.ok) {
        const elErr = await elRes.text();
        throw new Error(`ElevenLabs signed URL failed (${elRes.status}): ${elErr}`);
      }

      const { signed_url: signedUrl } = await elRes.json();

      if (!signedUrl) {
        throw new Error("ElevenLabs returned no signed_url");
      }

      // Step 2: Create Anam session token with ElevenLabs agent settings
      sessionTokenBody = {
        maxSessions: 3,
        expiresInSeconds: 300,
        personaConfig: {
          avatarId,
          avatarModel: "cara-4.1-express",
          directorNotes: {
            style: "warm",
            expressivity: 0.5,
          },
        },
        environment: {
          elevenLabsAgentSettings: {
            signedUrl,
            agentId,
          },
        },
      };

      console.log("Creating integrated Anam+ElevenLabs session");
    } else {
      // === AUDIO PASSTHROUGH MODE ===
      // Anam renders video only, audio handled separately
      sessionTokenBody = {
        personaConfig: {
          avatarId,
          enableAudioPassthrough: true,
        },
      };

      console.log("Creating audio passthrough session");
    }

    // Create Anam session token
    const anamRes = await fetch("https://api.anam.ai/v1/auth/session-token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${ANAM_API_KEY}`,
      },
      body: JSON.stringify(sessionTokenBody),
    });

    const anamText = await anamRes.text();

    if (!anamRes.ok) {
      throw new Error(`Anam API ${anamRes.status}: ${anamText}`);
    }

    let anamData;
    try {
      anamData = JSON.parse(anamText);
    } catch {
      throw new Error(`Anam returned non-JSON: ${anamText.substring(0, 200)}`);
    }

    const token = anamData.sessionToken || anamData.session_token || anamData.token;

    if (!token) {
      throw new Error(`No token in Anam response. Keys: ${Object.keys(anamData).join(", ")}`);
    }

    return new Response(JSON.stringify({
      session_token: token,
      mode: mode === "integrated" && ELEVENLABS_API_KEY && agentId ? "integrated" : "passthrough",
    }), {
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
