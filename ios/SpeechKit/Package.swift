// swift-tools-version: 6.0
import PackageDescription

// sherpa-onnx và onnxruntime dựng sẵn cho iOS, lấy từ trang phát hành chính thức. Cùng bản với android/app/build.gradle.kts
let package = Package(
    name: "SpeechKit",
    platforms: [.iOS(.v18)],
    products: [.library(name: "SpeechKit", targets: ["SpeechKit"])],
    targets: [
        .target(name: "SpeechKit", dependencies: ["SherpaOnnxC", "onnxruntime"], path: "Sources/SpeechKit", linkerSettings: [.linkedLibrary("c++")]),
        .binaryTarget(
            name: "SherpaOnnxC",
            url: "https://github.com/k2-fsa/sherpa-onnx/releases/download/xcframework/sherpa-onnx-v2.0.4-ios-static.xcframework.zip",
            checksum: "4a4e58ea56acfb240003cb2fcf15c88117b3afbc75e779ab7fa12c7a005c8979"
        ),
        .binaryTarget(
            name: "onnxruntime",
            url: "https://github.com/csukuangfj/onnxruntime-libs/releases/download/v1.28.2/onnxruntime-ios-static-xcframework-1.28.2.xcframework.zip",
            checksum: "2c2299acbb461d26d4bac4bc85985d40e7c7177ed6072703ae0846d88b0b4599"
        ),
    ]
)
