// swift-tools-version: 6.0
import PackageDescription

// llama.cpp dựng sẵn cho iOS, lấy từ trang phát hành chính thức. Cùng bản với android/app/src/main/cpp/CMakeLists.txt
let package = Package(
    name: "LlamaKit",
    platforms: [.iOS(.v18)],
    products: [.library(name: "LlamaKit", targets: ["LlamaKit"])],
    targets: [
        .target(name: "LlamaKit", dependencies: ["llama"], path: "Sources/LlamaKit"),
        .binaryTarget(
            name: "llama",
            url: "https://github.com/ggml-org/llama.cpp/releases/download/b13710/llama-b13710-xcframework.zip",
            checksum: "c76bbe9e3cef358e4f3fe6bebd475e4cd03c95dc05ce8fdf91049d41fbaf50b0"
        ),
    ]
)
