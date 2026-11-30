// ไฟล์: functions/api/admin/moderation.ts
import { verifyAdminCookie } from "./auth";

interface Env {
  DB: any;
  BUCKET: any;
  ADMIN_SESSION_SECRET: string;
}

const VALID_CATEGORIES = [
  "food", "leaves", "plastic", "paper", "glass", "can", "general", "hazardous",
];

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
  if (!env.DB) return jsonRes({ error: "ยังไม่ได้ผูก D1 Binding ชื่อ DB" }, 500);

  try {
    const { searchParams } = new URL(request.url);
    const moo = searchParams.get("moo") || "all";
    const category = searchParams.get("category") || "all";
    const date = searchParams.get("date") || "";
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const limit = 20;
    const offset = (page - 1) * limit;

    let where = "WHERE 1=1";
    const params: any[] = [];

    if (moo !== "all" && ["1", "2", "3", "4", "5", "6", "7"].includes(moo)) {
      where += " AND h.moo = ?";
      params.push(Number(moo));
    }
    if (category !== "all" && VALID_CATEGORIES.includes(category)) {
      where += " AND r.category_id = ?";
      params.push(category);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      where += " AND r.record_date = ?";
      params.push(date);
    }

    const countStmt = env.DB.prepare(
      `SELECT COUNT(r.id) AS total
       FROM waste_records r
       INNER JOIN households h ON h.id = r.household_id
       ${where}`
    ).bind(...params);

    const listStmt = env.DB.prepare(
      `SELECT r.id, r.household_id, r.category_id, r.record_date, r.images, r.weight_kg, r.points, r.created_at,
              h.house_number, h.moo
       FROM waste_records r
       INNER JOIN households h ON h.id = r.household_id
       ${where}
       ORDER BY r.record_date DESC, r.id DESC
       LIMIT ? OFFSET ?`
    ).bind(...params, limit, offset);

    const [countRes, listRes] = await env.DB.batch([countStmt, listStmt]);
    const total = Number(countRes?.results?.[0]?.total) || 0;
    const records = (listRes?.results || []).map((r: any) => ({
      ...r,
      weight_kg: Number(r.weight_kg) || 0,
      images: JSON.parse(r.images || "[]"),
    }));

    return jsonRes({ records, total, page, totalPages: Math.ceil(total / limit) || 1 });
  } catch {
    return jsonRes({ error: "ไม่สามารถดึงรายการบันทึกได้" }, 500);
  }
};

export const onRequestPost = async (context: { request: Request; env: Env }) => {
  const { request, env } = context;
  if (!(await verifyAdminCookie(request, env.ADMIN_SESSION_SECRET))) {
    return jsonRes({ error: "กรุณาเข้าสู่ระบบเจ้าหน้าที่ก่อน" }, 401);
  }
  if (!env.DB) return jsonRes({ error: "ยังไม่ได้ผูก D1 Binding ชื่อ DB" }, 500);

  try {
    const body: any = await request.json();
    const recordId = Number(body.recordId);
    if (!Number.isInteger(recordId) || recordId <= 0) {
      return jsonRes({ error: "รหัสรายการไม่ถูกต้อง" }, 400);
    }

    const row = await env.DB.prepare(
      "SELECT id, household_id, images FROM waste_records WHERE id = ?1 LIMIT 1"
    )
      .bind(recordId)
      .first();

    if (!row) return jsonRes({ error: "ไม่พบรายการนี้ในระบบ" }, 404);

    // ย้ายรูปทั้งหมดของรายการนี้เข้า trash/ บน R2
    if (env.BUCKET) {
      const clientIp = request.headers.get("CF-Connecting-IP") || "admin";
      let urls: string[] = [];
      try {
        urls = JSON.parse(row.images || "[]");
      } catch {}

      for (const url of urls) {
        if (typeof url === "string" && url.startsWith("/api/image?key=")) {
          const r2Key = decodeURIComponent(url.slice("/api/image?key=".length));
          if (!r2Key.includes("..") && !r2Key.startsWith("trash/")) {
            const obj = await env.BUCKET.get(r2Key);
            if (obj) {
              await env.BUCKET.put(`trash/${r2Key}`, obj.body, {
                httpMetadata: obj.httpMetadata,
                customMetadata: {
                  deletedAt: new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString(),
                  deletedByIp: `ADMIN (${clientIp})`,
                  householdId: String(row.household_id),
                  originalKey: r2Key,
                },
              });
              await env.BUCKET.delete(r2Key);
            }
          }
        }
      }
    }

    await env.DB.prepare("DELETE FROM waste_records WHERE id = ?1").bind(recordId).run();
    return jsonRes({ success: true });
  } catch {
    return jsonRes({ error: "ไม่สามารถลบรายการได้" }, 500);
  }
};