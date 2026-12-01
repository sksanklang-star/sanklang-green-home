// ไฟล์: functions/api/admin/export.ts
import { verifyAdminCookie } from "./auth";

interface Env {
  DB: any;
  ADMIN_SESSION_SECRET: string;
}

// 🔒 ป้องกัน CSV Injection และครอบเครื่องหมายคำพูดให้ถูกต้อง
function csvCell(val: unknown): string {
  let str = String(val ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const onRequestGet = async (context: { request: Request; env: Env }) => {
  const { request, env } = context;
  if (!(await verifyAdminCookie(request, env.ADMIN_SESSION_SECRET))) {
    return new Response(JSON.stringify({ error: "กรุณาเข้าสู่ระบบเจ้าหน้าที่ก่อน" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (!env.DB) return new Response("Missing DB", { status: 500 });

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "records";

  try {
    // 1. ส่งออกพิกัดครัวเรือนสำหรับ QGIS
    if (type === "households") {
      const res = await env.DB.prepare(
        "SELECT id, house_number, moo, qgis_id, lat, lng FROM households ORDER BY moo ASC, id ASC"
      ).all();

      const header = ["id", "house_number", "moo", "qgis_id", "lat", "lng"];
      const lines = [
        header.join(","),
        ...(res.results || []).map((r: any) =>
          [r.id, r.house_number, r.moo, r.qgis_id || "", r.lat ?? "", r.lng ?? ""]
            .map(csvCell)
            .join(",")
        ),
      ];

      return new Response("\uFEFF" + lines.join("\r\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="sanklang-households-qgis.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const moo = searchParams.get("moo") || "all";
    const hasMooFilter = ["1", "2", "3", "4", "5", "6", "7"].includes(moo);

    // 1.1 ส่งออกรายชื่อบ้านที่ Login เข้ามาเฉยๆ ยังไม่เคยบันทึกขยะเลย (0 รายการ)
    if (type === "households_inactive") {
      let sql = `
        SELECT h.id, h.moo, h.house_number, h.qgis_id, h.lat, h.lng, h.created_at
        FROM households h
        LEFT JOIN waste_records r ON r.household_id = h.id
        WHERE r.id IS NULL
      `;
      const params: any[] = [];
      if (hasMooFilter) {
        sql += " AND h.moo = ?";
        params.push(Number(moo));
      }
      sql += " ORDER BY h.moo ASC, h.house_number ASC";

      const res = await env.DB.prepare(sql).bind(...params).all();

      const header = [
        "รหัสระบบ",
        "หมู่ที่",
        "บ้านเลขที่",
        "สถานะ",
        "QGIS_ID",
        "Lat",
        "Lng",
        "วันที่เข้าใช้งานครั้งแรก",
      ];
      const lines = [
        header.join(","),
        ...(res.results || []).map((r: any) =>
          [
            r.id,
            r.moo,
            r.house_number,
            "ยังไม่เคยบันทึกขยะ",
            r.qgis_id || "",
            r.lat ?? "",
            r.lng ?? "",
            r.created_at || "",
          ]
            .map(csvCell)
            .join(",")
        ),
      ];

      const suffix = hasMooFilter ? `-moo${moo}` : "-all";
      return new Response("\uFEFF" + lines.join("\r\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="sanklang-houses-no-records${suffix}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // 1.2 ส่งออกรายชื่อบ้านที่ Login และมีการบันทึกขยะแล้ว (>= 1 รายการ)
    if (type === "households_active") {
      let sql = `
        SELECT h.id, h.moo, h.house_number,
               COUNT(r.id) AS total_records,
               COUNT(DISTINCT r.record_date) AS active_days,
               ROUND(COALESCE(SUM(r.weight_kg), 0), 2) AS total_weight_kg,
               MAX(r.record_date) AS last_record_date,
               h.lat, h.lng
        FROM households h
        INNER JOIN waste_records r ON r.household_id = h.id
        WHERE 1=1
      `;
      const params: any[] = [];
      if (hasMooFilter) {
        sql += " AND h.moo = ?";
        params.push(Number(moo));
      }
      sql += " GROUP BY h.id ORDER BY h.moo ASC, total_records DESC, h.house_number ASC";

      const res = await env.DB.prepare(sql).bind(...params).all();

      const header = [
        "รหัสระบบ",
        "หมู่ที่",
        "บ้านเลขที่",
        "จำนวนรายการที่บันทึก",
        "จำนวนวันที่ร่วมคัดแยก",
        "น้ำหนักรวม(กก.)",
        "วันที่บันทึกล่าสุด",
        "Lat",
        "Lng",
      ];
      const lines = [
        header.join(","),
        ...(res.results || []).map((r: any) =>
          [
            r.id,
            r.moo,
            r.house_number,
            Number(r.total_records) || 0,
            Number(r.active_days) || 0,
            Number(r.total_weight_kg) || 0,
            r.last_record_date || "",
            r.lat ?? "",
            r.lng ?? "",
          ]
            .map(csvCell)
            .join(",")
        ),
      ];

      const suffix = hasMooFilter ? `-moo${moo}` : "-all";
      return new Response("\uFEFF" + lines.join("\r\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="sanklang-houses-active${suffix}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // 2. ส่งออกรายงานการคัดแยกขยะตามช่วงวันที่
    const startDate = searchParams.get("startDate") || "2026-01-01";
    const endDate =
      searchParams.get("endDate") ||
      new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().split("T")[0];

    const res = await env.DB.prepare(
      `SELECT r.record_date, h.moo, h.house_number, r.category_id, r.weight_kg, r.points, r.created_at
       FROM waste_records r
       INNER JOIN households h ON h.id = r.household_id
       WHERE r.record_date >= ?1 AND r.record_date <= ?2
       ORDER BY r.record_date DESC, h.moo ASC, h.house_number ASC`
    )
      .bind(startDate, endDate)
      .all();

    const header = [
      "วันที่คัดแยก",
      "หมู่ที่",
      "บ้านเลขที่",
      "ชนิดขยะ",
      "น้ำหนัก(กก.)",
      "คะแนน",
      "เวลาที่บันทึก",
    ];
    const lines = [
      header.join(","),
      ...(res.results || []).map((r: any) =>
        [
          r.record_date,
          r.moo,
          r.house_number,
          r.category_id,
          Number(r.weight_kg) || 0,
          r.points || 1,
          r.created_at || "",
        ]
          .map(csvCell)
          .join(",")
      ),
    ];

    return new Response("\uFEFF" + lines.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="sanklang-records-${startDate}-to-${endDate}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response("Export failed", { status: 500 });
  }
};