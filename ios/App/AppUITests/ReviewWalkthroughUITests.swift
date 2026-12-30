import XCTest

/// App Store 審査用の操作動画を撮るための UI テスト。
/// 起動 → ホーム →「イギリス英語の会話表現」→ precious little の見出し・例文の音声 → 戻る →
/// 「クイズをはじめる」→「はじめる」→ 3問 (答えを見る → 覚えた / まだ / 覚えた)。
final class ReviewWalkthroughUITests: XCTestCase {
    let app = XCUIApplication()

    override func setUp() {
        continueAfterFailure = false
    }

    private func pause(_ s: Double = 1.8) { Thread.sleep(forTimeInterval: s) }

    private func tapText(_ text: String, timeout: TimeInterval = 10) {
        let el = app.webViews.descendants(matching: .any)
            .matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
        XCTAssertTrue(el.waitForExistence(timeout: timeout), "見つからない: \(text)")
        el.tap()
    }

    /// 画面の割合で指定してタップ (音声ボタンなど、ラベルのない要素用)
    private func tapAt(_ x: Double, _ y: Double) {
        app.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)).tap()
    }

    func testReviewWalkthrough() {
        app.launch()
        pause(3)
        tapText("イギリス英語の会話表現")
        pause()
        tapText("precious little")
        pause()
        tapAt(318.0 / 721.0, 808.0 / 1568.0)   // 見出しの音声
        pause(3)
        tapAt(676.0 / 721.0, 998.0 / 1568.0)   // 例文の音声
        pause(4)
        tapText("戻る")
        pause()
        tapText("クイズをはじめる")
        pause(2.5)
        tapText("はじめる")
        pause(2)
        let answers = ["覚えた", "まだ", "覚えた"]
        for a in answers {
            tapText("答えを見る")
            pause(2.5)
            tapText(a)
            pause(2)
        }
        pause(1)
    }
}
