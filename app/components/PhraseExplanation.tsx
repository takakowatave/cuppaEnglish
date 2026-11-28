'use client'

// 表現の解説ブロック。詳細画面とクイズの「解説を見る」で共通。
// 順番: ニュアンス → 使う場面 → アメリカではどう言う？
// 新しい欄 (scene_ja / us_*) が未入力の表現では、ある項目だけ出す。
import type { Phrase } from '@/types/Phrase'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4">
      <h3 className="text-xs font-semibold text-muted mb-1">{title}</h3>
      {children}
    </section>
  )
}

export default function PhraseExplanation({ phrase }: { phrase: Phrase }) {
  const nuance = phrase.explanation_ja ?? phrase.explanation_en
  const hasUs = !!(phrase.us_equivalent || phrase.us_example_en || phrase.us_note_ja)

  return (
    <div>
      {nuance && (
        <Section title="ニュアンス">
          <p className="text-sm text-gray-800 leading-relaxed">{nuance}</p>
        </Section>
      )}
      {phrase.scene_ja && (
        <Section title="使う場面">
          <p className="text-sm text-gray-800 leading-relaxed">{phrase.scene_ja}</p>
        </Section>
      )}
      {hasUs && (
        <Section title="🇺🇸 アメリカではどう言う？">
          <div className="rounded-lg bg-primary-subtle px-3 py-2.5 text-sm text-gray-800">
            {phrase.us_equivalent && (
              <p className="text-base font-semibold text-primary-dark">{phrase.us_equivalent}</p>
            )}
            {phrase.us_example_en && (
              <p className="mt-1 leading-relaxed">{phrase.us_example_en}</p>
            )}
            {phrase.us_example_ja && (
              <p className="text-gray-500 leading-relaxed">{phrase.us_example_ja}</p>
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

