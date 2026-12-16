const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};
function json(data, status=200) {
  return new Response(JSON.stringify(data), {status, headers:{...cors,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null,{status:204,headers:cors});
    if (url.pathname !== "/api/generate" || request.method !== "POST") return json({error:"Not found"},404);
    if (!env.GEMINI_API_KEY) return json({error:"Cloud AI is not configured yet. Add the GEMINI_API_KEY secret to the Worker."},503);
    let body;
    try { body = await request.json(); } catch { return json({error:"Invalid JSON request"},400); }
    const prompt = typeof body.prompt === "string" ? body.prompt.slice(0,30000) : "";
    if (!prompt.trim()) return json({error:"Please enter a prompt."},400);
    const model = body.model === "gemini-2.5-flash" ? body.model : "gemini-2.5-flash";
    try {
      const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent?key="+encodeURIComponent(env.GEMINI_API_KEY), {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:0.35,maxOutputTokens:8192}})
      });
      const result = await upstream.json();
      if (!upstream.ok) return json({error:result.error?.message || "Gemini request failed ("+upstream.status+")"},502);
      const text = (result.candidates?.[0]?.content?.parts || []).map(p=>p.text||"").join("\n");
      if (!text) return json({error:"The AI returned an empty response. Try again."},502);
      return json({text});
    } catch (e) { return json({error:"Could not reach the cloud AI provider."},502); }
  }
};