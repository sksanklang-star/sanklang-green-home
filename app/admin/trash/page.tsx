"use client";

import React, { useEffect, useState } from "react";
import { Trash2, Loader2, ZoomIn, X, ShieldAlert } from "lucide-react";

interface TrashItem {
  key: string;
  size: number;
  deletedAt: string;
  deletedByIp: string;
  householdId: string;
  originalKey: string;
}

export default function AdminTrashPage() {
  const [items, setItems] = useState<TrashItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/trash", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.items) setItems(json.items);
      })
      .finally(() => setLoading(false));
  }, []);

  const handlePermanentDelete = async (key: string) => {
    if (!window.confirm("ยืนยันลบไฟล์นี้ออกจากถังขยะถาวร? (ไม่สามารถกู้คืนได้)")) return;
    setDeletingKey(key);
    try {
      const res = await fetch("/api/admin/trash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });
      if (res.ok) {
        setItems((prev) => prev.filter((item) => item.key !== key));
      }
    } finally {
      setDeletingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#4a6b5b]">Audit Trail</p>
        <h2 className="text-2xl font-bold text-gray-900 mt-0.5">
          ถังขยะ / หลักฐานรูปภาพที่ถูกลบ
        </h2>
        <p className="text-xs text-gray-500 mt-1">
          รวมรูปภาพที่ลูกบ้านลบออกหรือเจ้าหน้าที่ลบรายการ พร้อมบันทึก IP และเวลาที่ลบ (เข้าถึงได้เฉพาะเจ้าหน้าที่เท่านั้น)
        </p>
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-5">
        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#085f46]" />
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center space-y-2 text-gray-400">
            <ShieldAlert className="w-8 h-8 mx-auto" />
            <p className="text-xs">ไม่มีไฟล์รูปภาพค้างอยู่ในถังขยะ</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((item) => {
              const imgUrl = `/api/admin/trash?key=${encodeURIComponent(item.key)}`;
              return (
                <div
                  key={item.key}
                  className="border border-gray-200 rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <button
                    type="button"
                    onClick={() => setPreviewUrl(imgUrl)}
                    className="relative h-44 bg-gray-100 w-full group overflow-hidden"
                  >
                    <img
                      src={imgUrl}
                      alt={item.originalKey}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 flex items-center justify-center transition-colors">
                      <ZoomIn className="w-6 h-6 text-white opacity-0 group-hover:opacity-100" />
                    </div>
                  </button>

                  <div className="p-3.5 space-y-1.5 text-xs">
                    <p className="font-bold text-gray-900 truncate" title={item.originalKey}>
                      {item.originalKey}
                    </p>
                    <p className="text-gray-600">รหัสบ้าน (ID): {item.householdId}</p>
                    <p className="text-gray-600">IP ผู้ลบ: {item.deletedByIp}</p>
                    <p className="text-gray-400 text-[11px]">ลบเมื่อ: {item.deletedAt}</p>

                    <div className="pt-2">
                      <button
                        type="button"
                        disabled={deletingKey === item.key}
                        onClick={() => handlePermanentDelete(item.key)}
                        className="w-full inline-flex items-center justify-center gap-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-semibold py-2 rounded-xl"
                      >
                        {deletingKey === item.key ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        <span>ลบถาวร</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {previewUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewUrl(null)}
        >
          <div className="relative max-w-3xl w-full bg-gray-950 rounded-2xl overflow-hidden p-2">
            <button
              type="button"
              onClick={() => setPreviewUrl(null)}
              className="absolute top-3 right-3 bg-white/90 text-gray-900 rounded-full p-1.5"
            >
              <X className="w-5 h-5" />
            </button>
            <img src={previewUrl} alt="" className="max-h-[80vh] mx-auto object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}