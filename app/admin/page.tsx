"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  Users,
  Scale,
  Recycle,
  AlertCircle,
  Loader2,
  ArrowRight,
  BarChart3,
  Calendar,
} from "lucide-react";

interface VillageRow {
  moo: number;
  baseHouseholds: number;
  participating: number;
  percent: number;
  records: number;
  weightKg: number;
}

interface MonthlyPoint {
  month: string;
  ym: string;
  participatingHouseholds: number;
  records: number;
  weightKg: number;
  byVillage: Record<
    number,
    { participating: number; records: number; weightKg: number }
  >;
}

const THAI_MONTHS_SHORT = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];

const THAI_MONTHS_FULL = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];

function formatKg(val: number): string {
  return (Number(val) || 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export default function AdminDashboardPage() {
  const now = new Date();
  const currentYear = now.getFullYear();

  const [selectedYear, setSelectedYear] = useState(String(currentYear));
  const [selectedMonth, setSelectedMonth] = useState(
    String(now.getMonth() + 1).padStart(2, "0")
  );
  const [chartMetric, setChartMetric] = useState<"households" | "weightKg">(
    "households"
  );
  const [chartArea, setChartArea] = useState<string>("all");

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    year: string;
    selectedMonth: string;
    today: { date: string; records: number; weightKg: number };
    month: { participatingHouseholds: number; records: number; weightKg: number };
    pendingReports: number;
    villages: VillageRow[];
    monthlyTrend: MonthlyPoint[];
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(
      `/api/admin/data?type=overview&year=${selectedYear}&month=${selectedMonth}`,
      { cache: "no-store", credentials: "include" }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json) setData(json);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedYear, selectedMonth]);

  // คำนวณค่ากราฟหลัก 12 เดือน (รองรับทั้งตำบลและเลือกดูรายหมู่)
  const mainChartBars = useMemo(() => {
    const trend = data?.monthlyTrend || [];
    return trend.map((pt, idx) => {
      let val = 0;
      let households = pt.participatingHouseholds;
      let weightKg = pt.weightKg;
      let records = pt.records;

      if (chartArea !== "all") {
        const vStat = pt.byVillage?.[Number(chartArea)] || {
          participating: 0,
          records: 0,
          weightKg: 0,
        };
        households = vStat.participating;
        weightKg = vStat.weightKg;
        records = vStat.records;
      }

      val = chartMetric === "households" ? households : weightKg;
      return {
        month: pt.month,
        label: THAI_MONTHS_SHORT[idx],
        fullLabel: THAI_MONTHS_FULL[idx],
        value: val,
        households,
        weightKg,
        records,
      };
    });
  }, [data, chartArea, chartMetric]);

  const maxMainBar = useMemo(
    () => Math.max(...mainChartBars.map((b) => b.value), 1),
    [mainChartBars]
  );

  // ยอดรวมทั้งปีของพื้นที่ที่เลือกบนกราฟหลัก
  const yearlyTotals = useMemo(() => {
    return mainChartBars.reduce(
      (acc, b) => ({
        weightKg: Number((acc.weightKg + b.weightKg).toFixed(2)),
        records: acc.records + b.records,
      }),
      { weightKg: 0, records: 0 }
    );
  }, [mainChartBars]);

  const yearOptions = [currentYear - 1, currentYear, currentYear + 1].map(String);
  const thaiYear = Number(selectedYear) + 543;
  const selectedMonthName = THAI_MONTHS_FULL[Number(selectedMonth) - 1] || "";

  return (
    <div className="space-y-6">
      {/* ส่วนหัว + ตัวเลือกปี/เดือน */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#4a6b5b]">สำหรับเจ้าหน้าที่</p>
          <h2 className="text-2xl font-bold text-gray-900 mt-0.5">
            ภาพรวมระบบ (Dashboard)
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            กำลังดูข้อมูลประจำเดือน{" "}
            <span className="font-semibold text-gray-800">
              {selectedMonthName} พ.ศ. {thaiYear}
            </span>{" "}
            · คลิกที่แท่งกราฟเพื่อสลับเดือนได้ทันที
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs">
            <Calendar className="w-3.5 h-3.5 text-[#085f46]" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-transparent font-semibold text-gray-800 focus:outline-none"
            >
              {THAI_MONTHS_FULL.map((name, idx) => (
                <option key={idx} value={String(idx + 1).padStart(2, "0")}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs font-semibold text-gray-800 focus:outline-none focus:border-[#085f46]"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                พ.ศ. {Number(y) + 543}
              </option>
            ))}
          </select>

          {loading && <Loader2 className="w-4 h-4 animate-spin text-[#085f46]" />}
        </div>
      </div>

      {/* การ์ดสถิติ 4 ช่อง */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
            <span>บันทึกวันนี้ ({data?.today.date || "-"})</span>
            <Recycle className="w-4 h-4 text-[#085f46]" />
          </div>
          <div className="my-2.5 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold text-gray-900">
              {(data?.today.records || 0).toLocaleString()}
            </span>
            <span className="text-xs text-gray-600">รายการ</span>
          </div>
          <p className="text-xs text-gray-500">
            น้ำหนักวันนี้ {formatKg(data?.today.weightKg || 0)} กก.
          </p>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-gray-500 font-medium">
            <span>ครัวเรือนร่วม ({THAI_MONTHS_SHORT[Number(selectedMonth) - 1]})</span>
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
            <span>น้ำหนักขยะ ({THAI_MONTHS_SHORT[Number(selectedMonth) - 1]})</span>
            <Scale className="w-4 h-4 text-[#085f46]" />
          </div>
          <div className="my-2.5 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold text-[#085f46]">
              {formatKg(data?.month.weightKg || 0)}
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

      {/* =========================================================
          ส่วนที่ 1: กราฟแนวโน้มรายเดือนทั้ง 12 เดือน (เลือกดูทั้งตำบลหรือรายหมู่)
      ========================================================= */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#085f46]" />
              <span>
                สถิติรายเดือน ปี พ.ศ. {thaiYear} (
                {chartArea === "all" ? "ทั้งตำบล" : `หมู่ที่ ${chartArea}`})
              </span>
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              ยอดสะสมทั้งปี: {formatKg(yearlyTotals.weightKg)} กก. ·{" "}
              {yearlyTotals.records.toLocaleString()} รายการ
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* สลับตัวชี้วัด */}
            <div className="inline-flex bg-gray-100 p-1 rounded-xl text-xs">
              <button
                type="button"
                onClick={() => setChartMetric("households")}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                  chartMetric === "households"
                    ? "bg-white text-[#085f46] shadow-xs"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                จำนวนครัวเรือน
              </button>
              <button
                type="button"
                onClick={() => setChartMetric("weightKg")}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                  chartMetric === "weightKg"
                    ? "bg-white text-[#085f46] shadow-xs"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                น้ำหนักขยะ (กก.)
              </button>
            </div>

            {/* เลือกพื้นที่บนกราฟ */}
            <select
              value={chartArea}
              onChange={(e) => setChartArea(e.target.value)}
              className="border border-gray-300 rounded-xl px-3 py-1.5 text-xs font-medium bg-white"
            >
              <option value="all">ทั้งตำบลสันกลาง</option>
              {[1, 2, 3, 4, 5, 6, 7].map((m) => (
                <option key={m} value={String(m)}>
                  เฉพาะหมู่ที่ {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* แท่งกราฟ 12 เดือน */}
        <div className="pt-4 overflow-x-auto">
          <div className="min-w-[540px] h-56 flex items-end justify-between gap-2 sm:gap-3 border-b border-gray-200 pb-2 px-1">
            {mainChartBars.map((bar) => {
              const isSelected = bar.month === selectedMonth;
              const heightPct =
                bar.value > 0
                  ? Math.max(8, Math.round((bar.value / maxMainBar) * 100))
                  : 0;

              return (
                <button
                  key={bar.month}
                  type="button"
                  onClick={() => setSelectedMonth(bar.month)}
                  title={`${bar.fullLabel}: ${bar.households} ครัวเรือน · ${formatKg(bar.weightKg)} กก. (${bar.records} รายการ)`}
                  className="flex-1 flex flex-col items-center justify-end h-full group focus:outline-none"
                >
                  <span
                    className={`text-[10px] mb-1 font-semibold transition-colors ${
                      isSelected
                        ? "text-[#085f46]"
                        : "text-gray-500 group-hover:text-gray-900"
                    }`}
                  >
                    {bar.value > 0
                      ? chartMetric === "households"
                        ? bar.value.toLocaleString()
                        : formatKg(bar.value)
                      : "0"}
                  </span>

                  <div className="w-full max-w-[36px] h-40 bg-gray-100/80 rounded-t-lg flex items-end overflow-hidden">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-300 ${
                        isSelected
                          ? "bg-[#085f46]"
                          : "bg-[#7db396] group-hover:bg-[#085f46]/80"
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
          <div className="min-w-[540px] flex items-center justify-between gap-2 sm:gap-3 pt-2 px-1">
            {mainChartBars.map((bar) => {
              const isSelected = bar.month === selectedMonth;
              return (
                <div
                  key={bar.month}
                  className={`flex-1 text-center text-[11px] ${
                    isSelected ? "font-bold text-[#085f46]" : "text-gray-500"
                  }`}
                >
                  {bar.label}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* =========================================================
          ส่วนที่ 2: การ์ดกราฟรายเดือนแยกละเอียดทั้ง 7 หมู่บ้าน
      ========================================================= */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-gray-900 text-base">
              กราฟแนวโน้มรายเดือนแยกตามหมู่บ้าน (หมู่ 1 – หมู่ 7)
            </h3>
            <p className="text-xs text-gray-500">
              แสดงผลตามตัวชี้วัด:{" "}
              <span className="font-semibold text-[#085f46]">
                {chartMetric === "households"
                  ? "จำนวนครัวเรือนที่ร่วมคัดแยก"
                  : "น้ำหนักขยะ (กิโลกรัม)"}
              </span>{" "}
              · แท่งสีเข้มคือเดือน {selectedMonthName}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {(data?.villages || []).map((v) => {
            const vPoints = (data?.monthlyTrend || []).map((pt, idx) => {
              const st = pt.byVillage?.[v.moo] || {
                participating: 0,
                records: 0,
                weightKg: 0,
              };
              return {
                month: pt.month,
                label: THAI_MONTHS_SHORT[idx],
                value: chartMetric === "households" ? st.participating : st.weightKg,
                participating: st.participating,
                weightKg: st.weightKg,
              };
            });

            const maxV = Math.max(...vPoints.map((p) => p.value), 1);
            const yearWeight = vPoints.reduce((s, p) => s + p.weightKg, 0);

            return (
              <div
                key={v.moo}
                className="bg-white border border-gray-200 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-gray-900 text-sm">
                      หมู่ที่ {v.moo}
                    </h4>
                    <p className="text-[11px] text-gray-500">
                      เดือน {THAI_MONTHS_SHORT[Number(selectedMonth) - 1]}:{" "}
                      <span className="font-semibold text-gray-800">
                        {v.participating.toLocaleString()} บ้าน
                      </span>{" "}
                      ({v.percent}%) ·{" "}
                      <span className="font-semibold text-[#085f46]">
                        {formatKg(v.weightKg)} กก.
                      </span>
                    </p>
                  </div>
                  <span className="text-[10px] bg-[#eef3e3] text-[#085f46] font-semibold px-2 py-0.5 rounded-full shrink-0">
                    ทั้งปี {formatKg(yearWeight)} กก.
                  </span>
                </div>

                {/* Mini Bar Chart 12 เดือนของหมู่บ้านนี้ */}
                <div className="h-24 flex items-end justify-between gap-1 pt-2 border-b border-gray-100 pb-1">
                  {vPoints.map((pt) => {
                    const isSel = pt.month === selectedMonth;
                    const hPct =
                      pt.value > 0
                        ? Math.max(10, Math.round((pt.value / maxV) * 100))
                        : 0;
                    return (
                      <button
                        key={pt.month}
                        type="button"
                        onClick={() => setSelectedMonth(pt.month)}
                        title={`หมู่ ${v.moo} เดือน ${pt.label}: ${pt.participating} บ้าน · ${formatKg(pt.weightKg)} กก.`}
                        className="flex-1 h-full flex items-end justify-center group"
                      >
                        <div className="w-full max-w-[14px] h-full bg-gray-100 rounded-t flex items-end overflow-hidden">
                          <div
                            className={`w-full rounded-t transition-all ${
                              isSel
                                ? "bg-[#085f46]"
                                : "bg-[#9ac8ae] group-hover:bg-[#085f46]/70"
                            }`}
                            style={{ height: `${hPct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-[9px] text-gray-400">
                  <span>ม.ค.</span>
                  <span>เม.ย.</span>
                  <span>ก.ค.</span>
                  <span>ต.ค.</span>
                  <span>ธ.ค.</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* =========================================================
          ส่วนที่ 3: ตารางสรุปรายละเอียดทั้ง 7 หมู่บ้าน (เดือนที่เลือก)
      ========================================================= */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-gray-900 text-base">
              ตารางสรุปรายหมู่บ้าน — เดือน{selectedMonthName} พ.ศ. {thaiYear}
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
                    {formatKg(v.weightKg)} กก.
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