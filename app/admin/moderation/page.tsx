"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Trash2, Loader2, ZoomIn, X, ChevronLeft, ChevronRight, Scale } from "lucide-react";

const CATEGORY_MAP: Record<string, { title: string; emoji: string }> = {
  food: { title: "เศษอาหาร", emoji: "🥬" },
  leaves: { title: "ใบไม้ / กิ่งไม้", emoji: "🌿" },
  plastic: { title: "พลาสติกรีไซเคิล", emoji: "🧴" },
  paper: { title: "กระดาษ / กล่อง", emoji: "📦" },
  glass: { title: "ขวดแก้ว", emoji: "🍾" },
  can: { title: "กระป๋อง / โลหะ", emoji: "🥫" },
  general: { title: "ขยะทั่วไป", emoji: "🗑️" },
  hazardous: { title: "ขยะอันตราย", emoji: "🔋" },
};

export default function AdminModerationPage() {
  const [moo, setMoo] = useState("all");
  const [category, setCategory] = useState("all");
  const [date, setDate] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        moo,
        category,
        date,
        page: String(page),
      });
      const res = await fetch(`/api/admin/moderation?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setRecords(json.records || []);
        setTotal(json.total || 0);
        setTotalPages(json.totalPages || 1);
      }
    } finally {
      setLoading(false);
    }
  }, [moo, category, date, page]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  const handleDelete = async (rec: any) => {
    const ok = window.confirm(
      `ยืนยันลบรายการ "${CATEGORY_MAP[rec.category_id]?.title || rec.category_id}" ของบ้านเลขที่ ${rec.house_number} หมู่ ${rec.moo}?\n(รูปภาพทั้งหมดจะถูกย้ายไปเก็บเป็นหลักฐานในถังขยะ)`
    );
    if (!ok) return;

    setDeletingId(rec.id);
    try {
      const res = await fetch("/api/admin/moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recordId: rec.id }),
      });
      if (res.ok) {
        setRecords((prev) => prev.filter((item) => item.id !== rec.id));
        setTotal((t) => Math.max(0, t - 1));
      } else {
        alert("ไม่สามารถลบรายการได้");
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#4a6b5b]">ตรวจสอบความถูกต้อง</p>
        <h2 className="text-2xl font-bold text-gray-900 mt-0.5">
          ตรวจสอบรูปภาพและรายการบันทึก
        </h2>
        <p className="text-xs text-gray-500 mt-1">
          พบทั้งหมด {total.toLocaleString()} รายการ · หากพบภาพไม่เหมาะสมสามารถลบออกได้ (ระบบจะย้ายภาพเข้าถังขยะเก็บเป็นหลักฐาน)
        </p>
      </div>

      {/* ตัวกรอง */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <select
          value={moo}
          onChange={(e) => { setMoo(e.target.value); setPage(1); }}
          className="border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white"
        >
          <option value="all">ทุกหมู่บ้าน</option>
          {[1, 2, 3, 4, 5, 6, 7].map((m) => (
            <option key={m} value={m}>หมู่ที่ {m}</option>
          ))}
        </select>

        <select
          value={category}
          onChange={(e) => { setCategory(e.target.value); setPage(1); }}
          className="border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white"
        >
          <option value="all">ทุกชนิดขยะ</option>
          {Object.entries(CATEGORY_MAP).map(([id, info]) => (
            <option key={id} value={id}>{info.emoji} {info.title}</option>
          ))}
        </select>

        <input
          type="date"
          value={date}
          onChange={(e) => { setDate(e.target.value); setPage(1); }}
          className="border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white"
        />

        <button
          type="button"
          onClick={() => { setMoo("all"); setCategory("all"); setDate(""); setPage(1); }}
          className="border border-gray-300 hover:bg-gray-50 text-gray-700 font-semibold text-xs rounded-xl py-2"
        >
          ล้างตัวกรอง
        </button>
      </div>

      {/* รายการ */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#085f46]" />
          </div>
        ) : records.length === 0 ? (
          <p className="py-16 text-center text-xs text-gray-500">ไม่พบรายการตามเงื่อนไขที่เลือก</p>
        ) : (
          records.map((rec) => {
            const cat = CATEGORY_MAP[rec.category_id] || { title: rec.category_id, emoji: "♻️" };
            const images: string[] = Array.isArray(rec.images) ? rec.images : [];
            return (
              <div
                key={rec.id}
                className="border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-gray-900">
                      บ้าน {rec.house_number} หมู่ {rec.moo}
                    </span>
                    <span className="text-xs bg-[#eef3e3] text-[#085f46] font-semibold px-2.5 py-0.5 rounded-full">
                      {cat.emoji} {cat.title}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs bg-gray-100 text-gray-700 px-2.5 py-0.5 rounded-full">
                      <Scale className="w-3 h-3" /> {rec.weight_kg} กก.
                    </span>
                  </div>
                  <p className="text-xs text-gray-500">
                    วันที่คัดแยก: {rec.record_date} · บันทึกเมื่อ: {rec.created_at || "-"}
                  </p>

                  {images.length > 0 && (
                    <div className="flex items-center gap-2 pt-1">
                      {images.map((url, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setPreviewImg(url)}
                          className="relative w-16 h-16 rounded-xl overflow-hidden border border-gray-200 group"
                        >
                          <img src={url} alt="" loading="lazy" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 flex items-center justify-center transition-colors">
                            <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100" />
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={deletingId === rec.id}
                  onClick={() => handleDelete(rec)}
                  className="self-start sm:self-center inline-flex items-center gap-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold px-3.5 py-2 rounded-xl shrink-0"
                >
                  {deletingId === rec.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>ลบรายการ</span>
                </button>
              </div>
            );
          })
        )}

        {/* แบ่งหน้า */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-4">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="p-2 rounded-lg border border-gray-300 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs text-gray-600">
              หน้า {page} จาก {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="p-2 rounded-lg border border-gray-300 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Modal ดูรูปขยาย */}
      {previewImg && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewImg(null)}
        >
          <div className="relative max-w-3xl w-full bg-gray-950 rounded-2xl overflow-hidden p-2">
            <button
              type="button"
              onClick={() => setPreviewImg(null)}
              className="absolute top-3 right-3 bg-white/90 text-gray-900 rounded-full p-1.5"
            >
              <X className="w-5 h-5" />
            </button>
            <img src={previewImg} alt="" className="max-h-[80vh] mx-auto object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}