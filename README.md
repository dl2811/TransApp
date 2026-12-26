# Thuyết Minh

Ứng dụng Android và iOS dịch video nước ngoài và đọc bản dịch tiếng Việt khớp với hình. Mở app là thấy danh sách trang để xem và phần cài đặt; trang được mở ngay trong app. Phi thương mại.

**Đây là bản thử.** Có phụ đề (soạn tay hoặc tự động) thì app dịch phụ đề, trên YouTube, Vimeo và Dailymotion. Không có phụ đề thì app nghe tiếng trong video, nếu đã tải mô hình nghe; Bilibili, Douyin, RedNote, Facebook và Kuaishou luôn dùng cách này. Rutube chưa được hỗ trợ.

## Cách hoạt động

Mọi thứ chạy trên điện thoại, không có máy chủ riêng.

1. `core/web/page-sites.js` và `page.js` được chèn vào trang video, đọc phụ đề của trang và báo giờ của video. Cách làm riêng cho từng trang nằm ở `page-sites.js`.
2. `core/web/engine.js` chạy trong một WebView ẩn: gộp phụ đề thành câu (`cues.js`), nhờ phần gốc dịch, tạo tiếng bằng [ViVút](https://github.com/toantranct/vivut-tts), rồi quyết định lúc nào đọc câu nào (`narrator.js`). Chưa làm kịp thì cho video chờ.
3. Phần gốc (`android/`, `ios/`) lo giao diện, dịch và phát tiếng. Danh sách trang nằm ở `core/web/sites.json`; trang có `narrated` thì được chèn `page.js`.

## Video không có phụ đề

1. `listen.js` được chèn trước khi trang chạy, nghe ké dữ liệu mà trình phát của trang đưa cho MediaSource. `demux.js` tách phần tiếng khỏi MP4 hoặc WebM. Không mở video lần hai, và bỏ qua nội dung bị khóa bản quyền. Trang phát một tệp MP4 thường thì phần gốc đọc các khoảng byte chứa tiếng (`RemoteFile`).
2. `listener.js` trong WebView ẩn giải mã thành từng đoạn tối đa 24 giây, bắt đầu từ chỗ đang xem, và nhờ phần gốc nhận dạng (`SpeechListener`, dùng [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)).
3. Lời nghe được đi tiếp như phụ đề. Video chờ tới khi có sẵn khoảng 12 giây, sau đó app nghe tiếp trong lúc phát.

| Mô hình nghe | Dung lượng | Tiếng |
|---|---|---|
| [SenseVoice Small](https://github.com/FunAudioLLM/SenseVoice) int8 | 240 MB | Trung, Quảng Đông, Nhật, Hàn, Anh |
| [Parakeet Ultra](https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-ultra-int8) int8 | 672 MB | Anh, Nga |

Tải cả hai thì SenseVoice nghe đoạn đầu để biết thứ tiếng, rồi app chọn mô hình hợp hơn.

## Bộ dịch

Người dùng chọn trong phần cài đặt. Danh sách mô hình tải thêm nằm ở `core/web/models.json`.

| Bộ dịch | Dung lượng | Chạy bằng |
|---|---|---|
| Mặc định của máy | khoảng 30 MB mỗi thứ tiếng (Android) | ML Kit trên Android, Translation của Apple trên iOS |
| Mozilla, chỉ từ tiếng Anh | 27 MB | WebAssembly trong WebView ẩn (`core/web/mozilla.js`) |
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

sherpa-onnx (Apache 2.0) và onnxruntime (MIT) được tải về lúc build. `core/web/silero_vad.onnx` là Silero VAD (MIT). Parakeet Ultra theo CC BY 4.0. SenseVoice theo giấy phép mô hình của FunASR, xem [FunASR](https://github.com/modelscope/FunASR#license).
