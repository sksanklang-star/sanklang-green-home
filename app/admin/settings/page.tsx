"use client";

import React, { useEffect, useState } from "react";
import { Save, Loader2, CheckCircle2, Download} from "lucide-react";

export default function AdminSettingsPage() {
  const [baseMap, setBaseMap] = useState<Record<number, number>>({
    1: 1000, 2: 1000, 3: 700, 4: 700, 5: 900, 6: 600, 7: 500,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [exportStart, setExportStart] = useState("");
  const [exportEnd, setExportEnd] = useState("");

  useEffect(() => {
    fetch("/api/admin/data?type=settings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.baseHouseholds) setBaseMap(json.baseHouseholds);
      })
      .finally(() => setLoading(false));
  }, []);

  const totalHouseholds = Object.values(baseMap).reduce(
    (sum, n) => sum + (Number(n) || 0),
    0
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setSavedMsg("");

    try {
      const res = await fetch("/api/admin/data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_base_households",
          baseHouseholds: baseMap,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "ไม่สามารถบันทึกได้");
        return;
      }
      // ล้าง Cache หน้า /community เพื่อให้แสดงตัวเลขฐานใหม่ทันที
      Object.keys(sessionStorage).forEach((k) => {
        if (k.startsWith("sanklang_comm_")) sessionStorage.removeItem(k);
      });
      setSavedMsg("บันทึกฐานจำนวนครัวเรือนเรียบร้อยแล้ว");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <p className="text-xs font-medium text-[#4a6b5b]">ตั้งค่าระบบ</p>
        <h2 className="text-2xl font-bold text-gray-900 mt-0.5">
          ตั้งค่าฐานครัวเรือนทั้ง 7 หมู่บ้าน
        </h2>
        <p className="text-xs text-gray-500 mt-1">
          ตัวเลขนี้ใช้คำนวณเปอร์เซ็นต์การมีส่วนร่วมและขนาดต้นไม้ในหน้าผลรวมชุมชน
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white border border-gray-200 rounded-2xl p-6 space-y-5"
      >
        {loading ? (
          <div className="py-10 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#085f46]" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[1, 2, 3, 4, 5, 6, 7].map((moo) => (
                <div
                  key={moo}
                  className="flex items-center justify-between gap-3 bg-[#f8faf7] border border-gray-200 rounded-xl px-4 py-3"
                >
                  <label className="text-sm font-semibold text-gray-800">
                    หมู่ที่ {moo}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={50000}
                      value={baseMap[moo] || ""}
                      onChange={(e) =>
                        setBaseMap((prev) => ({
                          ...prev,
                          [moo]: Number(e.target.value),
                        }))
                      }
                      className="w-28 bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-right text-sm font-bold text-gray-900 focus:outline-none focus:border-[#085f46]"
                    />
                    <span className="text-xs text-gray-500">หลัง</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-gray-100">
              <div className="text-sm text-gray-700">
                รวมทั้งตำบล:{" "}
                <span className="font-bold text-[#085f46] text-base">
                  {totalHouseholds.toLocaleString()}
                </span>{" "}
                ครัวเรือน
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 bg-[#085f46] hover:bg-[#064e39] disabled:opacity-60 text-white font-semibold text-xs px-5 py-2.5 rounded-xl transition-colors"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>บันทึกการตั้งค่า</span>
              </button>
            </div>

            {savedMsg && (
              <div className="flex items-center gap-2 text-xs text-green-800 bg-green-50 border border-green-200 px-3.5 py-2.5 rounded-xl">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{savedMsg}</span>
              </div>
            )}
          </>
        )}
      </form>
      {/* ส่วนส่งออกรายงาน CSV (Excel / QGIS) */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-5">
        <div>
          <h3 className="font-bold text-gray-900 text-base">
            ส่งออกรายงาน (Export CSV)
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            รองรับภาษาไทยใน Microsoft Excel และสามารถนำเข้าไฟล์พิกัดสู่โปรแกรม QGIS ได้ทันที
          </p>
        </div>

        {/* 1. ส่งออกรายการคัดแยกขยะตามช่วงวันที่ */}
        <div className="bg-[#f8faf7] border border-gray-200 rounded-xl p-4 space-y-3">
          <p className="text-xs font-bold text-gray-800">
            1. รายงานการคัดแยกขยะและน้ำหนักรวม
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="date"
              value={exportStart}
              onChange={(e) => setExportStart(e.target.value)}
              className="bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs"
            />
            <input
              type="date"
              value={exportEnd}
              onChange={(e) => setExportEnd(e.target.value)}
              className="bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs"
            />
          </div>
          <a
            href={`/api/admin/export?type=records&startDate=${exportStart}&endDate=${exportEnd}`}
            className="inline-flex items-center gap-2 bg-[#085f46] hover:bg-[#064e39] text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>ดาวน์โหลดรายงานคัดแยกขยะ (.CSV)</span>
          </a>
        </div>

        {/* 2. ส่งออกพิกัดครัวเรือนสำหรับ QGIS */}
        <div className="bg-[#f8faf7] border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-gray-800">
              2. ข้อมูลครัวเรือนและพิกัดบ้าน (Lat / Lng / QGIS ID)
            </p>
            <p className="text-[11px] text-gray-500 mt-0.5">
              สำหรับนำไปเปิดเป็น Delimited Text Layer ใน QGIS
            </p>
          </div>
          <a
            href="/api/admin/export?type=households"
            className="inline-flex items-center justify-center gap-2 border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 font-semibold text-xs px-4 py-2.5 rounded-xl shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>ดาวน์โหลดพิกัดบ้าน (.CSV)</span>
          </a>
        </div>
      </div>
    </div>
  );
}