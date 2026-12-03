import "server-only";

const BRAND_NAVY = "#13263A";
const BRAND_TEAL = "#0B6E6E";

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function layout(title: string, bodyHtml: string): string {
  return `<!doctype html><html><body style="margin:0;background:#F4F7F8;font-family:Inter,Arial,sans-serif;color:${BRAND_NAVY}">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;padding:32px">
<tr><td><img src="${siteUrl()}/visionsure-logo.png" alt="VisionSure" width="196" height="30" style="display:block;border:0;height:30px;width:auto"></td></tr>
<tr><td style="padding-top:20px;font-size:22px;font-weight:700">${esc(title)}</td></tr>
<tr><td style="padding-top:12px;font-size:15px;line-height:1.55">${bodyHtml}</td></tr>
<tr><td style="padding-top:28px;font-size:12px;color:#4A5A6A">You're receiving this because you played VisionSure's game at NHRD 2026 and agreed to be contacted.</td></tr>
</table></td></tr></table></body></html>`;
}

export function button(href: string, label: string): string {
  return `<a href="${esc(href)}" style="display:inline-block;margin-top:16px;background:${BRAND_TEAL};color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600">${esc(label)}</a>`;
}

export { esc };

export async function sendEmail(to: string | string[], subject: string, html: string): Promise<boolean> {
  const recipients = (Array.isArray(to) ? to : [to]).map((t) => t.trim()).filter(Boolean);
  if (!recipients.length) return false;
  const key = process.env.RESEND_API_KEY;
  const from = process.env.FROM_EMAIL || "VisionSure <onboarding@resend.dev>";
  if (!key) {
    console.log(`[email:dry-run] to=${recipients.join(",")} subject="${subject}"`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: recipients, subject, html }),
    });
    if (!res.ok) console.error("[email] send failed", res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error("[email] send error", e);
    return false;
  }
}
