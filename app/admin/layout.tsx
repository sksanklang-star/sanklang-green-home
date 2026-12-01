"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Image as ImageIcon,
  Trash2,
  Home,
  Settings,
  LogOut,
  ShieldCheck,
  Menu,
  X,
  Loader2,
  ArrowLeft,
} from "lucide-react";

const ADMIN_NAV = [
  { name: "ภาพรวม (Dashboard)", href: "/admin", icon: LayoutDashboard },
  { name: "ตรวจสอบรูปภาพ", href: "/admin/moderation", icon: ImageIcon },
  { name: "ถังขยะ / หลักฐาน", href: "/admin/trash", icon: Trash2 },
  { name: "ครัวเรือน & แจ้งแก้ไข", href: "/admin/households", icon: Home },
  { name: "ตั้งค่า & ส่งออกรายงาน", href: "/admin/settings", icon: Settings },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === "/admin/login";

  const [checkingAuth, setCheckingAuth] = useState(!isLoginPage);
  const [authorized, setAuthorized] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (isLoginPage) {
      setCheckingAuth(false);
      return;
    }

    // ถ้าตรวจสิทธิ์ผ่านแล้วในรอบนี้ ไม่ต้องยิงเช็คซ้ำทุกครั้งที่กดเปลี่ยนหน้าใน Sidebar
    if (authorized) {
      setCheckingAuth(false);
      return;
    }

    let cancelled = false;
    setCheckingAuth(true);

    fetch("/api/admin/auth", {
      method: "GET",
      cache: "no-store",
      credentials: "include",
    })
      .then((res) => {
        if (cancelled) return;
        if (res.ok) {
          setAuthorized(true);
        } else if (res.status === 401) {
          // เด้งไปหน้า Login เฉพาะเมื่อยืนยันว่าไม่มีสิทธิ์/หมดอายุจริง (401) เท่านั้น
          setAuthorized(false);
          router.replace("/admin/login");
        }
      })
      .catch(() => {
        // กรณีเน็ตสะดุดชั่วคราว ไม่เตะออกจากระบบทันที
      })
      .finally(() => {
        if (!cancelled) setCheckingAuth(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isLoginPage, authorized, router]);

  const handleLogout = async () => {
    await fetch("/api/admin/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    }).catch(() => {});
    setAuthorized(false);
    router.replace("/admin/login");
  };

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (checkingAuth || !authorized) {
    return (
      <div className="min-h-screen bg-[#fbfcfa] flex flex-col items-center justify-center text-gray-500 gap-2">
        <Loader2 className="w-7 h-7 animate-spin text-[#085f46]" />
        <p className="text-xs">กำลังตรวจสอบสิทธิ์เจ้าหน้าที่...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#fbfcfa] text-gray-800">
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex w-64 bg-[#f8faf7] border-r border-gray-200 flex-col justify-between sticky top-0 h-screen shrink-0">
        <div>
          <div className="p-5 flex items-center gap-3 border-b border-gray-200/70">
            <div className="w-10 h-10 rounded-xl bg-[#085f46] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-gray-900 text-sm truncate">
                ระบบเจ้าหน้าที่
              </h1>
              <p className="text-[11px] text-gray-500 truncate">
                เทศบาลตำบลสันกลาง
              </p>
            </div>
          </div>

          <nav className="p-3 space-y-1">
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-[#e5efe3] text-[#085f46] font-semibold"
                      : "text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? "text-[#085f46]" : "text-gray-500"
                    }`}
                  />
                  <span className="truncate">{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-gray-200 space-y-1">
          <Link
            href="/home"
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-gray-600 hover:bg-gray-100"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>กลับหน้าประชาชน</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed top-0 left-0 bottom-0 w-72 bg-[#f8faf7] z-10 flex flex-col justify-between shadow-2xl">
            <div>
              <div className="p-4 flex items-center justify-between border-b border-gray-200">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#085f46] text-white flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <span className="font-bold text-sm text-gray-900">
                    ระบบเจ้าหน้าที่
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 text-gray-500"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="p-3 space-y-1">
                {ADMIN_NAV.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                        isActive
                          ? "bg-[#e5efe3] text-[#085f46] font-semibold"
                          : "text-gray-700 hover:bg-gray-100"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.name}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
            <div className="p-3 border-t border-gray-200 space-y-1">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50"
              >
                <LogOut className="w-4 h-4" />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b border-gray-200 bg-white px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-1.5 rounded-lg text-gray-600 hover:bg-gray-100"
              aria-label="เปิดเมนู"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-semibold text-gray-800">
              ผู้ดูแลระบบ · บ้านสร้างสุข สันกลางรักษ์โลก
            </span>
          </div>
          <span className="text-xs bg-[#e5efe3] text-[#085f46] font-semibold px-3 py-1 rounded-full">
            Admin Mode
          </span>
        </header>

        <main className="flex-1 p-4 md:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}