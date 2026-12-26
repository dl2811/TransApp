// Dịch bằng mô hình GGUF qua llama.cpp. Giao diện C, dùng chung cho Android (JNI) và iOS (Swift).
#pragma once
#ifdef __cplusplus
extern "C" {
#endif

typedef struct tm_model tm_model;

/// Trả về NULL nếu không mở được. gpu_layers = 0: chỉ dùng CPU.
/// Khi GPU báo lỗi một lần (thường do app ra nền), llama.cpp từ chối mọi câu sau: phải đóng rồi mở lại.
tm_model * tm_open(const char * path, int threads, int gpu_layers);

/// Viết tiếp `prompt` cho tới khi mô hình dừng. Trả về chuỗi UTF-8 phải giải phóng bằng tm_free_text, hoặc NULL nếu lỗi hay bị hủy.
/// Mỗi lúc chỉ một luồng được gọi.
char * tm_complete(tm_model * model, const char * prompt, int max_tokens);

/// Lỗi gần nhất của llama.cpp, rỗng nếu không có. Giải phóng bằng tm_free_text.
char * tm_last_error(void);

/// Gọi được từ luồng khác: làm tm_complete đang chạy dừng sớm.
void tm_cancel(tm_model * model);

void tm_free_text(char * text);
void tm_close(tm_model * model);

#ifdef __cplusplus
}
#endif
