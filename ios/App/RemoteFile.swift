import WebKit

/// Đọc một khoảng byte của tệp video mà trang đang phát, để bộ thuyết minh lấy phần tiếng. Trang khác miền không cho WebView
/// đọc, nên phần gốc đọc hộ, với đúng cookie và trang nguồn mà trình phát dùng.
@MainActor
final class RemoteFile {
    /// Trang đang xem, đặt làm Referer.
    var page = ""
    private static let limit = 64_000_000
    private var running: [ObjectIdentifier: Task<Void, Never>] = [:]

    func start(_ task: WKURLSchemeTask) {
        let key = ObjectIdentifier(task), page = page
        running[key] = Task {
            let data = await Self.load(task.request.url!, page: page)
            guard !Task.isCancelled else { return } // WebKit không cho trả lời một yêu cầu đã dừng
            running[key] = nil
            let headers = ["Content-Type": "application/octet-stream", "Content-Length": String(data?.count ?? 0), "Access-Control-Allow-Origin": "*"]
            task.didReceive(HTTPURLResponse(url: task.request.url!, statusCode: data == nil ? 502 : 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
            task.didReceive(data ?? Data())
            task.didFinish()
        }
    }

    func stop(_ task: WKURLSchemeTask) { running.removeValue(forKey: ObjectIdentifier(task))?.cancel() }

    private static func load(_ url: URL, page: String) async -> Data? {
        let query = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        func value(_ name: String) -> String { query.first { $0.name == name }?.value ?? "" }
        guard let target = URL(string: value("url")), target.scheme == "https", let host = target.host,
              let from = Int(value("from")), let to = Int(value("to")), from >= 0, to > from, to - from <= limit else { return nil }
        var request = URLRequest(url: target, timeoutInterval: 20)
        request.httpShouldHandleCookies = false
        request.setValue("bytes=\(from)-\(to - 1)", forHTTPHeaderField: "Range")
        if !page.isEmpty { request.setValue(page, forHTTPHeaderField: "Referer") }
        let cookies = await WKWebsiteDataStore.default().httpCookieStore.allCookies().filter { cookie in
            let domain = cookie.domain.hasPrefix(".") ? String(cookie.domain.dropFirst()) : cookie.domain
            return host == domain || (cookie.domain.hasPrefix(".") && host.hasSuffix("." + domain))
        }
        if let header = HTTPCookie.requestHeaderFields(with: cookies)["Cookie"] { request.setValue(header, forHTTPHeaderField: "Cookie") }
        guard let (data, response) = try? await URLSession.shared.data(for: request), let answer = response as? HTTPURLResponse else { return nil }
        // Máy chủ bỏ qua Range thì trả cả tệp từ đầu: chỉ dùng được khi cần phần đầu.
        if answer.statusCode == 206 { return data }
        return answer.statusCode == 200 && from == 0 ? data.prefix(to) : nil
    }
}
