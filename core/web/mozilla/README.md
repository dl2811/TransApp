Bộ máy dịch của Firefox: [bergamot-translator](https://github.com/browsermt/bergamot-translator) 0.4.9 (gói npm `@browsermt/bergamot-translator`), giấy phép
[MPL 2.0](https://www.mozilla.org/MPL/2.0/). Sửa một chỗ so với bản gốc: `translator-worker.js` nạp WebAssembly bằng `instantiate` thay cho
`instantiateStreaming`, để không phụ thuộc kiểu tệp mà app khai báo. Mô hình dịch là của Mozilla và được tải riêng khi người dùng chọn.
