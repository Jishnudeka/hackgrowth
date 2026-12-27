import { put } from "@vercel/blob";
import { randomUUID } from "node:crypto";

const clean = (v, max) => String(v ?? "").trim().slice(0, max);

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  const b = req.body && typeof req.body === "object" ? req.body : {};
  const wantsJson = String(req.headers.accept || "").includes("application/json");
  const done = (code, error) => {
    if (wantsJson) return res.status(code).json(error ? { error } : { ok: true });
    res.setHeader("Location", error ? `${b.role ? "/hiring" : "/"}?error=1#clip` : `${b.role ? "/hiring" : "/"}?sent=1#clip`);
    return res.status(303).end();
  };
  if (clean(b.company, 10)) return done(200); // hidden field, only bots fill it

  const lead = {
    name: clean(b.name, 120),
    email: clean(b.email, 200),
    ...(b.role ? { video: clean(b.video, 600) } : { product: clean(b.product || b.video, 600), launch: clean(b.launch, 2000) }),
    wantsCall: b.call === "1",
    role: clean(b.role, 60),
    at: new Date().toISOString(),
  };
  if (!lead.name) return done(400, "Add your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) return done(400, "Check your email address.");
  const link = lead.role ? lead.video : lead.product;
  if (!link && !lead.wantsCall) return done(400, lead.role ? "Add a link to your work." : "Add a link to your product.");
  if (!lead.role && !lead.launch && !lead.wantsCall) return done(400, "Tell us what you're launching, and when.");
  if (link && !/^https?:\/\/\S+\.\S+/i.test(link)) return done(400, "The link should start with https://");

  try {
    await put(`${lead.role ? "hiring" : "requests"}/${lead.at.replace(/[:.]/g, "-")}-${randomUUID().slice(0, 8)}.json`, JSON.stringify(lead, null, 2), {
      access: "private",
      contentType: "application/json",
    });
    return done(200);
  } catch (e) {
    console.error("Could not save request:", e?.name, e?.message);
    return done(500, "That didn't send. Try again, or message @joinHackyard on X.");
  }
}
