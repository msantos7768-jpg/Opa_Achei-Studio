import sharp from "sharp";
import { readFile } from "node:fs/promises";
const key = process.env.GEMINI_API_KEY;
const small = await sharp(await readFile("seed/storage/products/photo-9b0b81e0_74af388b.jpg")).resize(512, 512, { fit: "inside" }).jpeg({ quality: 80 }).toBuffer();
const b64 = small.toString("base64");
const models = ["gemini-3.8-flash", "gemini-3-flash-preview", "gemini-3.1-flash-lite", "gemini-4-argon"];
for (const model of models) {
  for (const withImage of [false, true]) {
    const parts = [{ text: withImage ? "O que é este objeto? Responda em 5 palavras." : "Diga ok." }];
    if (withImage) parts.push({ inlineData: { mimeType: "image/jpeg", data: b64 } });
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { maxOutputTokens: 60 } }),
    });
    const j = await r.json().catch(() => ({}));
    const txt = j?.candidates?.[0]?.content?.parts?.map(p => p.text).filter(Boolean).join(" ") ?? "";
    console.log(model, withImage ? "img" : "txt", r.status, (txt || j?.error?.status || "").slice(0, 60));
  }
}
