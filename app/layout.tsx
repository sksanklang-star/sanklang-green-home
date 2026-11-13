import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});
const SITE_URL = "https://sanklang-greenly.com";
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "บ้านสร้างสุข สันกลางรักษ์โลก | ระบบบันทึกการคัดแยกขยะ เทศบาลตำบลสันกลาง",
    template: "%s | บ้านสร้างสุข สันกลางรักษ์โลก",
  },
  description:
    "โครงการบ้านสร้างสุข สันกลางรักษ์โลก ระบบบันทึกข้อมูลการคัดแยกขยะของครัวเรือนและชุมชน ทั้ง 7 หมู่บ้าน โดยเทศบาลตำบลสันกลาง อำเภอสันกำแพง จังหวัดเชียงใหม่",
  keywords: [
    "บ้านสร้างสุข สันกลางรักษ์โลก",
    "บ้านสร้างสุข",
    "สันกลางรักษ์โลก",
    "เทศบาลตำบลสันกลาง",
    "คัดแยกขยะสันกลาง",
    "ธนาคารขยะสันกลาง",
    "อำเภอสันกำแพง",
    "จังหวัดเชียงใหม่",
    "ระบบคัดแยกขยะสันกลาง",
    "เว็บคัดแยกขยะสันกลาง",
  ],
  authors: [{ name: "เทศบาลตำบลสันกลาง อำเภอสันกำแพง จังหวัดเชียงใหม่" }],
  creator: "เทศบาลตำบลสันกลาง",
  publisher: "เทศบาลตำบลสันกลาง",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "th_TH",
    url: SITE_URL,
    siteName: "บ้านสร้างสุข สันกลางรักษ์โลก",
    title: "บ้านสร้างสุข สันกลางรักษ์โลก | เทศบาลตำบลสันกลาง จ.เชียงใหม่",
    description:
      "ร่วมสร้างชุมชนน่าอยู่ เริ่มจากบ้านเรา ระบบบันทึกข้อมูลการคัดแยกขยะของครัวเรือนและชุมชน เทศบาลตำบลสันกลาง อ.สันกำแพง จ.เชียงใหม่",
    images: [
      {
        url: "/nong-asa.png",
        width: 800,
        height: 800,
        alt: "น้องอาสา บ้านสร้างสุข สันกลางรักษ์โลก เทศบาลตำบลสันกลาง",
      },
    ],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
