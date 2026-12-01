"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Search,
  CheckCircle2,
  Clock,
  Pencil,
  Trash2,
  MapPin,
  Download,
  Loader2,
  X,
  Check,
} from "lucide-react";

interface ReportItem {
  id: number;
  household_id: number;
  house_number: string;
  moo: number;
  detail: string;
  status: string;
  created_at: string;
}

interface HouseholdItem {
  id: number;
  house_number: string;
  moo: number;
  qgis_id: string | null;
  lat: number | null;
  lng: number | null;
  record_count?: number;
}

export default function AdminHouseholdsPage() {
  const [tab, setTab] = useState<"reports" | "households">("reports");
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [households, setHouseholds] = useState<HouseholdItem[]>([]);

  const [searchQ, setSearchQ] = useState("");
  const [mooFilter, setMooFilter] = useState("all");

  const [editing, setEditing] = useState<HouseholdItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadData = useCallback(async (q = "", moo = "all") => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/data?type=households&q=${encodeURIComponent(q)}&moo=${encodeURIComponent(moo)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const json = await res.json();
        setReports(json.reports || []);
        setHouseholds(json.households || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleReportStatus = async (report: ReportItem) => {
    const nextStatus = report.status === "resolved" ? "pending" : "resolved";
    const res = await fetch("/api/admin/data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_report_status",
        reportId: report.id,
        status: nextStatus,
      }),
    });
    if (res.ok) {
      setReports((prev) =>
        prev.map((r) => (r.id === report.id ? { ...r, status: nextStatus } : r))
      );
    }
  };

  const handleSaveHousehold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_household",
          ...editing,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "ไม่สามารถบันทึกได้");
        return;
      }
      setEditing(null);
      loadData(searchQ, mooFilter);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteHousehold = async (h: HouseholdItem) => {
    const recCount = Number(h.record_count) || 0;
    const confirmed = window.confirm(
      `⚠️ ยืนยันลบ "บ้านเลขที่ ${h.house_number} หมู่ที่ ${h.moo}" ออกจากระบบ?\n\n` +
        `การลบนี้จะลบข้อมูลการบันทึกขยะทั้งหมด (${recCount} รายการ) และเรื่องแจ้งแก้ไขของบ้านนี้ถาวร\n` +
        `(รูปภาพทั้งหมดจะถูกย้ายไปเก็บในถังขยะ)`
    );
    if (!confirmed) return;

    setDeletingId(h.id);
    try {
      const res = await fetch("/api/admin/data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete_household",
          id: h.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "ไม่สามารถลบครัวเรือนได้");
        return;
      }
      setHouseholds((prev) => prev.filter((item) => item.id !== h.id));
      setReports((prev) => prev.filter((r) => r.household_id !== h.id));
    } finally {
      setDeletingId(null);
    }
  };

  const pendingCount = reports.filter((r) => r.status === "pending").length;
  const mooSuffixLabel = mooFilter === "all" ? "ทุกหมู่" : `หมู่ ${mooFilter}`;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#4a6b5b]">จัดการฐานข้อมูลบ้าน</p>
        <h2 className="text-2xl font-bold text-gray-900 mt-0.5">
          ครัวเรือน & เรื่องแจ้งแก้ไข
        </h2>
      </div>

      {/* แท็บสลับมุมมอง */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
        <button
          type="button"
          onClick={() => setTab("reports")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
            tab === "reports"
              ? "bg-[#085f46] text-white"
              : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
          }`}
        >
          เรื่องแจ้งข้อมูลบ้านไม่ถูกต้อง ({pendingCount} รอตรวจ)
        </button>
        <button
          type="button"
          onClick={() => setTab("households")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
            tab === "households"
              ? "bg-[#085f46] text-white"
              : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
          }`}
        >
          ค้นหา แก้ไข และส่งออกรายชื่อครัวเรือน
        </button>
      </div>

      {/* แท็บ 1: รายการแจ้งแก้ไข */}
      {tab === "reports" && (
        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
          {loading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#085f46]" />
            </div>
          ) : reports.length === 0 ? (
            <p className="py-12 text-center text-xs text-gray-500">
              ยังไม่มีรายการแจ้งข้อมูลบ้านไม่ถูกต้อง
            </p>
          ) : (
            reports.map((rep) => (
              <div
                key={rep.id}
                className="border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-gray-900">
                      บ้านเลขที่ {rep.house_number || "-"} หมู่ {rep.moo || "-"}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                        rep.status === "resolved"
                          ? "bg-green-50 text-green-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {rep.status === "resolved" ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" /> แก้ไขแล้ว
                        </>
                      ) : (
                        <>
                          <Clock className="w-3 h-3" /> รอดำเนินการ
                        </>
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-gray-700">{rep.detail}</p>
                  <p className="text-[11px] text-gray-400">
                    แจ้งเมื่อ: {rep.created_at || "-"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleReportStatus(rep)}
                  className={`self-start sm:self-center text-xs font-semibold px-3.5 py-2 rounded-xl border transition-colors shrink-0 ${
                    rep.status === "resolved"
                      ? "border-gray-300 text-gray-600 hover:bg-gray-50"
                      : "bg-[#085f46] border-[#085f46] text-white hover:bg-[#064e39]"
                  }`}
                >
                  {rep.status === "resolved"
                    ? "เปลี่ยนเป็นรอตรวจ"
                    : "ทำเครื่องหมายว่าแก้ไขแล้ว"}
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* แท็บ 2: ค้นหา ลบ และ Export รายชื่อครัวเรือน */}
      {tab === "households" && (
        <div className="space-y-4">
          {/* กล่อง Export รายชื่อบ้านที่เข้าร่วม (2 แบบ) */}
          <div className="bg-[#f8faf7] border border-gray-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-bold text-gray-900">
                ส่งออกรายชื่อบ้านที่เข้าร่วม (.CSV · {mooSuffixLabel})
              </h3>
              <p className="text-[11px] text-gray-500 mt-0.5">
                เลือกหมู่บ้านในตัวกรองด้านล่างเพื่อส่งออกเฉพาะหมู่ หรือเลือก "ทุกหมู่บ้าน" เพื่อส่งออกทั้งตำบล
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={`/api/admin/export?type=households_active&moo=${encodeURIComponent(mooFilter)}`}
                className="inline-flex items-center gap-1.5 bg-[#085f46] hover:bg-[#064e39] text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export บ้านที่บันทึกขยะแล้ว</span>
              </a>
              <a
                href={`/api/admin/export?type=households_inactive&moo=${encodeURIComponent(mooFilter)}`}
                className="inline-flex items-center gap-1.5 bg-white border border-amber-300 hover:bg-amber-50 text-amber-800 text-xs font-semibold px-3.5 py-2 rounded-xl transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export บ้านที่เข้าสู่ระบบแต่ยังไม่เคยบันทึก</span>
              </a>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadData(searchQ, mooFilter);
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="ค้นหาบ้านเลขที่ เช่น 123 หรือ 45/1"
                  className="w-full border border-gray-300 rounded-xl pl-10 pr-3 py-2 text-sm focus:outline-none focus:border-[#085f46]"
                />
              </div>
              <select
                value={mooFilter}
                onChange={(e) => setMooFilter(e.target.value)}
                className="border border-gray-300 rounded-xl px-3.5 py-2 text-sm bg-white"
              >
                <option value="all">ทุกหมู่บ้าน</option>
                {[1, 2, 3, 4, 5, 6, 7].map((m) => (
                  <option key={m} value={m}>
                    หมู่ที่ {m}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="bg-[#085f46] hover:bg-[#064e39] text-white font-semibold text-xs px-5 py-2.5 rounded-xl"
              >
                ค้นหา
              </button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-500">
                    <th className="py-2.5 pr-4 font-medium">บ้านเลขที่</th>
                    <th className="py-2.5 px-4 font-medium">หมู่</th>
                    <th className="py-2.5 px-4 font-medium">การบันทึกขยะ</th>
                    <th className="py-2.5 px-4 font-medium">พิกัด (Lat, Lng)</th>
                    <th className="py-2.5 pl-4 font-medium text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {households.map((h) => {
                    const recCount = Number(h.record_count) || 0;
                    return (
                      <tr key={h.id} className="hover:bg-gray-50/60">
                        <td className="py-3 pr-4 font-semibold text-gray-900">
                          {h.house_number}
                          {h.qgis_id && (
                            <span className="block text-[11px] font-normal text-gray-400">
                              QGIS: {h.qgis_id}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">หมู่ {h.moo}</td>
                        <td className="py-3 px-4">
                          {recCount > 0 ? (
                            <span className="inline-block bg-[#eef3e3] text-[#085f46] text-xs font-semibold px-2.5 py-0.5 rounded-full">
                              บันทึกแล้ว {recCount} รายการ
                            </span>
                          ) : (
                            <span className="inline-block bg-gray-100 text-gray-500 text-xs px-2.5 py-0.5 rounded-full">
                              ยังไม่เคยบันทึก
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {h.lat && h.lng ? (
                            <span className="inline-flex items-center gap-1 text-[#085f46] text-xs">
                              <MapPin className="w-3.5 h-3.5" />
                              {Number(h.lat).toFixed(5)}, {Number(h.lng).toFixed(5)}
                            </span>
                          ) : (
                            <span className="text-gray-400 text-xs">ยังไม่ปักหมุด</span>
                          )}
                        </td>
                        <td className="py-3 pl-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditing(h)}
                              className="inline-flex items-center gap-1 border border-gray-300 hover:bg-gray-50 text-gray-700 text-xs font-medium px-2.5 py-1.5 rounded-lg"
                            >
                              <Pencil className="w-3 h-3" /> แก้ไข
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === h.id}
                              onClick={() => handleDeleteHousehold(h)}
                              className="inline-flex items-center gap-1 bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-medium px-2.5 py-1.5 rounded-lg disabled:opacity-50"
                            >
                              {deletingId === h.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Trash2 className="w-3 h-3" />
                              )}
                              ลบ
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal แก้ไขข้อมูลบ้าน */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveHousehold}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl relative"
          >
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="absolute top-5 right-5 text-gray-400 hover:text-gray-700"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-bold text-gray-900 text-lg">แก้ไขข้อมูลครัวเรือน</h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  บ้านเลขที่
                </label>
                <input
                  type="text"
                  required
                  value={editing.house_number}
                  onChange={(e) =>
                    setEditing({ ...editing, house_number: e.target.value })
                  }
                  className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  หมู่ที่
                </label>
                <select
                  value={editing.moo}
                  onChange={(e) =>
                    setEditing({ ...editing, moo: Number(e.target.value) })
                  }
                  className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm bg-white"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((m) => (
                    <option key={m} value={m}>
                      หมู่ {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                QGIS ID (ถ้ามี)
              </label>
              <input
                type="text"
                value={editing.qgis_id || ""}
                onChange={(e) =>
                  setEditing({ ...editing, qgis_id: e.target.value })
                }
                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Latitude
                </label>
                <input
                  type="text"
                  value={editing.lat ?? ""}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      lat: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  placeholder="18.7845"
                  className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Longitude
                </label>
                <input
                  type="text"
                  value={editing.lng ?? ""}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      lng: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  placeholder="99.0485"
                  className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 bg-[#085f46] hover:bg-[#064e39] text-white text-xs font-semibold px-5 py-2 rounded-xl"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>บันทึกการแก้ไข</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}