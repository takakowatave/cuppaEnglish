'use client'

// RootLink の PhrasePageClient をオフライン用に削ったもの。
// 外したもの: 保存・ピン留め (Supabase)、構成単語リンク、収録デッキ、通報リンク。
import CardShell from '@/components/CardShell'
import CardHeader from '@/components/CardHeader'
import SenseRow from '@/components/SenseRow'
import Badge from '@/components/Badge'
import { TYPE_LABEL, REGISTER_LABEL, LOCALE_LABEL, pickLabel } from '@/lib/phraseLabels'
import { displayPhrase, phraseHighlightTerms } from '@/lib/phraseDisplay'
import { useAudio } from '@/lib/useAudio'
import type { Phrase, PhraseSense } from '@/types/Phrase'

const LOCALE = 'ja' as const

function sensesOf(p: Phrase): PhraseSense[] {
  if (p.senses && p.senses.length > 0) return p.senses
  return [{
    sense_id: 'legacy',
    meaning_ja: p.meaning_ja,
    meaning_en: p.meaning_en,
    explanation_ja: p.explanation_ja,
    explanation_en: p.explanation_en,
    example_en: p.example_en,
    example_ja: p.example_ja,
  }]
}

export default function PhraseDetail({ phrase }: { phrase: Phrase }) {
  const headword = useAudio(phrase.headword_audio)
  // 同梱している例文音声は代表例文 (example_en) の 1 本だけなので、それと同じ例文の sense にだけ付ける
  const example = useAudio(phrase.example_audio, 1.2)
  const senses = sensesOf(phrase)

  const typeLabel = pickLabel(TYPE_LABEL, phrase.type, LOCALE)
  const registerLabel = phrase.register && phrase.register !== 'neutral'
    ? pickLabel(REGISTER_LABEL, phrase.register, LOCALE)
    : null
  const localeLabel = pickLabel(LOCALE_LABEL, phrase.locale, LOCALE)
  const highlights = phraseHighlightTerms(phrase.phrase)
  const usEquivalent = phrase.locale === 'en-GB' ? phrase.us_equivalent : null

  return (
    <div className="bg-surface">
      <CardShell>
        <CardHeader
          title={displayPhrase(phrase.phrase)}
          onPlayAudio={headword.play}
          audioUnavailable={headword.unavailable}
          headingLevel="h1"
        />

        {(typeLabel || localeLabel || registerLabel) && (
          <div className="flex flex-wrap items-center gap-2 mb-2">
            {typeLabel && <Badge>{typeLabel}</Badge>}
            {localeLabel && <Badge>{localeLabel}</Badge>}
            {registerLabel && <Badge>{registerLabel}</Badge>}
          </div>
        )}

        <div className="flex flex-col gap-5">
          {senses.map((sense, idx) => {
            const hasExampleAudio = !example.unavailable && sense.example_en === phrase.example_en
            return (
              <SenseRow
                key={sense.sense_id}
                meaning={sense.meaning_ja ?? sense.meaning_en ?? ''}
                ordinal={senses.length > 1 ? idx + 1 : undefined}
                example={sense.example_en}
                translation={sense.example_ja}
                displayLocale={LOCALE}
                onPlayExample={hasExampleAudio ? example.play : undefined}
                highlights={highlights}
                phrase={phrase.phrase}
                explanation={sense.explanation_ja ?? sense.explanation_en}
                usEquivalent={idx === 0 ? usEquivalent : null}
              />
            )
          })}
        </div>
      </CardShell>
    </div>
  )
}
