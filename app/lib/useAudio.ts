'use client'

// 同梱 mp3 を再生する。RootLink の useTtsAudio (Cloud Run で都度生成) の置き換え。
// src が null (音声未収録) のときは unavailable=true でボタンを薄くする。
export function playAudioAtRate(url: string, playbackRate = 1) {
  const a = new Audio(url)
  a.playbackRate = playbackRate
  return a.play()
}

export function useAudio(src: string | null | undefined, playbackRate = 1) {
  const play = async () => {
    if (!src) return
    await playAudioAtRate(src, playbackRate).catch(() => {})
  }
  return { play, loading: false, unavailable: !src }
}
