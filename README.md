# Thuyết Minh

Trình duyệt cho Android và iOS, dịch video nước ngoài và đọc bản dịch tiếng Việt khớp với hình. Phi thương mại.

**Đây là bản thử đầu tiên.** Bản này hỗ trợ video YouTube có phụ đề (soạn tay hoặc tự động). Video không có phụ đề và các trang khác chưa được hỗ trợ.

## Cách hoạt động

Mọi thứ chạy trên điện thoại, không có máy chủ riêng.

1. `core/web/page.js` được chèn vào trang YouTube, đọc phụ đề mà trình phát của trang tự tải về và báo giờ của video.
2. `core/web/engine.js` chạy trong một WebView ẩn: gộp phụ đề thành câu (`cues.js`), nhờ phần gốc dịch, tạo tiếng bằng [ViVút](https://github.com/toantranct/vivut-tts), rồi quyết định lúc nào đọc câu nào (`narrator.js`). Chưa làm kịp thì cho video chờ.
3. Phần gốc (`android/`, `ios/`) lo giao diện trình duyệt, dịch và phát tiếng.

## Bộ dịch

Người dùng chọn trong phần cài đặt. Danh sách mô hình tải thêm nằm ở `core/web/models.json`.

| Bộ dịch | Dung lượng | Chạy bằng |
|---|---|---|
| Mặc định của máy | khoảng 30 MB mỗi thứ tiếng (Android) | ML Kit trên Android, Translation của Apple trên iOS |
| Mozilla, chỉ từ tiếng Anh | 28 MB | WebAssembly trong WebView ẩn (`core/web/mozilla.js`) |
| [Hy-MT2 1.8B](https://huggingface.co/tencent/Hy-MT2-1.8B-GGUF) Q4_K_M | 1,1 GB | llama.cpp (`core/native/`) |

## Build

| Việc | Lệnh |
|---|---|
| Kiểm tra phần chung | `npm test` (Node 22) |
| Android | `cd android && ./gradlew :app:assembleDebug` |
| iOS (cần macOS, Xcode 26) | `cd ios && xcodegen generate`, rồi mở `ThuyetMinh.xcodeproj` |

Mỗi lần đẩy mã, GitHub Actions build cả hai bản. Tải ở trang Actions, mục Artifacts. Bản iOS chưa ký: cài bằng Sideloadly hoặc công cụ tương tự với Apple ID của bạn.

`android/app/debug.keystore` là khóa thử nghiệm công khai, không dùng để phát hành.

## Phần mềm của bên thứ ba

`core/web/vivut/` là ViVút 1.0.1 (gói npm `vivut`), giấy phép Apache 2.0. Xem `LICENSE` và `NOTICE` trong thư mục đó.

`core/web/mozilla/` là bergamot-translator 0.4.9, giấy phép MPL 2.0. llama.cpp (MIT) được tải về lúc build. Mô hình Hy-MT2 theo giấy phép Apache 2.0.
