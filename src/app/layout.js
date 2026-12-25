import "./globals.css";

export const metadata = {
  title: "CROP. — Minimal Batch Image Cropper",
  description:
    "เครื่องมือครอปและปรับแต่งรูปภาพแบบเดี่ยว หลายรูป และทั้งโฟลเดอร์ พร้อมปรับความลึกและส่งออกเป็น ZIP",
};

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body className="font-sans bg-zinc-50 text-zinc-950 antialiased selection:bg-zinc-900 selection:text-white">
        {children}
      </body>
    </html>
  );
}
