"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Scale,
  Recycle,
  AlertCircle,
  Loader2,
  ArrowRight,
} from "lucide-react";

interface VillageRow {
  moo: number;
  baseHouseholds: number;
  participating: number;
  percent: number;
  records: number;
  weightKg: number;
}

export default function AdminDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    today: { date: string; records: number; weightKg: number };
    month: { participatingHouseholds: number; records: number; weightKg: number };
    pendingReports: number;
    villages: VillageRow[];
  } | null>(null);

  useEffect(() => {
    fetch("/api/admin/data?type=overview", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json) setData(json);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center text-gray-400">
        <Loader2 className="w-7 h-7 animate-spin text-[#085f46] mb-2" />
        <p className="text-xs">กำลังโหลดภาพรวมระบบ...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#4a6b5b]">สำหรับเจ้าหน้าที่</p>
        <h2 className="text-2xl font-bold text-gray-900 mt-0.5">
          ภาพรวมระบบ (Dashboard)
        </h2>
        <p className="text-xs text-gray-500 mt-1">
          สรุปข้อมูลประจำวันนี้ ({data?.today.date || "-"}) และยอดสะสมประจำเดือนปัจจุบัน
        </p>
      </div>

      {/* การ์ดสถิติ 4 ช่อง */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
            <span>บันทึกวันนี้</span>
            <Recycle className="w-4 h-4 text-[#085f46]" />
          </div>
          <div className="my-2.5 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold text-gray-900">
              {(data?.today.records || 0).toLocaleString()}
            </span>
            <span className="text-xs text-gray-600">รายการ</span>
          </div>
          <p className="text-xs text-gray-500">
            น้ำหนักวันนี้ {(data?.today.weightKg || 0).toLocaleString()} กก.
          </p>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
            <span>ครัวเรือนร่วมเดือนนี้</span>
            <Users className="w-4 h-4 text-[#085f46]" />
          </div>
          <div className="my-2.5 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold text-gray-900">
              {(data?.month.participatingHouseholds || 0).toLocaleString()}
            </span>
            <span className="text-xs text-gray-600">ครัวเรือน</span>
          </div>
          <p className="text-xs text-gray-500">
            รวม {(data?.month.records || 0).toLocaleString()} รายการในเดือนนี้
          </p>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
            <span>น้ำหนักขยะเดือนนี้</span>
            <Scale className="w-4 h-4 text-[#085f46]" />
          </div>
          <div className="my-2.5 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold text-[#085f46]">
              {(data?.month.weightKg || 0).toLocaleString()}
            </span>
            <span className="text-xs text-gray-600">กก.</span>
          </div>
          <p className="text-xs text-gray-500">รวมทั้ง 7 หมู่บ้าน</p>
        </div>

        <Link
          href="/admin/households"
          className="bg-white border border-gray-200 hover:border-[#085f46]/50 rounded-2xl p-5 transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
            <span>แจ้งแก้ไขข้อมูลบ้าน</span>
            <AlertCircle
              className={`w-4 h-4 ${
                (data?.pendingReports || 0) > 0 ? "text-amber-500" : "text-gray-400"
              }`}
            />
          </div>
          <div className="my-2.5 flex items-baseline gap-1.5">
            <span
              className={`text-3xl font-bold ${
                (data?.pendingReports || 0) > 0 ? "text-amber-600" : "text-gray-900"
              }`}
            >
              {data?.pendingReports || 0}
            </span>
            <span className="text-xs text-gray-600">เรื่องรอตรวจ</span>
          </div>
          <p className="text-xs text-[#085f46] font-semibold inline-flex items-center gap-1">
            <span>ไปจัดการเรื่องแจ้ง</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </p>
        </Link>
      </div>

      {/* ตารางสรุป 7 หมู่บ้านประจำเดือนนี้ */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-gray-900 text-base">
              สรุปการมีส่วนร่วมรายหมู่บ้าน (เดือนปัจจุบัน)
            </h3>
            <p className="text-xs text-gray-500">
              เทียบกับฐานจำนวนครัวเรือนที่ตั้งค่าไว้
            </p>
          </div>
          <Link
            href="/admin/settings"
            className="text-xs font-semibold text-[#085f46] hover:underline"
          >
            ปรับฐานครัวเรือน
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="py-2.5 pr-4 font-medium">หมู่ที่</th>
                <th className="py-2.5 px-4 font-medium">ฐานครัวเรือน</th>
                <th className="py-2.5 px-4 font-medium">เข้าร่วม</th>
                <th className="py-2.5 px-4 font-medium">สัดส่วน</th>
                <th className="py-2.5 px-4 font-medium">รายการ</th>
                <th className="py-2.5 pl-4 font-medium">น้ำหนักรวม (กก.)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-900">
              {(data?.villages || []).map((v) => (
                <tr key={v.moo} className="hover:bg-gray-50/70">
                  <td className="py-3 pr-4 font-semibold">หมู่ {v.moo}</td>
                  <td className="py-3 px-4">{v.baseHouseholds.toLocaleString()}</td>
                  <td className="py-3 px-4">{v.participating.toLocaleString()}</td>
                  <td className="py-3 px-4">
                    <span className="inline-block bg-[#eef3e3] text-[#085f46] font-semibold px-2 py-0.5 rounded-md text-xs">
                      {v.percent}%
                    </span>
                  </td>
                  <td className="py-3 px-4">{v.records.toLocaleString()}</td>
                  <td className="py-3 pl-4 font-semibold text-[#085f46]">
                    {v.weightKg.toLocaleString()} กก.
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}