plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "vn.thuyetminh.browser"
    compileSdk = 36
    ndkVersion = "28.2.13676358"

    defaultConfig {
        applicationId = "vn.thuyetminh.browser"
        minSdk = 26
        targetSdk = 36
        versionCode = 9
        versionName = "0.5.4"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a", "x86_64") } // x86_64 chỉ để chạy máy giả lập
        externalNativeBuild {
            cmake {
                abiFilters += listOf("arm64-v8a", "x86_64") // máy 32 bit không đủ bộ nhớ cho mô hình lớn
                arguments += listOf(
                    "-DCMAKE_BUILD_TYPE=Release", "-DANDROID_STL=c++_shared", "-DBUILD_SHARED_LIBS=ON", "-DGGML_NATIVE=OFF", "-DGGML_OPENMP=OFF", "-DGGML_LLAMAFILE=OFF",
                    // Một bản cho mỗi đời CPU, lúc chạy tự chọn bản nhanh nhất.
                    "-DGGML_BACKEND_DL=ON", "-DGGML_CPU_ALL_VARIANTS=ON",
                    "-DLLAMA_BUILD_COMMON=OFF", "-DLLAMA_BUILD_APP=OFF", "-DLLAMA_BUILD_TOOLS=OFF", "-DLLAMA_BUILD_EXAMPLES=OFF", "-DLLAMA_BUILD_TESTS=OFF", "-DLLAMA_BUILD_SERVER=OFF",
                )
            }
        }
    }
    externalNativeBuild { cmake { path = file("src/main/cpp/CMakeLists.txt"); version = "3.31.6" } }
    packaging { jniLibs.useLegacyPackaging = true; jniLibs.excludes += listOf("lib/armeabi-v7a/libonnxruntime.so", "lib/armeabi-v7a/libsherpa-onnx-jni.so") } // llama.cpp dò các bản cho từng CPU trong thư mục thư viện
    signingConfigs {
        // Khóa thử nghiệm, để bản mới cài đè được bản cũ. Không dùng để phát hành.
        getByName("debug") { storeFile = file("debug.keystore") }
    }
    buildFeatures { viewBinding = true; buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }
    sourceSets["main"].assets.srcDir("../../core/web")
    androidResources { noCompress += listOf("wasm", "bin", "onnx") }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.core:core-ktx:1.16.0")
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("com.k2fsa:sherpa-onnx-static-link-onnxruntime:2.0.4@aar") // cùng bản với ios/SpeechKit/Package.swift
    implementation("com.google.mlkit:translate:17.0.3")
    androidTestImplementation("androidx.test.ext:junit-ktx:1.2.1")
    androidTestImplementation("androidx.test:runner:1.6.2")
}
