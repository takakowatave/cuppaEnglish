import type { Metadata, Viewport } from 'next'
import { Noto_Sans_JP } from 'next/font/google'
import './globals.css'

// 日本語の漢字が中国語の字形で出ないよう、日本語フォントを同梱して指定する。
// Android や日本語以外の言語設定の端末では、OS 任せだと中国語用フォントが選ばれることがある。
// next/font はビルド時にフォントを取り込むので、オフラインのアプリでも使える。
const notoSansJp = Noto_Sans_JP({
  weight: ['400', '500', '700'],
  display: 'swap',
  preload: false,
  variable: '--font-noto-jp',
})

export const metadata: Metadata = {
  title: 'Cuppa English',
  description: 'イギリス英語の会話表現をクイズで覚えるアプリ',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" className={notoSansJp.variable}>
      <body className="bg-surface text-gray-900 antialiased">{children}</body>
    </html>
  )
}
