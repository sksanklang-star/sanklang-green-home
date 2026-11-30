"use client";

import React, { useState, useRef, useEffect } from "react";
import { Bot, X, Send, Loader2 } from "lucide-react";

interface ChatMessage {
  role: "user" | "bot";
  text: string;
}

const QUICK_QUESTIONS = [
  "วิธีบันทึกขยะทำยังไง?",
  "ลบรูปหรือแก้ไขย้อนหลังได้ไหม?",
  "ขยะอันตรายมีอะไรบ้าง?",
  "ปักหมุดบ้านตรงไหน?",
];

export default function NongAsaChat() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "bot",
      text: "สวัสดีค่ะ น้องอาสายินดีให้บริการค่ะ สอบถามวิธีใช้งานเว็บ หรือวิธีคัดแยกขยะได้เลยนะคะ 🌿",
    },
  ]);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open]);

  const sendMessage = async (textToSend: string) => {
    const cleanText = textToSend.trim();
    if (!cleanText || loading) return;

    setMessages((prev) => [...prev, { role: "user", text: cleanText }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: cleanText }),
      });

      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          { role: "bot", text: data.error || "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้งนะคะ" },
        ]);
      } else {
        setMessages((prev) => [...prev, { role: "bot", text: data.reply }]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "bot", text: "ไม่สามารถเชื่อมต่ออินเทอร์เน็ตได้ กรุณาลองใหม่นะคะ" },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* หน้าต่างแชทน้องอาสา */}
      {open && (
        <div className="fixed bottom-20 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] max-w-sm bg-white border border-gray-200 rounded-3xl shadow-2xl flex flex-col overflow-hidden h-[480px] max-h-[75vh]">
          {/* ส่วนหัวแชท */}
          <div className="bg-[#085f46] text-white px-4 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center overflow-hidden shrink-0">
                <img
                  src="/nong-asa.png"
                  alt="น้องอาสา"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              </div>
              <div>
                <h4 className="font-bold text-sm leading-tight">น้องอาสา</h4>
                <p className="text-[11px] text-green-100">
                  ผู้ช่วยเว็บสันกลางรักษ์โลก
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-full hover:bg-white/15 transition-colors"
              aria-label="ปิดหน้าต่างแชท"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* พื้นที่ข้อความ */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#fbfcfa]">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-[#085f46] text-white rounded-br-sm"
                      : "bg-white border border-gray-200 text-gray-800 rounded-bl-sm shadow-xs"
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-white border border-gray-200 rounded-2xl px-3.5 py-2.5 text-xs text-gray-500 flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#085f46]" />
                  <span>น้องอาสากำลังพิมพ์...</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* ปุ่มคำถามยอดฮิต (แสดงเมื่อเพิ่งเปิดแชท) */}
          {messages.length <= 2 && !loading && (
            <div className="px-3 py-2 bg-white border-t border-gray-100 flex flex-wrap gap-1.5">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="text-[11px] bg-[#eef3e3] hover:bg-[#e1ebd0] text-[#085f46] font-medium px-2.5 py-1 rounded-full transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* ช่องพิมพ์ข้อความ */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-3 bg-white border-t border-gray-200 flex items-center gap-2"
          >
            <input
              type="text"
              maxLength={300}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="พิมพ์คำถามเกี่ยวกับเว็บไซต์..."
              className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#085f46]/20 focus:border-[#085f46]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2.5 rounded-xl bg-[#085f46] hover:bg-[#064e39] disabled:opacity-50 text-white transition-colors shrink-0"
              aria-label="ส่งข้อความ"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* ปุ่มลอย "ถามน้องอาสา" มุมขวาล่าง */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="fixed bottom-5 right-6 z-40 flex items-center gap-2.5 bg-[#085f46] hover:bg-[#064e39] text-white pl-2 pr-4 py-2 rounded-full shadow-lg hover:shadow-xl transition-all"
      >
        <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center overflow-hidden shrink-0">
          <img
            src="/nong-asa.png"
            alt="น้องอาสา"
            className="w-full h-full object-cover"
          />
        </div>
        <span className="text-sm font-semibold">ถามน้องอาสา</span>
      </button>
    </>
  );
}