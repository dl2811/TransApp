import SwiftUI

@main
struct ThuyetMinhApp: App {
    @StateObject private var browser = Browser()

    var body: some Scene {
        WindowGroup {
            BrowserView(browser: browser)
        }
    }
}
