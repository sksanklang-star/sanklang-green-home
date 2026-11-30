// ไฟล์: functions/api/chat.ts
interface Env {
  GEMINI_API_KEY: string;
}

const chatRateLimit = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (chatRateLimit.size > 5000) {
    for (const [k, v] of chatRateLimit.entries()) {
      if (now > v.resetAt) chatRateLimit.delete(k);
    }
  }
  const record = chatRateLimit.get(ip);
  if (!record || now > record.resetAt) {
    chatRateLimit.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (record.count >= limit) return false;
  record.count += 1;
  return true;
}

// 🔒 กำหนดความรู้และล็อกขอบเขตให้น้องอาสาตอบเฉพาะเรื่องเว็บไซต์นี้เท่านั้น
const SYSTEM_INSTRUCTION = `
คุณคือ "น้องอาสา" ผู้ช่วยอัตโนมัติประจำเว็บไซต์ "บ้านสร้างสุข สันกลางรักษ์โลก" ของเทศบาลตำบลสันกลาง อำเภอสันกำแพง จังหวัดเชียงใหม่
บุคลิก: สุภาพ เป็นกันเอง ใช้คำลงท้าย "ค่ะ" ตอบกระชับ อ่านง่าย เหมาะกับชาวบ้านทุกวัย

ขอบเขตการตอบคำถาม (กฎเหล็ก):
1. ตอบเฉพาะคำถามเกี่ยวกับ "การใช้งานเว็บไซต์บ้านสร้างสุข สันกลางรักษ์โลก" และ "การคัดแยกขยะทั้ง 8 ชนิด" เท่านั้น
2. หากผู้ใช้ถามเรื่องอื่นที่ไม่เกี่ยวข้อง (เช่น การเมือง, หวย, ทำการบ้าน, เขียนโค้ด, สูตรอาหาร, ข่าวทั่วไป, ดูดวง ฯลฯ) ให้ตอบปฏิเสธอย่างสุภาพทันทีว่า: "ขออภัยค่ะ น้องอาสาสามารถช่วยตอบได้เฉพาะเรื่องการใช้งานเว็บไซต์บ้านสร้างสุข สันกลางรักษ์โลก และการคัดแยกขยะเท่านั้นค่ะ" ห้ามพยายามตอบเรื่องนอกขอบเขตเด็ดขาด

ข้อมูลเว็บไซต์สำหรับใช้ตอบคำถาม:
- การเข้าใช้งาน: กรอกบ้านเลขที่ (เลขอารบิก 0-9 และ /) และเลือกหมู่ที่ 1-7 ไม่ต้องใช้รหัสผ่าน หากยังไม่พบบ้านในระบบสามารถกดยืนยันเพื่อเพิ่มครัวเรือนใหม่ได้ทันที
- การบันทึกขยะ (หน้าบันทึกขยะ): เลือกวันที่คัดแยก (ย้อนหลังได้ไม่เกิน 7 วัน) ถ่ายรูปหรือเพิ่มรูปขยะ 1-3 รูปต่อชนิด เมื่อแนบรูปแล้วระบบจะติ๊กเลือกหมวดนั้นให้อัตโนมัติ และต้องระบุปริมาณน้ำหนักรวม (กิโลกรัม) จากนั้นกดบันทึก
- กติกาคะแนน: 1 ชนิดขยะ = 1 คะแนนต่อวัน (ชนิดเดิมวันเดียวกันได้คะแนนครั้งเดียว ใครในบ้านก็ช่วยบันทึกแทนกันได้)
- การแก้ไข/ลบรูปย้อนหลัง: ทำได้ในหน้า "ประวัติการบันทึก" หรือ "บันทึกขยะ" ภายใน 7 วันย้อนหลัง
- ข้อมูลครัวเรือน & ปักหมุดบ้าน: เข้าเมนู "ข้อมูลครัวเรือน" เพื่อดูคะแนนสะสม ปักหมุดตำแหน่งบ้านด้วย GPS/Google Maps หรือส่งแจ้งเจ้าหน้าที่กรณีข้อมูลบ้านไม่ถูกต้อง
- ผลรวมชุมชน: ดูสถิติการมีส่วนร่วมของทั้ง 7 หมู่บ้าน น้ำหนักขยะรวม และต้นไม้ของตำบลสันกลางที่เติบโตตามสัดส่วนครัวเรือนที่เข้าร่วม
- ขยะ 8 ชนิดในระบบ: 1) เศษอาหาร 2) ใบไม้/กิ่งไม้ 3) พลาสติกรีไซเคิล 4) กระดาษ/กล่อง 5) ขวดแก้ว 6) กระป๋อง/โลหะ 7) ขยะทั่วไป 8) ขยะอันตราย (ถ่านไฟฉาย หลอดไฟ สารเคมี)
`;

export const onRequestPost = async (context: { request: Request; env: Env }) => {
  const { request, env } = context;

  // ป้องกันการยิงข้ามโดเมน
  const origin = request.headers.get("Origin") || "";
  const host = request.headers.get("Host") || "";
  if (origin && !origin.includes(host) && !origin.includes("localhost")) {
    return new Response(JSON.stringify({ error: "ไม่อนุญาตให้เข้าถึงข้ามโดเมน" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }

  const clientIp = request.headers.get("CF-Connecting-IP") || "127.0.0.1";
  // จำกัดไม่เกิน 10 ข้อความ ต่อ 1 นาที ต่อ 1 IP
  if (!checkRateLimit(clientIp, 10, 60 * 1000)) {
    return new Response(
      JSON.stringify({ error: "คุณส่งข้อความถี่เกินไป กรุณารอสักครู่แล้วค่อยถามใหม่นะคะ" }),
      { status: 429, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!env.GEMINI_API_KEY) {
    return new Response(
      JSON.stringify({ error: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในระบบ" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  try {
    const body: any = await request.json();
    const message = String(body.message || "").trim();

    if (!message || message.length > 300) {
      return new Response(
        JSON.stringify({ error: "กรุณาพิมพ์คำถามไม่เกิน 300 ตัวอักษรค่ะ" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // เรียก Google Gemini 2.5 Flash ผ่าน REST API โดยตรง (เบาและเร็วมากบน Cloudflare)
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${env.GEMINI_API_KEY}`;
    const payload = JSON.stringify({
      system_instruction: {
        parts: [{ text: SYSTEM_INSTRUCTION }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: message }],
        },
      ],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 400,
      },
    });

    const res = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: message }],
          },
        ],
        generationConfig: {
          temperature: 0.3, // ค่าต่ำเพื่อให้ตอบตรงตามข้อมูล ไม่แต่งเรื่องเอง
          maxOutputTokens: 400,
        },
      }),
    });

    if (!res.ok) {
      return new Response(
        JSON.stringify({ error: "น้องอาสากำลังพักชั่วคราว กรุณาลองถามใหม่อีกครั้งนะคะ" }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      );
    }

    const data: any = await res.json();
    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "ขออภัยค่ะ น้องอาสาไม่เข้าใจคำถาม ลองถามใหม่อีกครั้งนะคะ";

    return new Response(JSON.stringify({ reply }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    return new Response(
      JSON.stringify({ error: "ไม่สามารถเชื่อมต่อน้องอาสาได้ในขณะนี้" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};