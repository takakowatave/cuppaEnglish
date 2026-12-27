'use client'

// RootLink の PhrasePageClient をオフライン用に削ったもの。
// 外したもの: 保存・ピン留め (Supabase)、構成単語リンク、収録デッキ、通報リンク。
import CardShell from '@/components/CardShell'
import CardHeader from '@/components/CardHeader'
import SenseRow from '@/components/SenseRow'
import Badge from '@/components/Badge'
import PhraseExplanation from '@/components/PhraseExplanation'
import { TYPE_LABEL, REGISTER_LABEL, LOCALE_LABEL, ERA_LABEL, MODE_LABEL, FORMALITY_LABEL, pickLabel } from '@/lib/phraseLabels'
import { displayPhrase, phraseHighlightTerms } from '@/lib/phraseDisplay'
import { useAudio } from '@/lib/useAudio'
import type { Phrase, PhraseSense } from '@/types/Phrase'
import phraseImages from '@/data/phraseImages.json'

const WITH_IMAGE = new Set<string>(phraseImages as string[])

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
  // 新しさ・口語/文語・硬さ。硬さが入っていれば旧 register ラベルより優先する
  const eraLabel = phrase.era ? ERA_LABEL[phrase.era] : null
  const modeLabel = phrase.mode ? MODE_LABEL[phrase.mode] : null
  const formalityLabel = phrase.formality ? FORMALITY_LABEL[phrase.formality] : null
  const labels = [typeLabel, localeLabel, eraLabel, modeLabel, formalityLabel ?? registerLabel]
    .filter((l): l is string => !!l)

  return (
    <div className="bg-surface">
      <CardShell>
        {WITH_IMAGE.has(phrase.id) && (
          // イラストは正方形。上下の余白を少し落として 4:3 で見せる
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/phrases/${phrase.id}.jpg`}
            alt=""
            className="w-full aspect-[4/3] object-cover rounded-xl bg-surface mb-4"
          />
        )}
        <CardHeader
          title={displayPhrase(phrase.phrase)}
          onPlayAudio={headword.play}
          audioUnavailable={headword.unavailable}
          headingLevel="h1"
        />

        {labels.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-2">
            {labels.map((l) => <Badge key={l}>{l}</Badge>)}
          </div>
        )}

        {/* この画面の主役（意味と例文）を薄い水色の面で囲んで一番目立たせる */}
        <div className="flex flex-col gap-5 rounded-xl bg-primary-subtle px-4 py-4">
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
                translationHighlight={sense.example_ja_highlight}
              />
            )
          })}
        </div>

        <PhraseExplanation phrase={phrase} />
      </CardShell>
    </div>
  )
}
