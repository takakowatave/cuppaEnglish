'use client'

// 表現の解説ブロック。詳細画面とクイズの「解説を見る」で共通。
// 順番: ニュアンス → 使う場面 → アメリカではどう言う？
// 新しい欄 (scene_ja / us_*) が未入力の表現では、ある項目だけ出す。
// アメリカ英語は補足なので、ニュアンス・使う場面と同じ地の文の見た目にそろえる（強調しない）。
import type { Phrase } from '@/types/Phrase'

// 見出しの小さなクレイ素材（どの表現でも同じ組み合わせ）
function Section({ title, icon, children }: { title: string; icon?: string; children: React.ReactNode }) {
  return (
    <section className="mt-4">
      <h3 className="flex items-center gap-1 text-xs font-semibold text-muted mb-1">
        {icon && <img src={icon} alt="" aria-hidden="true" className="h-4 w-4 object-contain" />}
        {title}
      </h3>
      {children}
    </section>
  )
}

export default function PhraseExplanation({ phrase }: { phrase: Phrase }) {
  const nuance = phrase.explanation_ja ?? phrase.explanation_en
  // アメリカでも同じ言い方の表現は、us_example_en に上の例文と同じ文が入っている（92件）。
  // そのまま出すと同じ例文が画面に2回並ぶので、上の例文と同じなら出さない。
  const norm = (s: string | null | undefined) => (s ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
  const usExampleIsSame = !!phrase.us_example_en && norm(phrase.us_example_en) === norm(phrase.example_en)
  const usExampleEn = usExampleIsSame ? null : phrase.us_example_en
  const usExampleJa = usExampleIsSame ? null : phrase.us_example_ja
  const hasUs = !!(phrase.us_equivalent || usExampleEn || phrase.us_note_ja)

  return (
    <div>
      {nuance && (
        <Section title="ニュアンス" icon="/deco/bitten.webp">
          <p className="text-sm text-gray-800 leading-relaxed">{nuance}</p>
        </Section>
      )}
      {phrase.scene_ja && (
        <Section title="使う場面" icon="/deco/cup.webp">
          <p className="text-sm text-gray-800 leading-relaxed">{phrase.scene_ja}</p>
        </Section>
      )}
      {hasUs && (
        <Section title="アメリカではどう言う？" icon="/deco/book.webp">
          {/* 主役はイギリス英語の見出し語なので、アメリカ英語は色も背景も付けない補足として出す */}
          <div className="text-sm text-gray-800">
            {phrase.us_equivalent && (
              <p className="font-semibold">{phrase.us_equivalent}</p>
            )}
            {usExampleEn && (
              <p className="mt-1 leading-relaxed">{usExampleEn}</p>
            )}
            {usExampleJa && (
              <p className="text-gray-500 leading-relaxed">{usExampleJa}</p>
            )}
            {phrase.us_note_ja && (
              <p className="mt-2 leading-relaxed">{phrase.us_note_ja}</p>
            )}
          </div>
        </Section>
      )}
    </div>
  )
}

