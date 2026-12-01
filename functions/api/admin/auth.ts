// ไฟล์: functions/api/admin/auth.ts
interface Env {
  ADMIN_USERNAME: string;
  ADMIN_PASSWORD: string;
  ADMIN_SESSION_SECRET: string;
}

const COOKIE_NAME = "sanklang_admin_session";
const SESSION_MAX_AGE = 60 * 60 * 8; // 8 ชั่วโมง
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function checkBruteForce(ip: string): boolean {
  const now = Date.now();
  if (loginAttempts.size > 5000) {
    for (const [k, v] of loginAttempts.entries()) {
      if (now > v.resetAt) loginAttempts.delete(k);
    }
  }
  const rec = loginAttempts.get(ip);
  if (!rec || now > rec.resetAt) return true;
  return rec.count < 5;
}

function recordFailedAttempt(ip: string) {
  const now = Date.now();
  const rec = loginAttempts.get(ip);
  if (!rec || now > rec.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    rec.count += 1;
  }
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hmacSign(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function verifyAdminCookie(request: Request, secret: string): Promise<boolean> {
  if (!secret) return false;
  const cookieHeader = request.headers.get("Cookie") || "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]+)`));
  if (!match) return false;

  let token = "";
  try {
    token = decodeURIComponent(match[1]);
  } catch {
    return false;
  }
  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [payloadB64, sigHex] = parts;
  const expectedSig = await hmacSign(payloadB64, secret);
  if (!timingSafeEqual(sigHex, expectedSig)) return false;

  try {
    const payload = JSON.parse(atob(payloadB64));
    return typeof payload.exp === "number" && Date.now() < payload.exp;
  } catch {
    return false;
  }
}

// GET: ตรวจสอบสิทธิ์
export const onRequestGet = async (context: { request: Request; env: Env }) => {
  const ok = await verifyAdminCookie(context.request, context.env.ADMIN_SESSION_SECRET);
  return new Response(JSON.stringify({ authenticated: ok }), {
    status: ok ? 200 : 401,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
};

// POST: เข้าสู่ระบบ / ออกจากระบบ
export const onRequestPost = async (context: { request: Request; env: Env }) => {
  const { request, env } = context;
  const isHttps = request.url.startsWith("https://");
  const secureFlag = isHttps ? "; Secure" : "";

  try {
    const body: any = await request.json();
    const action = String(body.action || "");

if (action === "logout") {
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Set-Cookie": `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureFlag}`,
        },
      });
    }

    if (action === "login") {
      const clientIp = request.headers.get("CF-Connecting-IP") || "127.0.0.1";
      if (!checkBruteForce(clientIp)) {
        return new Response(
          JSON.stringify({ error: "ใส่ข้อมูลผิดเกินกำหนด กรุณารอ 15 นาทีแล้วลองใหม่" }),
          { status: 429, headers: { "Content-Type": "application/json" } }
        );
      }

      if (!env.ADMIN_USERNAME || !env.ADMIN_PASSWORD || !env.ADMIN_SESSION_SECRET) {
        return new Response(
          JSON.stringify({ error: "ยังไม่ได้ตั้งค่า ADMIN_USERNAME, ADMIN_PASSWORD หรือ ADMIN_SESSION_SECRET" }),
          { status: 500, headers: { "Content-Type": "application/json" } }
        );
      }

      const inputUsername = String(body.username || "").trim();
      const inputPassword = String(body.password || "");

      // ตรวจทั้งสองค่าก่อนสรุปผล เพื่อป้องกันการจับเวลาเดาว่าชื่อผู้ใช้มีจริงหรือไม่
      const isUserMatch = timingSafeEqual(inputUsername, env.ADMIN_USERNAME);
      const isPassMatch = timingSafeEqual(inputPassword, env.ADMIN_PASSWORD);

      if (!isUserMatch || !isPassMatch) {
        recordFailedAttempt(clientIp);
        return new Response(
          JSON.stringify({ error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" }),
          { status: 401, headers: { "Content-Type": "application/json" } }
        );
      }

      loginAttempts.delete(clientIp);
      const payloadB64 = btoa(
        JSON.stringify({
          role: "admin",
          username: env.ADMIN_USERNAME,
          exp: Date.now() + SESSION_MAX_AGE * 1000,
        })
      );
      const sigHex = await hmacSign(payloadB64, env.ADMIN_SESSION_SECRET);
      const token = `${payloadB64}.${sigHex}`;

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Set-Cookie": `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE}${secureFlag}`,
        },
      });
    }

    return new Response(JSON.stringify({ error: "คำสั่งไม่ถูกต้อง" }), { status: 400 });
  } catch {
    return new Response(JSON.stringify({ error: "เกิดข้อผิดพลาดในระบบ" }), { status: 500 });
  }
};