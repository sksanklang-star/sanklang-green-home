// ไฟล์: functions/api/admin/trash.ts
import { verifyAdminCookie } from "./auth";

interface Env {
  BUCKET: any;
  ADMIN_SESSION_SECRET: string;
}

function jsonRes(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export const onRequestGet = async (context: { request: Request; env: Env }) => {
  const { request, env } = context;
  if (!(await verifyAdminCookie(request, env.ADMIN_SESSION_SECRET))) {
    return jsonRes({ error: "กรุณาเข้าสู่ระบบเจ้าหน้าที่ก่อน" }, 401);
  }
  if (!env.BUCKET) return jsonRes({ error: "ยังไม่ได้ผูก R2 Bucket ชื่อ BUCKET" }, 500);

  const { searchParams } = new URL(request.url);
  const key = searchParams.get("key");

  // โหมด 1: ดึงรูปภาพใน trash/ มาแสดง (เฉพาะ Admin เท่านั้น)
  if (key) {
    if (!key.startsWith("trash/") || key.includes("..")) {
      return jsonRes({ error: "ไม่อนุญาตให้เข้าถึงไฟล์นี้" }, 400);
    }
    const obj = await env.BUCKET.get(key);
    if (!obj) return new Response("Not Found", { status: 404 });

    return new Response(obj.body, {
      status: 200,
      headers: {
        "Content-Type": obj.httpMetadata?.contentType || "image/jpeg",
        "Cache-Control": "private, max-age=300",
      },
    });
  }

  // โหมด 2: ดึงรายชื่อไฟล์ทั้งหมดในโฟลเดอร์ trash/ พร้อม customMetadata
  try {
    const listed = await env.BUCKET.list({
      prefix: "trash/",
      limit: 100,
      include: ["customMetadata"],
    });

    const items = (listed.objects || [])
      .map((obj: any) => ({
        key: obj.key,
        size: obj.size,
        uploaded: obj.uploaded,
        deletedAt: obj.customMetadata?.deletedAt || obj.uploaded,
        deletedByIp: obj.customMetadata?.deletedByIp || "-",
        householdId: obj.customMetadata?.householdId || "-",
        originalKey: obj.customMetadata?.originalKey || obj.key.replace(/^trash\//, ""),
      }))
      .sort((a: any, b: any) => (a.deletedAt < b.deletedAt ? 1 : -1));

    return jsonRes({ items });
  } catch {
    return jsonRes({ error: "ไม่สามารถดึงรายการถังขยะได้" }, 500);
  }
};

// POST: ลบไฟล์ออกจาก trash/ ถาวร
export const onRequestPost = async (context: { request: Request; env: Env }) => {
  const { request, env } = context;
  if (!(await verifyAdminCookie(request, env.ADMIN_SESSION_SECRET))) {
    return jsonRes({ error: "กรุณาเข้าสู่ระบบเจ้าหน้าที่ก่อน" }, 401);
  }
  if (!env.BUCKET) return jsonRes({ error: "ยังไม่ได้ผูก R2 Bucket" }, 500);

  try {
    const body: any = await request.json();
    const key = String(body.key || "");
    if (!key.startsWith("trash/") || key.includes("..")) {
      return jsonRes({ error: "คีย์ไฟล์ไม่ถูกต้อง" }, 400);
    }
    await env.BUCKET.delete(key);
    return jsonRes({ success: true });
  } catch {
    return jsonRes({ error: "ไม่สามารถลบไฟล์ได้" }, 500);
  }
};