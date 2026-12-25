cmake_minimum_required(VERSION 3.31)
project(tm_native C CXX)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

if(ANDROID_ABI STREQUAL "arm64-v8a")
    set(GGML_SYSTEM_ARCH "ARM")
else()
    set(GGML_SYSTEM_ARCH "x86")
endif()

include(FetchContent)
# Cùng bản với ios/LlamaKit/Package.swift
FetchContent_Declare(llama GIT_REPOSITORY https://github.com/ggml-org/llama.cpp GIT_TAG b13710 GIT_SHALLOW ON)
FetchContent_MakeAvailable(llama)

set(CORE ${CMAKE_CURRENT_LIST_DIR}/../../../../../core/native)
add_library(tm_native SHARED jni.cpp ${CORE}/tm_llama.cpp)
target_include_directories(tm_native PRIVATE ${CORE})
target_link_libraries(tm_native llama log)
