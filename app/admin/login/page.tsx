"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, User, Lock, Loader2, ArrowLeft, Eye, EyeOff } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim() || loading) return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login",
          username: username.trim(),
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "ไม่สามารถเข้าสู่ระบบได้");
        setLoading(false);
        return;
      }

      router.replace("/admin");
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8faf7] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-[#085f46] text-white flex items-center justify-center mx-auto shadow-sm">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-bold text-gray-900">
            ระบบจัดการสำหรับเจ้าหน้าที่
          </h1>
          <p className="text-xs text-gray-500">
            โครงการบ้านสร้างสุข สันกลางรักษ์โลก · เทศบาลตำบลสันกลาง
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* ช่องชื่อผู้ใช้ */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-gray-800">
              ชื่อผู้ใช้ (Username)
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError("");
                }}
                placeholder="กรอกชื่อผู้ใช้"
                autoFocus
                className="w-full bg-white border border-gray-300 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#085f46]/20 focus:border-[#085f46]"
              />
            </div>
          </div>

          {/* ช่องรหัสผ่าน */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-gray-800">
              รหัสผ่าน (Password)
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError("");
                }}
                placeholder="กรอกรหัสผ่าน"
                className="w-full bg-white border border-gray-300 rounded-xl pl-10 pr-10 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#085f46]/20 focus:border-[#085f46]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                aria-label="แสดง/ซ่อนรหัสผ่าน"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs px-3.5 py-2.5 rounded-xl">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !username.trim() || !password.trim()}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#085f46] hover:bg-[#064e39] disabled:opacity-60 text-white font-semibold text-sm py-3 rounded-xl transition-colors"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{loading ? "กำลังตรวจสอบ..." : "เข้าสู่ระบบเจ้าหน้าที่"}</span>
          </button>
        </form>

        <div className="pt-2 border-t border-gray-100 text-center">
          <Link
            href="/home"
            className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-[#085f46] font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>กลับหน้าหลักสำหรับประชาชน</span>
          </Link>
        </div>
      </div>
    </div>
  );
}