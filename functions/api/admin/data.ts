// ไฟล์: functions/api/admin/data.ts (Cloudflare Pages)
import { verifyAdminCookie } from "./auth";

interface Env {
  DB: any;
  BUCKET?: any; // 👈 เพิ่มบรรทัดนี้เข้าไปครับ
  ADMIN_SESSION_SECRET: string;
}

const DEFAULT_BASE_HOUSEHOLDS: Record<number, number> = {
  1: 1000, 2: 1000, 3: 700, 4: 700, 5: 900, 6: 600, 7: 500,
};

const HOUSE_NO_REGEX = /^[0-9]{1,5}(\/[0-9]{1,4})?$/;

function jsonRes(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

// =========================================================
// GET: ดึงข้อมูลตาม ?type=overview | households | settings
// =========================================================
export const onRequestGet = async (context: { request: Request; env: Env }) => {
  const { request, env } = context;

  const isAuth = await verifyAdminCookie(request, env.ADMIN_SESSION_SECRET);
  if (!isAuth) return jsonRes({ error: "กรุณาเข้าสู่ระบบเจ้าหน้าที่ก่อน" }, 401);
  if (!env.DB) return jsonRes({ error: "ยังไม่ได้ผูก D1 Binding ชื่อ DB" }, 500);

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "overview";

  try {
    // 1. ภาพรวม Dashboard
    if (type === "overview") {
      const nowThai = new Date(Date.now() + 7 * 60 * 60 * 1000);
      const todayStr = nowThai.toISOString().split("T")[0];
      const monthStartStr = `${todayStr.slice(0, 7)}-01`;

      const [todayRes, monthRes, pendingRes, villageRes, settingsRes] = await env.DB.batch([
        env.DB.prepare(
          "SELECT COUNT(id) AS cnt, ROUND(COALESCE(SUM(weight_kg), 0), 2) AS kg FROM waste_records WHERE record_date = ?1"
        ).bind(todayStr),
        env.DB.prepare(
          "SELECT COUNT(DISTINCT household_id) AS houses, COUNT(id) AS cnt, ROUND(COALESCE(SUM(weight_kg), 0), 2) AS kg FROM waste_records WHERE record_date >= ?1 AND record_date <= ?2"
        ).bind(monthStartStr, todayStr),
        env.DB.prepare(
          "SELECT COUNT(id) AS cnt FROM household_reports WHERE status = 'pending'"
        ),
        env.DB.prepare(
          `SELECT h.moo AS moo, COUNT(DISTINCT r.household_id) AS participating,
                  COUNT(r.id) AS records, ROUND(COALESCE(SUM(r.weight_kg), 0), 2) AS kg
           FROM households h
           INNER JOIN waste_records r ON r.household_id = h.id
           WHERE r.record_date >= ?1 AND r.record_date <= ?2
           GROUP BY h.moo`
        ).bind(monthStartStr, todayStr),
        env.DB.prepare("SELECT value FROM app_settings WHERE key = 'base_households' LIMIT 1"),
      ]);

      let baseMap = { ...DEFAULT_BASE_HOUSEHOLDS };
      const settingRow = settingsRes?.results?.[0];
      if (settingRow?.value) {
        try {
          const parsed = JSON.parse(settingRow.value);
          for (let m = 1; m <= 7; m++) {
            if (Number(parsed[m]) > 0) baseMap[m] = Number(parsed[m]);
          }
        } catch {}
      }

      const vLookup = new Map<number, any>();
      for (const r of villageRes?.results || []) {
        vLookup.set(Number(r.moo), r);
      }

      const villages = [1, 2, 3, 4, 5, 6, 7].map((moo) => {
        const base = baseMap[moo] || 0;
        const row = vLookup.get(moo);
        const participating = Number(row?.participating) || 0;
        return {
          moo,
          baseHouseholds: base,
          participating,
          percent: base > 0 ? Number(((participating / base) * 100).toFixed(1)) : 0,
          records: Number(row?.records) || 0,
          weightKg: Number(row?.kg) || 0,
        };
      });

      return jsonRes({
        today: {
          date: todayStr,
          records: Number(todayRes?.results?.[0]?.cnt) || 0,
          weightKg: Number(todayRes?.results?.[0]?.kg) || 0,
        },
        month: {
          participatingHouseholds: Number(monthRes?.results?.[0]?.houses) || 0,
          records: Number(monthRes?.results?.[0]?.cnt) || 0,
          weightKg: Number(monthRes?.results?.[0]?.kg) || 0,
        },
        pendingReports: Number(pendingRes?.results?.[0]?.cnt) || 0,
        villages,
      });
    }

    // 2. รายการแจ้งแก้ไข + ค้นหาครัวเรือน
    if (type === "households") {
      const q = (searchParams.get("q") || "").trim();
      const mooFilter = searchParams.get("moo") || "all";

      const reportsStmt = env.DB.prepare(
        `SELECT r.id, r.household_id, r.detail, r.status, r.created_at,
                h.house_number, h.moo
         FROM household_reports r
         LEFT JOIN households h ON h.id = r.household_id
         ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END, r.id DESC
         LIMIT 100`
      );

      let houseSql = `
        SELECT h.id, h.house_number, h.moo, h.qgis_id, h.lat, h.lng,
               COUNT(r.id) AS record_count
        FROM households h
        LEFT JOIN waste_records r ON r.household_id = h.id
        WHERE 1=1
      `;
      const houseParams: any[] = [];
      if (mooFilter !== "all" && ["1", "2", "3", "4", "5", "6", "7"].includes(mooFilter)) {
        houseSql += " AND h.moo = ?";
        houseParams.push(Number(mooFilter));
      }
      if (q) {
        houseSql += " AND h.house_number LIKE ?";
        houseParams.push(`%${q}%`);
      }
      houseSql += " GROUP BY h.id ORDER BY h.moo ASC, h.id DESC LIMIT 100";

      const [reportsRes, housesRes] = await env.DB.batch([
        reportsStmt,
        env.DB.prepare(houseSql).bind(...houseParams),
      ]);

      return jsonRes({
        reports: reportsRes?.results || [],
        households: housesRes?.results || [],
      });
    }

    // 3. ดึงค่าตั้งค่าฐานครัวเรือน 7 หมู่บ้าน
    if (type === "settings") {
      const row = await env.DB.prepare(
        "SELECT value FROM app_settings WHERE key = 'base_households' LIMIT 1"
      ).first();

      let baseHouseholds = { ...DEFAULT_BASE_HOUSEHOLDS };
      if (row?.value) {
        try {
          const parsed = JSON.parse(row.value);
          for (let m = 1; m <= 7; m++) {
            if (Number(parsed[m]) > 0) baseHouseholds[m] = Number(parsed[m]);
          }
        } catch {}
      }

      return jsonRes({ baseHouseholds });
    }

    return jsonRes({ error: "ประเภทข้อมูลไม่ถูกต้อง" }, 400);
  } catch (err) {
    return jsonRes({ error: "ไม่สามารถดึงข้อมูลระบบได้" }, 500);
  }
};

// =========================================================
// POST: อัปเดตสถานะเรื่องแจ้ง / แก้ไขข้อมูลบ้าน / บันทึกตั้งค่า
// =========================================================
export const onRequestPost = async (context: { request: Request; env: Env }) => {
  const { request, env } = context;

  const isAuth = await verifyAdminCookie(request, env.ADMIN_SESSION_SECRET);
  if (!isAuth) return jsonRes({ error: "กรุณาเข้าสู่ระบบเจ้าหน้าที่ก่อน" }, 401);
  if (!env.DB) return jsonRes({ error: "ยังไม่ได้ผูก D1 Binding ชื่อ DB" }, 500);

  try {
    const body: any = await request.json();
    const action = String(body.action || "");

    // 1. เปลี่ยนสถานะเรื่องแจ้งแก้ไข (pending <-> resolved)
    if (action === "update_report_status") {
      const reportId = Number(body.reportId);
      const status = body.status === "resolved" ? "resolved" : "pending";
      if (!Number.isInteger(reportId) || reportId <= 0) {
        return jsonRes({ error: "รหัสรายการไม่ถูกต้อง" }, 400);
      }

      await env.DB.prepare("UPDATE household_reports SET status = ?1 WHERE id = ?2")
        .bind(status, reportId)
        .run();

      return jsonRes({ success: true });
    }

    // 2. แก้ไขข้อมูลครัวเรือน
    if (action === "update_household") {
      const id = Number(body.id);
      const houseNumber = String(body.house_number || "").trim();
      const moo = Number(body.moo);
      const qgisId = body.qgis_id ? String(body.qgis_id).trim().slice(0, 64) : null;
      const lat = body.lat !== "" && body.lat !== null && body.lat !== undefined ? Number(body.lat) : null;
      const lng = body.lng !== "" && body.lng !== null && body.lng !== undefined ? Number(body.lng) : null;

      if (!Number.isInteger(id) || id <= 0) return jsonRes({ error: "รหัสบ้านไม่ถูกต้อง" }, 400);
      if (!HOUSE_NO_REGEX.test(houseNumber) || !Number.isInteger(moo) || moo < 1 || moo > 7) {
        return jsonRes({ error: "บ้านเลขที่หรือหมู่ไม่ถูกต้อง" }, 400);
      }
      if ((lat !== null && !Number.isFinite(lat)) || (lng !== null && !Number.isFinite(lng))) {
        return jsonRes({ error: "รูปแบบพิกัด lat/lng ไม่ถูกต้อง" }, 400);
      }

      await env.DB.prepare(
        "UPDATE households SET house_number = ?1, moo = ?2, qgis_id = ?3, lat = ?4, lng = ?5 WHERE id = ?6"
      )
        .bind(houseNumber, moo, qgisId, lat, lng, id)
        .run();

      return jsonRes({ success: true });
    }

    // 3. บันทึกฐานจำนวนครัวเรือน 7 หมู่บ้าน
    if (action === "save_base_households") {
      const incoming = body.baseHouseholds || {};
      const cleanMap: Record<number, number> = {};
      for (let m = 1; m <= 7; m++) {
        const val = Math.floor(Number(incoming[m]));
        if (!Number.isFinite(val) || val < 1 || val > 50000) {
          return jsonRes({ error: `จำนวนครัวเรือนหมู่ที่ ${m} ไม่ถูกต้อง (ต้องอยู่ระหว่าง 1 - 50,000)` }, 400);
        }
        cleanMap[m] = val;
      }

      await env.DB.prepare(
        `INSERT INTO app_settings (key, value) VALUES ('base_households', ?1)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`
      )
        .bind(JSON.stringify(cleanMap))
        .run();

      return jsonRes({ success: true, baseHouseholds: cleanMap });
    }

    // 4. ลบครัวเรือน พร้อมข้อมูลการบันทึกทั้งหมด (และย้ายรูปเข้า trash/)
    if (action === "delete_household") {
      const id = Number(body.id);
      if (!Number.isInteger(id) || id <= 0) {
        return jsonRes({ error: "รหัสครัวเรือนไม่ถูกต้อง" }, 400);
      }

      // ย้ายรูปภาพทั้งหมดของบ้านนี้บน R2 ไปเก็บใน trash/ ก่อนลบ
      if (env.BUCKET) {
        const clientIp = request.headers.get("CF-Connecting-IP") || "admin";
        const recRes = await env.DB.prepare(
          "SELECT images FROM waste_records WHERE household_id = ?1"
        )
          .bind(id)
          .all();

        for (const row of recRes?.results || []) {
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
                      deletedByIp: `ADMIN_DEL_HOUSE (${clientIp})`,
                      householdId: String(id),
                      originalKey: r2Key,
                    },
                  });
                  await env.BUCKET.delete(r2Key);
                }
              }
            }
          }
        }
      }

      // ลบข้อมูลทั้งหมดที่ผูกกับบ้านนี้พร้อมกันในครั้งเดียว
      await env.DB.batch([
        env.DB.prepare("DELETE FROM waste_records WHERE household_id = ?1").bind(id),
        env.DB.prepare("DELETE FROM household_reports WHERE household_id = ?1").bind(id),
        env.DB.prepare("DELETE FROM households WHERE id = ?1").bind(id),
      ]);

      return jsonRes({ success: true });
    }

    return jsonRes({ error: "คำสั่งไม่ถูกต้อง" }, 400);
  } catch (err: any) {
    if (String(err?.message || "").includes("UNIQUE")) {
      return jsonRes({ error: "บ้านเลขที่และหมู่นี้มีอยู่ในระบบแล้ว" }, 409);
    }
    return jsonRes({ error: "ไม่สามารถบันทึกข้อมูลได้" }, 500);
  }
};