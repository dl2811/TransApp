#include "tm_llama.h"
#include "ggml-backend.h"

#include <cstring>
#include <jni.h>
#include <string>

static tm_model * model_of(jlong handle) { return reinterpret_cast<tm_model *>(handle); }

// Chuỗi đi qua JNI dưới dạng mảng byte UTF-8: NewStringUTF không nhận biểu tượng cảm xúc.
static std::string text_of(JNIEnv * env, jbyteArray bytes) {
    std::string text(env->GetArrayLength(bytes), '\0');
    env->GetByteArrayRegion(bytes, 0, static_cast<jsize>(text.size()), reinterpret_cast<jbyte *>(text.data()));
    return text;
}

extern "C" JNIEXPORT void JNICALL Java_vn_thuyetminh_browser_LlamaTranslator_loadBackends(JNIEnv * env, jclass, jbyteArray folder) {
    ggml_backend_load_all_from_path(text_of(env, folder).c_str());
}

extern "C" JNIEXPORT jlong JNICALL Java_vn_thuyetminh_browser_LlamaTranslator_open(JNIEnv * env, jclass, jbyteArray path, jint threads) {
    return reinterpret_cast<jlong>(tm_open(text_of(env, path).c_str(), threads, 0));
}

extern "C" JNIEXPORT jbyteArray JNICALL Java_vn_thuyetminh_browser_LlamaTranslator_complete(JNIEnv * env, jclass, jlong handle, jbyteArray prompt, jint max_tokens) {
    char * text = tm_complete(model_of(handle), text_of(env, prompt).c_str(), max_tokens);
    if (!text) return nullptr;
    const auto size = static_cast<jsize>(strlen(text));
    jbyteArray result = env->NewByteArray(size);
    env->SetByteArrayRegion(result, 0, size, reinterpret_cast<const jbyte *>(text));
    tm_free_text(text);
    return result;
}

extern "C" JNIEXPORT void JNICALL Java_vn_thuyetminh_browser_LlamaTranslator_cancel(JNIEnv *, jclass, jlong handle) { tm_cancel(model_of(handle)); }

extern "C" JNIEXPORT void JNICALL Java_vn_thuyetminh_browser_LlamaTranslator_close(JNIEnv *, jclass, jlong handle) { tm_close(model_of(handle)); }
