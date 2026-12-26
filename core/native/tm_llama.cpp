#include "tm_llama.h"

#if __has_include(<llama/llama.h>)
#include <llama/llama.h>
#else
#include "llama.h"
#endif

#include <atomic>
#include <cstdlib>
#include <cstring>
#include <mutex>
#include <string>
#include <vector>

struct tm_model {
    llama_model * model = nullptr;
    llama_context * context = nullptr;
    llama_sampler * sampler = nullptr;
    std::vector<llama_token> kept; // những gì đang nằm trong bộ nhớ của mô hình
    std::atomic<bool> cancelled{false};
};

// Lỗi gần nhất llama.cpp ghi ra. GPU hỏng giữa chừng thì llama_decode vẫn có thể báo xong, chỉ có dòng này cho biết.
static std::mutex error_lock;
static std::string last_error;

static void on_log(ggml_log_level level, const char * text, void *) {
    if (level != GGML_LOG_LEVEL_ERROR) return;
    std::lock_guard<std::mutex> hold(error_lock);
    last_error = text;
    while (!last_error.empty() && last_error.back() == '\n') last_error.pop_back();
}

static void clear_error() {
    std::lock_guard<std::mutex> hold(error_lock);
    last_error.clear();
}

static bool has_error() {
    std::lock_guard<std::mutex> hold(error_lock);
    return !last_error.empty();
}

static constexpr int CONTEXT = 1024; // một câu phụ đề và bản dịch của nó ngắn hơn nhiều

tm_model * tm_open(const char * path, int threads, int gpu_layers) {
    static std::once_flag once;
    std::call_once(once, [] {
        llama_log_set(on_log, nullptr);
        llama_backend_init();
    });
    clear_error();

    llama_model_params model_params = llama_model_default_params();
    model_params.n_gpu_layers = gpu_layers;
    ggml_backend_dev_t none[] = { nullptr };
    if (gpu_layers == 0) model_params.devices = none; // không thì llama.cpp vẫn đưa vài phép tính lên GPU
    llama_model * model = llama_model_load_from_file(path, model_params);
    if (!model) return nullptr;

    llama_context_params params = llama_context_default_params();
    params.n_ctx = CONTEXT;
    params.n_batch = CONTEXT;
    params.n_threads = threads;
    params.n_threads_batch = threads;
    params.no_perf = true;
    llama_context * context = llama_init_from_model(model, params);
    if (!context) {
        llama_model_free(model);
        return nullptr;
    }

    auto * result = new tm_model;
    result->model = model;
    result->context = context;
    result->sampler = llama_sampler_chain_init(llama_sampler_chain_default_params());
    llama_sampler_chain_add(result->sampler, llama_sampler_init_penalties(llama_vocab_n_tokens(llama_model_get_vocab(model)), 64, 1.05f, 0.0f, 0.0f));
    llama_sampler_chain_add(result->sampler, llama_sampler_init_greedy());
    llama_set_abort_callback(context, [](void * data) { return static_cast<tm_model *>(data)->cancelled.load(); }, result);
    return result;
}

static bool decode(tm_model * m, llama_token * tokens, int count) {
    if (m->cancelled || llama_decode(m->context, llama_batch_get_one(tokens, count)) != 0) return false;
    m->kept.insert(m->kept.end(), tokens, tokens + count);
    return true;
}

char * tm_complete(tm_model * m, const char * prompt, int max_tokens) {
    m->cancelled = false;
    clear_error();
    const llama_vocab * vocab = llama_model_get_vocab(m->model);
    const int length = static_cast<int>(strlen(prompt));
    std::vector<llama_token> tokens(length + 8);
    const int count = llama_tokenize(vocab, prompt, length, tokens.data(), static_cast<int>(tokens.size()), false, true);
    if (count <= 0 || count >= CONTEXT - 16) return nullptr;
    tokens.resize(count);

    // Phần lời dặn ở đầu câu nào cũng giống nhau: giữ lại, chỉ đọc phần khác. Luôn đọc lại ít nhất một token để có kết quả mới.
    size_t same = 0;
    while (same < m->kept.size() && same + 1 < tokens.size() && m->kept[same] == tokens[same]) same++;
    llama_memory_t memory = llama_get_memory(m->context);
    if (!llama_memory_seq_rm(memory, 0, static_cast<llama_pos>(same), -1)) {
        llama_memory_clear(memory, true);
        same = 0;
    }
    m->kept.resize(same);

    llama_sampler_reset(m->sampler);
    std::string text;
    bool ok = decode(m, tokens.data() + same, count - static_cast<int>(same));
    for (int i = 0; ok && i < max_tokens && static_cast<int>(m->kept.size()) < CONTEXT - 1; i++) {
        llama_token token = llama_sampler_sample(m->sampler, m->context, -1);
        if (llama_vocab_is_eog(vocab, token)) break;
        char piece[256];
        const int size = llama_token_to_piece(vocab, token, piece, sizeof(piece), 0, false);
        if (size > 0) text.append(piece, size);
        ok = decode(m, &token, 1);
    }
    llama_synchronize(m->context);
    ok = ok && !has_error();
    if (!ok) { // không chắc còn gì trong bộ nhớ: lần sau làm lại từ đầu
        llama_memory_clear(memory, true);
        m->kept.clear();
        return nullptr;
    }
    return strdup(text.c_str());
}

char * tm_last_error(void) {
    std::lock_guard<std::mutex> hold(error_lock);
    return strdup(last_error.c_str());
}

void tm_cancel(tm_model * m) { m->cancelled = true; }

void tm_free_text(char * text) { free(text); }

void tm_close(tm_model * m) {
    if (!m) return;
    llama_sampler_free(m->sampler);
    llama_free(m->context);
    llama_model_free(m->model);
    delete m;
}
