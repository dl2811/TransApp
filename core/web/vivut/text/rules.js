// Made by js/tools/build_text.py from textnorm_vi_rules.py. Change the rules there, not here.
import { r, sub, search, fullmatch, findall, splitAt, apply, has, get, sum, any, all, zip, isdisjoint, split, rstrip, strip, isascii, isupper, isdigit } from "./python.js";

const _TITLES = { GS: "giáo sư", PGS: "phó giáo sư", TSKH: "tiến sĩ khoa học", TS: "tiến sĩ", ThS: "thạc sĩ", Ths: "thạc sĩ", NCS: "nghiên cứu sinh", BSCKII: "bác sĩ chuyên khoa hai", BSCKI: "bác sĩ chuyên khoa một", BSCK2: "bác sĩ chuyên khoa hai", BSCK1: "bác sĩ chuyên khoa một", CKII: "chuyên khoa hai", CKI: "chuyên khoa một", CK2: "chuyên khoa hai", CK1: "chuyên khoa một", BSNT: "bác sĩ nội trú", BS: "bác sĩ", Bs: "bác sĩ", DS: "dược sĩ", "ĐD": "điều dưỡng", LS: "luật sư", KTS: "kiến trúc sư", KS: "kỹ sư", HLV: "huấn luyện viên", NSND: "nghệ sĩ nhân dân", "NSƯT": "nghệ sĩ ưu tú", NGND: "nhà giáo nhân dân", "NGƯT": "nhà giáo ưu tú", NS: "nghệ sĩ", CN: "cử nhân", TTND: "thầy thuốc nhân dân", "TTƯT": "thầy thuốc ưu tú" };
const _PLACES = { Q: "quận", P: "phường", H: "huyện", X: "xã", "Đ": "đường", T: "tỉnh" };
const _ABBREVIATIONS = { UBND: "uỷ ban nhân dân", "HĐND": "hội đồng nhân dân", UBMTTQ: "uỷ ban mặt trận tổ quốc", MTTQ: "mặt trận tổ quốc", QH: "quốc hội", "ĐBQH": "đại biểu quốc hội", UBTVQH: "uỷ ban thường vụ quốc hội", VPQH: "văn phòng quốc hội", VPCP: "văn phòng chính phủ", TTCP: "thanh tra chính phủ", TTg: "thủ tướng", "TƯ": "trung ương", TW: "trung ương", TBT: "tổng bí thư", BCH: "ban chấp hành", "BCĐ": "ban chỉ đạo", BTC: "ban tổ chức", BGK: "ban giám khảo", BQL: "ban quản lý", BQLDA: "ban quản lý dự án", "BĐH": "ban điều hành", "BGĐ": "ban giám đốc", "BLĐ": "ban lãnh đạo", "HĐBT": "hội đồng bộ trưởng", NQ: "nghị quyết", "NĐ": "nghị định", "QĐ": "quyết định", BCA: "bộ công an", BQP: "bộ quốc phòng", BYT: "bộ y tế", BNG: "bộ ngoại giao", "BGDĐT": "bộ giáo dục và đào tạo", BKHCN: "bộ khoa học và công nghệ", "BKHĐT": "bộ kế hoạch và đầu tư", BTNMT: "bộ tài nguyên và môi trường", BNNPTNT: "bộ nông nghiệp và phát triển nông thôn", BGTVT: "bộ giao thông vận tải", "BLĐTBXH": "bộ lao động thương binh và xã hội", BTTTT: "bộ thông tin và truyền thông", GTVT: "giao thông vận tải", "GDĐT": "giáo dục đào tạo", TNMT: "tài nguyên môi trường", KHCN: "khoa học công nghệ", "KHĐT": "kế hoạch đầu tư", "LĐTBXH": "lao động thương binh xã hội", NNPTNT: "nông nghiệp phát triển nông thôn", TTTT: "thông tin truyền thông", TBXH: "thương binh xã hội", VHTT: "văn hoá thể thao", VHXH: "văn hoá xã hội", VKS: "viện kiểm sát", VKSND: "viện kiểm sát nhân dân", VKSNDTC: "viện kiểm sát nhân dân tối cao", TAND: "toà án nhân dân", TANDTC: "toà án nhân dân tối cao", TANDCC: "toà án nhân dân cấp cao", THADS: "thi hành án dân sự", "CQĐT": "cơ quan điều tra", "CSĐT": "cảnh sát điều tra", CSHS: "cảnh sát hình sự", CSGT: "cảnh sát giao thông", "CSCĐ": "cảnh sát cơ động", CSKV: "cảnh sát khu vực", CSND: "cảnh sát nhân dân", CAND: "công an nhân dân", CATP: "công an thành phố", ANTT: "an ninh trật tự", ANQP: "an ninh quốc phòng", QPAN: "quốc phòng an ninh", ANTQ: "an ninh tổ quốc", PCCC: "phòng cháy chữa cháy", CNCH: "cứu nạn cứu hộ", PCTT: "phòng chống thiên tai", TKCN: "tìm kiếm cứu nạn", "QĐND": "quân đội nhân dân", "QĐNDVN": "quân đội nhân dân việt nam", "BĐBP": "bộ đội biên phòng", BTL: "bộ tư lệnh", BCHQS: "ban chỉ huy quân sự", LLVT: "lực lượng vũ trang", LLVTND: "lực lượng vũ trang nhân dân", DQTV: "dân quân tự vệ", NVQS: "nghĩa vụ quân sự", TQLC: "thuỷ quân lục chiến", BLHS: "bộ luật hình sự", BLTTHS: "bộ luật tố tụng hình sự", BLDS: "bộ luật dân sự", BLTTDS: "bộ luật tố tụng dân sự", "BLLĐ": "bộ luật lao động", KSV: "kiểm sát viên", "ĐTV": "điều tra viên", ATGT: "an toàn giao thông", TTATGT: "trật tự an toàn giao thông", TNGT: "tai nạn giao thông", "TNLĐ": "tai nạn lao động", "ATLĐ": "an toàn lao động", "ATVSLĐ": "an toàn vệ sinh lao động", GPLX: "giấy phép lái xe", GPMB: "giải phóng mặt bằng", "TĐC": "tái định cư", TTHC: "thủ tục hành chính", CCHC: "cải cách hành chính", DVC: "dịch vụ công", CCCD: "căn cước công dân", CMND: "chứng minh nhân dân", CMTND: "chứng minh thư nhân dân", CMT: "chứng minh thư", HKTT: "hộ khẩu thường trú", GKS: "giấy khai sinh", "ĐKKD": "đăng ký kinh doanh", "ĐKKH": "đăng ký kết hôn", GPXD: "giấy phép xây dựng", GPKD: "giấy phép kinh doanh", GCN: "giấy chứng nhận", "GCNQSDĐ": "giấy chứng nhận quyền sử dụng đất", "QSDĐ": "quyền sử dụng đất", NSNN: "ngân sách nhà nước", KBNN: "kho bạc nhà nước", QLNN: "quản lý nhà nước", CBCC: "cán bộ công chức", CBCCVC: "cán bộ công chức viên chức", CCVC: "công chức viên chức", CNVC: "công nhân viên chức", "CNVCLĐ": "công nhân viên chức lao động", BHXH: "bảo hiểm xã hội", BHYT: "bảo hiểm y tế", BHTN: "bảo hiểm thất nghiệp", ASXH: "an sinh xã hội", BTXH: "bảo trợ xã hội", "NLĐ": "người lao động", "NSDLĐ": "người sử dụng lao động", "BHLĐ": "bảo hộ lao động", "HĐLĐ": "hợp đồng lao động", "XKLĐ": "xuất khẩu lao động", "LĐLĐ": "liên đoàn lao động", "CĐCS": "công đoàn cơ sở", "ĐTN": "đoàn thanh niên", "ĐVTN": "đoàn viên thanh niên", TNCS: "thanh niên cộng sản", TNTP: "thiếu niên tiền phong", TNXP: "thanh niên xung phong", LHPN: "liên hiệp phụ nữ", HLHPN: "hội liên hiệp phụ nữ", CCB: "cựu chiến binh", NCT: "người cao tuổi", NKT: "người khuyết tật", "KHHGĐ": "kế hoạch hoá gia đình", "XĐGN": "xoá đói giảm nghèo", NTM: "nông thôn mới", MTQG: "mục tiêu quốc gia", KTXH: "kinh tế xã hội", TDP: "tổ dân phố", "ĐCSVN": "đảng cộng sản việt nam", "ĐCS": "đảng cộng sản", CHXHCN: "cộng hoà xã hội chủ nghĩa", CHXHCNVN: "cộng hoà xã hội chủ nghĩa việt nam", XHCN: "xã hội chủ nghĩa", CNXH: "chủ nghĩa xã hội", CNTB: "chủ nghĩa tư bản", VNDCCH: "việt nam dân chủ cộng hoà", VNCH: "việt nam cộng hoà", QLVNCH: "quân lực việt nam cộng hoà", CHDCND: "cộng hoà dân chủ nhân dân", CHND: "cộng hoà nhân dân", CHLB: "cộng hoà liên bang", "ĐCSTQ": "đảng cộng sản trung quốc", LHQ: "liên hợp quốc", "HĐBA": "hội đồng bảo an", "ĐSQ": "đại sứ quán", LSQ: "lãnh sự quán", TCN: "trước công nguyên", SCN: "sau công nguyên", VN: "việt nam", HN: "hà nội", HCM: "hồ chí minh", SG: "sài gòn", BRVT: "bà rịa vũng tàu", "ĐBSCL": "đồng bằng sông cửu long", "ĐBSH": "đồng bằng sông hồng", TP: "thành phố", KTTV: "khí tượng thuỷ văn", "BĐKH": "biến đổi khí hậu", "CĐS": "chuyển đổi số", ATTT: "an toàn thông tin", TTXH: "trật tự xã hội", QLHC: "quản lý hành chính", CSQLHC: "cảnh sát quản lý hành chính", TNHS: "trách nhiệm hình sự", KNTC: "khiếu nại tố cáo", PCTN: "phòng chống tham nhũng", PCTP: "phòng chống tội phạm", PCLB: "phòng chống lụt bão", HCC: "hành chính công", PVHCC: "phục vụ hành chính công", CBCS: "cán bộ chiến sĩ", ANCT: "an ninh chính trị", BCT: "bộ chính trị", UVBCT: "uỷ viên bộ chính trị", UBKT: "uỷ ban kiểm tra", BBT: "ban bí thư", TGTW: "tuyên giáo trung ương", "VPĐK": "văn phòng đăng ký", "VPĐD": "văn phòng đại diện", KTNN: "kiểm toán nhà nước", NNMT: "nông nghiệp và môi trường", BNNMT: "bộ nông nghiệp và môi trường", SNNMT: "sở nông nghiệp và môi trường", "ĐTNN": "đầu tư nước ngoài", GTCC: "giao thông công cộng", BVTV: "bảo vệ thực vật", GHPGVN: "giáo hội phật giáo việt nam", TTXVN: "thông tấn xã việt nam", TNHH: "trách nhiệm hữu hạn", CTCP: "công ty cổ phần", TMCP: "thương mại cổ phần", CP: "cổ phần", DN: "doanh nghiệp", DNTN: "doanh nghiệp tư nhân", DNNN: "doanh nghiệp nhà nước", DNNVV: "doanh nghiệp nhỏ và vừa", DNVVN: "doanh nghiệp vừa và nhỏ", HTX: "hợp tác xã", TCT: "tổng công ty", "TGĐ": "tổng giám đốc", "PTGĐ": "phó tổng giám đốc", "GĐ": "giám đốc", "PGĐ": "phó giám đốc", PCT: "phó chủ tịch", "HĐQT": "hội đồng quản trị", "HĐTV": "hội đồng thành viên", "ĐHĐCĐ": "đại hội đồng cổ đông", "ĐHCĐ": "đại hội cổ đông", "VĐL": "vốn điều lệ", VCSH: "vốn chủ sở hữu", "TSCĐ": "tài sản cố định", "TSĐB": "tài sản đảm bảo", "TSBĐ": "tài sản bảo đảm", BCTC: "báo cáo tài chính", KQKD: "kết quả kinh doanh", SVCK: "so với cùng kỳ", SXKD: "sản xuất kinh doanh", KD: "kinh doanh", SX: "sản xuất", XNK: "xuất nhập khẩu", XK: "xuất khẩu", NK: "nhập khẩu", KDTM: "kinh doanh thương mại", LN: "lợi nhuận", LNST: "lợi nhuận sau thuế", LNTT: "lợi nhuận trước thuế", DTT: "doanh thu thuần", GTGT: "giá trị gia tăng", TNCN: "thu nhập cá nhân", TNDN: "thu nhập doanh nghiệp", "TTĐB": "tiêu thụ đặc biệt", GTGC: "giảm trừ gia cảnh", MST: "mã số thuế", "HĐĐT": "hoá đơn điện tử", "HĐMB": "hợp đồng mua bán", "HĐKT": "hợp đồng kinh tế", BBNT: "biên bản nghiệm thu", BBBG: "biên bản bàn giao", NCC: "nhà cung cấp", NPP: "nhà phân phối", KHDN: "khách hàng doanh nghiệp", CSKH: "chăm sóc khách hàng", NTD: "người tiêu dùng", "ĐVVC": "đơn vị vận chuyển", CTV: "cộng tác viên", NV: "nhân viên", CNV: "công nhân viên", CBNV: "cán bộ nhân viên", CBCNV: "cán bộ công nhân viên", NVBH: "nhân viên bán hàng", NVKD: "nhân viên kinh doanh", NVVP: "nhân viên văn phòng", GDV: "giao dịch viên", HCNS: "hành chính nhân sự", KTT: "kế toán trưởng", SPDV: "sản phẩm dịch vụ", DV: "dịch vụ", SL: "số lượng", SLL: "số lượng lớn", "ĐG": "đơn giá", "ĐVT": "đơn vị tính", STT: "số thứ tự", CTKM: "chương trình khuyến mãi", NVL: "nguyên vật liệu", CCDC: "công cụ dụng cụ", VP: "văn phòng", PGD: "phòng giao dịch", NH: "ngân hàng", NHNN: "ngân hàng nhà nước", NHTM: "ngân hàng thương mại", NHTW: "ngân hàng trung ương", NHCSXH: "ngân hàng chính sách xã hội", TCTD: "tổ chức tín dụng", "TMĐT": "thương mại điện tử", TMDV: "thương mại dịch vụ", TTTM: "trung tâm thương mại", QLTT: "quản lý thị trường", QLDA: "quản lý dự án", "CĐT": "chủ đầu tư", "NĐT": "nhà đầu tư", TTCK: "thị trường chứng khoán", CTCK: "công ty chứng khoán", TPDN: "trái phiếu doanh nghiệp", UBCKNN: "uỷ ban chứng khoán nhà nước", CCQ: "chứng chỉ quỹ", CPH: "cổ phần hoá", SHTT: "sở hữu trí tuệ", "BĐS": "bất động sản", XD: "xây dựng", VLXD: "vật liệu xây dựng", MBKD: "mặt bằng kinh doanh", VNXK: "việt nam xuất khẩu", "LĐPT": "lao động phổ thông", LCB: "lương cơ bản", NNT: "người nộp thuế", CSVC: "cơ sở vật chất", "HĐTD": "hợp đồng tín dụng", MSDN: "mã số doanh nghiệp", "NSLĐ": "năng suất lao động", "KPCĐ": "kinh phí công đoàn", HHDV: "hàng hoá dịch vụ", NLMT: "năng lượng mặt trời", "TSLĐ": "tài sản lưu động", CPSX: "chi phí sản xuất", CPBH: "chi phí bán hàng", CPQLDN: "chi phí quản lý doanh nghiệp", GVHB: "giá vốn hàng bán", TTS: "thực tập sinh", KCN: "khu công nghiệp", KCX: "khu chế xuất", KCNC: "khu công nghệ cao", KKT: "khu kinh tế", CCN: "cụm công nghiệp", "KĐT": "khu đô thị", "KĐTM": "khu đô thị mới", KDC: "khu dân cư", CHCC: "căn hộ chung cư", CHDV: "căn hộ dịch vụ", NOXH: "nhà ở xã hội", "NƠXH": "nhà ở xã hội", SHR: "sổ hồng riêng", SHCC: "sổ hồng chính chủ", "SĐCC": "sổ đỏ chính chủ", DTSD: "diện tích sử dụng", HXH: "hẻm xe hơi", STK: "số tài khoản", TK: "tài khoản", MK: "mật khẩu", "SĐT": "số điện thoại", "ĐTDĐ": "điện thoại di động", BKS: "biển kiểm soát", HSD: "hạn sử dụng", NSX: "ngày sản xuất", HDSD: "hướng dẫn sử dụng", NDT: "nhân dân tệ", TCVN: "tiêu chuẩn việt nam", QCVN: "quy chuẩn việt nam", THPT: "trung học phổ thông", THCS: "trung học cơ sở", TNTHPT: "tốt nghiệp trung học phổ thông", THPTQG: "trung học phổ thông quốc gia", PTTH: "phổ thông trung học", PTCS: "phổ thông cơ sở", PTDT: "phổ thông dân tộc", PTDTNT: "phổ thông dân tộc nội trú", GDTX: "giáo dục thường xuyên", GDNN: "giáo dục nghề nghiệp", GDPT: "giáo dục phổ thông", GDCD: "giáo dục công dân", GDTC: "giáo dục thể chất", GDQP: "giáo dục quốc phòng", "ĐH": "đại học", "CĐ": "cao đẳng", "ĐHQG": "đại học quốc gia", "ĐHQGHN": "đại học quốc gia hà nội", "ĐHBK": "đại học bách khoa", "ĐHSP": "đại học sư phạm", "ĐHKHTN": "đại học khoa học tự nhiên", "ĐHKTQD": "đại học kinh tế quốc dân", KHTN: "khoa học tự nhiên", KHXH: "khoa học xã hội", KHXHNV: "khoa học xã hội và nhân văn", HS: "học sinh", SV: "sinh viên", HSSV: "học sinh sinh viên", HSG: "học sinh giỏi", HV: "học viên", NCS: "nghiên cứu sinh", GV: "giáo viên", GVCN: "giáo viên chủ nhiệm", GVBM: "giáo viên bộ môn", CBGV: "cán bộ giáo viên", BGH: "ban giám hiệu", PHT: "phó hiệu trưởng", PHHS: "phụ huynh học sinh", CMHS: "cha mẹ học sinh", BTVN: "bài tập về nhà", SGK: "sách giáo khoa", SGV: "sách giáo viên", SBT: "sách bài tập", "ĐTB": "điểm trung bình", "ĐTBC": "điểm trung bình chung", "ĐGNL": "đánh giá năng lực", "ĐGTD": "đánh giá tư duy", KTX: "ký túc xá", NCKH: "nghiên cứu khoa học", KHKT: "khoa học kỹ thuật", CNTT: "công nghệ thông tin", TTNT: "trí tuệ nhân tạo", QTKD: "quản trị kinh doanh", TCNH: "tài chính ngân hàng", SBD: "số báo danh", CSDL: "cơ sở dữ liệu", "HĐH": "hệ điều hành", MSSV: "mã số sinh viên", GVHD: "giảng viên hướng dẫn", "ĐATN": "đồ án tốt nghiệp", KLTN: "khoá luận tốt nghiệp", "CTĐT": "chương trình đào tạo", GDMN: "giáo dục mầm non", "ĐHSPHN": "đại học sư phạm hà nội", "ĐHBKHN": "đại học bách khoa hà nội", "ĐHKHXHNV": "đại học khoa học xã hội và nhân văn", "ĐHNT": "đại học ngoại thương", "ĐHYD": "đại học y dược", "ĐHSPKT": "đại học sư phạm kỹ thuật", PTHH: "phương trình hoá học", "ĐKTC": "điều kiện tiêu chuẩn", "ĐPCM": "điều phải chứng minh", "ĐKXĐ": "điều kiện xác định", "ƯCLN": "ước chung lớn nhất", BCNN: "bội chung nhỏ nhất", BV: "bệnh viện", "BVĐK": "bệnh viện đa khoa", TTYT: "trung tâm y tế", TYT: "trạm y tế", PK: "phòng khám", "PKĐK": "phòng khám đa khoa", XN: "xét nghiệm", KCB: "khám chữa bệnh", ATTP: "an toàn thực phẩm", VSATTP: "vệ sinh an toàn thực phẩm", ATVSTP: "an toàn vệ sinh thực phẩm", TPCN: "thực phẩm chức năng", SXH: "sốt xuất huyết", TMH: "tai mũi họng", RHM: "răng hàm mặt", HSCC: "hồi sức cấp cứu", HSTC: "hồi sức tích cực", PHCN: "phục hồi chức năng", YHCT: "y học cổ truyền", "ĐTĐ": "đái tháo đường", TBMMN: "tai biến mạch máu não", NMCT: "nhồi máu cơ tim", YTDP: "y tế dự phòng", CSSK: "chăm sóc sức khoẻ", KQXN: "kết quả xét nghiệm", "CĐHA": "chẩn đoán hình ảnh", CTCH: "chấn thương chỉnh hình", NVYT: "nhân viên y tế", "TVĐĐ": "thoát vị đĩa đệm", SKSS: "sức khoẻ sinh sản", "VĐV": "vận động viên", "CĐV": "cổ động viên", CLB: "câu lạc bộ", "ĐTQG": "đội tuyển quốc gia", VCK: "vòng chung kết", BK: "bán kết", HCV: "huy chương vàng", HCB: "huy chương bạc", "HCĐ": "huy chương đồng", "LĐBĐ": "liên đoàn bóng đá", BXH: "bảng xếp hạng", "SVĐ": "sân vận động", "ĐKVĐ": "đương kim vô địch", "VĐQG": "vô địch quốc gia", "VĐTG": "vô địch thế giới", TDTT: "thể dục thể thao", HAGL: "hoàng anh gia lai", SLNA: "sông lam nghệ an", NXB: "nhà xuất bản", PV: "phóng viên", BTV: "biên tập viên", KTV: "kỹ thuật viên", QC: "quảng cáo", MXH: "mạng xã hội", "CĐM": "cộng đồng mạng", CAHN: "công an hà nội", BLV: "bình luận viên", LMHT: "liên minh huyền thoại", VQG: "vườn quốc gia", VD: "ví dụ", OK: "ô kê", PIN: "pin", KTTT: "kinh tế thị trường", CK: "chuyển khoản", KH: "khách hàng", SP: "sản phẩm", "HĐ": "hợp đồng", GD: "giao dịch", "ĐK": "đăng ký", BN: "bệnh nhân", TT: "trung tâm", TH: "trường hợp", BH: "bảo hành", KS: "khách sạn", LH: "liên hệ", KQ: "kết quả", KN: "kinh nghiệm", PH: "phụ huynh" };
const _DOCUMENT_CODES = { "NĐ": "nghị định", "QĐ": "quyết định", NQ: "nghị quyết", TT: "thông tư", TTLT: "thông tư liên tịch", CV: "công văn", CT: "chỉ thị", TB: "thông báo", KH: "kế hoạch", BC: "báo cáo", HD: "hướng dẫn", TTr: "tờ trình", HS: "hồ sơ", "HĐ": "hợp đồng", GP: "giấy phép", CP: "chính phủ", "HĐTN": "hợp đồng thuê nhà", "HĐLĐ": "hợp đồng lao động", UBND: "uỷ ban nhân dân", "HĐND": "hội đồng nhân dân", "HĐBT": "hội đồng bộ trưởng", TW: "trung ương", TTg: "thủ tướng", BTC: "bộ tài chính", BCT: "bộ công thương", BXD: "bộ xây dựng", BNV: "bộ nội vụ", BTP: "bộ tư pháp", BQP: "bộ quốc phòng", BYT: "bộ y tế", BCA: "bộ công an", BVHTTDL: "bộ văn hoá thể thao và du lịch", SYT: "sở y tế", "SGDĐT": "sở giáo dục và đào tạo", SXD: "sở xây dựng", STC: "sở tài chính", NHNN: "ngân hàng nhà nước", TCT: "tổng cục thuế", TCHQ: "tổng cục hải quan", BHXH: "bảo hiểm xã hội", VPCP: "văn phòng chính phủ" };
const _CHAT = { mn: "mọi người", mng: "mọi người", ng: "người", ngta: "người ta", nta: "người ta", ae: "anh em", ac: "anh chị", ace: "anh chị em", cj: "chị", cta: "chúng ta", ngiu: "người yêu", "gđ": "gia đình", mk: "mình", mik: "mình", mjk: "mình", vk: "vợ", ck: "chồng", vck: "vợ chồng", ny: "người yêu", nyc: "người yêu cũ", bme: "bố mẹ", hs: "học sinh", sv: "sinh viên", gv: "giáo viên", nv: "nhân viên", hk: "không", khg: "không", kbt: "không biết", kbh: "không bao giờ", ksao: "không sao", kp: "không phải", vc: "vợ chồng", onl: "online", kcj: "không có gì", kcgi: "không có gì", chs: "chẳng hiểu sao", klq: "không liên quan", "kđc": "không được", "đc": "được", dc: "được", "đr": "đúng rồi", ch: "chưa", cx: "cũng", cug: "cũng", nx: "nữa", trc: "trước", trg: "trong", vs: "với", ms: "mới", "đg": "đang", dg: "đang", "đag": "đang", xog: "xong", nhg: "nhưng", "nhưg": "nhưng", nhma: "nhưng mà", nma: "nhưng mà", "nmà": "nhưng mà", ntn: "như thế nào", nhtn: "như thế nào", ntnay: "như thế này", ntnao: "như thế nào", tnao: "thế nào", tnay: "thế này", nvay: "như vậy", trog: "trong", "jì": "gì", nka: "nha", bnhiu: "bao nhiêu", "bnhiêu": "bao nhiêu", hnay: "hôm nay", hnai: "hôm nay", hqua: "hôm qua", hnao: "hôm nào", bjo: "bây giờ", bgio: "bây giờ", bh: "bây giờ", "zậy": "vậy", "dzậy": "vậy", vz: "vậy", ak: "à", "wá": "quá", lm: "làm", hc: "học", nch: "nói chuyện", ns: "nói", bik: "biết", thik: "thích", thix: "thích", zui: "vui", ktra: "kiểm tra", cbi: "chuẩn bị", "đki": "đăng ký", "đky": "đăng ký", "đkí": "đăng ký", "đký": "đăng ký", ttoan: "thanh toán", "ttoán": "thanh toán", trl: "trả lời", tl: "trả lời", tloi: "trả lời", "tlời": "trả lời", gthich: "giải thích", "gthích": "giải thích", "gthiệu": "giới thiệu", hdan: "hướng dẫn", "hdẫn": "hướng dẫn", qa: "qua", qtam: "quan tâm", "qtâm": "quan tâm", qtrong: "quan trọng", "qtrọng": "quan trọng", "qđịnh": "quyết định", sdung: "sử dụng", "sdụng": "sử dụng", tgia: "tham gia", xly: "xử lý", "xlý": "xử lý", cmon: "cảm ơn", "cmơn": "cảm ơn", tks: "cảm ơn", thks: "cảm ơn", tnx: "cảm ơn", sr: "xin lỗi", xl: "xin lỗi", pls: "làm ơn", plz: "làm ơn", dth: "dễ thương", dthw: "dễ thương", "dthương": "dễ thương", bth: "bình thường", bthg: "bình thường", "bthường": "bình thường", nn: "ngủ ngon", hh: "hi hi", sdt: "số điện thoại", "sđt": "số điện thoại", "đt": "điện thoại", sp: "sản phẩm", sz: "size", cmt: "bình luận", kb: "kết bạn", nt: "nhắn tin", tn: "tin nhắn", ib: "inbox", cf: "cà phê", ts: "trà sữa", "đthoai": "điện thoại", "đthoại": "điện thoại", vde: "vấn đề", "vđ": "vấn đề", "vđề": "vấn đề", tgian: "thời gian", tg: "thời gian", kq: "kết quả", "kquả": "kết quả", sn: "sinh nhật", snvv: "sinh nhật vui vẻ", ttin: "thông tin", "cviệc": "công việc", "ctrình": "chương trình", lquan: "liên quan", bv: "bệnh viện", "đh": "đại học", hn: "hà nội", sg: "sài gòn", hcm: "hồ chí minh", tk: "tài khoản", fb: "facebook", zl: "zalo", gg: "google" };
const _SPOKEN = { alo: "a lô", "alô": "a lô", ok: "ô kê", oke: "ô kê", oki: "ô kê", "okê": "ô kê", "ôkê": "ô kê", okie: "ô kê", okay: "ô kê", okela: "ô kê la", hjhj: "hi hi", hic: "hích", hix: "hích", uk: "ừ", uh: "ừ", ukm: "ừm" };
const _PRONOUNS = { t: "tớ", m: "mày", b: "bạn", e: "em", a: "anh", c: "chị" };
const _CHAT_WORD = r("(?<![.,/\\-])(?:đc|dc|ko|k0|mn|mng|mk|ntn|cx|trc|nt|ib|cf|hnay|hnao|hqua|bjo|bgio|bh|bn|bt|lm|nhma|nch|vk|ck|ngta|rep|sdt|ac|ae|hc|nx|ny|ch|vs|stk|tks|hk|sr|klq|dth|ktra|sn|inbox|Đc|Dc|Ko|K0|Mn|Mng|Mk|Ntn|Cx|Trc|Nt|Ib|Cf|Hnay|Hnao|Hqua|Bjo|Bgio|Bh|Bn|Bt|Lm|Nhma|Nch|Vk|Ck|Ngta|Rep|Sdt|Ac|Ae|Hc|Nx|Ny|Ch|Vs|Stk|Tks|Hk|Sr|Klq|Dth|Ktra|Sn|Inbox)(?![/\\-])");
const _CHAT_LETTER = r("(?<![.,/\\-])(?:[kr](?=\\s+[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]{2,}|\\s*[?!.,]|$)|[jz](?=\\s*[?!.,]|\\s+[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]|$))(?![/\\-])");
const _CHAT_ME = r("(?<![.,/\\-])(?<!chỉ )(?<!Chỉ )(?<!lo )(?<!một )(?<!hai )(?<!bốn )(?<!sáu )(?<!bảy )(?<!tám )(?<!chín )(?<!mười )[Ee]\\s+(?:mới|nha|nhé|đang|sẽ|đã|có|không|ko|gửi|cũng|xin|chưa|muốn|cần|thích|biết|hỏi|lên|về|đi|ra|vào|ở|làm|thấy|nghĩ|qua|cảm ơn|ơi|ạ|vừa|còn|với|yêu|nhớ|thương|hứa|bị|được|tính|định|phải|chào|ngủ|ăn|học|mua|đặt|lấy|nhận|chuyển|đợi|chờ|gọi|nhắn|báo|check|ship|giao|bán|để|hiểu|nói|kêu|bảo|tới|đón|đưa|cho|rảnh|bận|mệt|đau|giận|buồn|vui|tư vấn|tên|tưởng|quên|xem|nghe|dùng|thử|trả|cọc|chốt|fix|up|hết|lỡ|kiểm tra|giữ|giảm)(?![])|(?<![])(?:cho|đón|với|nhớ|bên|giúp|gửi|nói|hỏi|gọi|nhắn|yêu|để|chờ|đợi|thương|tặng|chở|nhờ|tụi|bọn|của)\\s+e(?![/\\-])");
const _UNITS = { "km²": "ki lô mét vuông", km2: "ki lô mét vuông", "km³": "ki lô mét khối", km3: "ki lô mét khối", "dm²": "đề xi mét vuông", dm2: "đề xi mét vuông", "dm³": "đề xi mét khối", dm3: "đề xi mét khối", "cm²": "xen ti mét vuông", cm2: "xen ti mét vuông", "cm³": "xen ti mét khối", cm3: "xen ti mét khối", "mm²": "mi li mét vuông", mm2: "mi li mét vuông", "mm³": "mi li mét khối", mm3: "mi li mét khối", "m²": "mét vuông", m2: "mét vuông", "m³": "mét khối", m3: "mét khối", "Km²": "ki lô mét vuông", Km2: "ki lô mét vuông", "Km³": "ki lô mét khối", Km3: "ki lô mét khối", "KM²": "ki lô mét vuông", KM2: "ki lô mét vuông", "KM³": "ki lô mét khối", KM3: "ki lô mét khối", "ft²": "phít vuông", ft2: "phít vuông", "ft³": "phít khối", ft3: "phít khối", "mi²": "dặm vuông", mi2: "dặm vuông", "mi³": "dặm khối", mi3: "dặm khối", M2: "mét vuông", "M²": "mét vuông", km: "ki lô mét", Km: "ki lô mét", KM: "ki lô mét", dm: "đề xi mét", cm: "xen ti mét", mm: "mi li mét", nm: "na nô mét", "µm": "mic rô mét", "μm": "mic rô mét", m: "mét", kg: "ki lô gam", Kg: "ki lô gam", KG: "ki lô gam", g: "gam", gr: "gam", mg: "mi li gam", "µg": "mic rô gam", "μg": "mic rô gam", mcg: "mic rô gam", ha: "héc ta", l: "lít", L: "lít", ml: "mi li lít", mL: "mi li lít", ML: "mi li lít", Ml: "mi li lít", dl: "đề xi lít", dL: "đề xi lít", cc: "xê xê", W: "oát", w: "oát", kW: "ki lô oát", KW: "ki lô oát", kw: "ki lô oát", MW: "mê ga oát", mW: "mi li oát", GW: "ghi ga oát", Wh: "oát giờ", kWh: "ki lô oát giờ", KWh: "ki lô oát giờ", kwh: "ki lô oát giờ", MWh: "mê ga oát giờ", V: "vôn", v: "vôn", kV: "ki lô vôn", KV: "ki lô vôn", mV: "mi li vôn", kVA: "ki lô vôn am pe", KVA: "ki lô vôn am pe", mA: "mi li am pe", mAh: "mi li am pe giờ", mah: "mi li am pe giờ", Ah: "am pe giờ", "Ω": "ôm", "kΩ": "ki lô ôm", Hz: "héc", hz: "héc", HZ: "héc", kHz: "ki lô héc", KHz: "ki lô héc", MHz: "mê ga héc", Mhz: "mê ga héc", GHz: "ghi ga héc", Ghz: "ghi ga héc", Pa: "pát can", kPa: "ki lô pát can", MPa: "mê ga pát can", atm: "át mốt phe", mmHg: "mi li mét thuỷ ngân", mmhg: "mi li mét thuỷ ngân", J: "jun", kJ: "ki lô jun", cal: "ca lo", Cal: "ca lo", kcal: "ki lô ca lo", Kcal: "ki lô ca lo", KB: "ki lô bai", kB: "ki lô bai", MB: "mê ga bai", Mb: "mê ga bai", mb: "mê ga bai", GB: "ghi ga bai", Gb: "ghi ga bai", gb: "ghi ga bai", TB: "tê ra bai", Tb: "tê ra bai", tb: "tê ra bai", Mbps: "mê ga bít trên giây", mbps: "mê ga bít trên giây", Gbps: "ghi ga bít trên giây", Kbps: "ki lô bít trên giây", kbps: "ki lô bít trên giây", MP: "mê ga pích xeo", px: "pích xeo", fps: "khung hình trên giây", rpm: "vòng trên phút", dB: "đề xi ben", HP: "mã lực", hp: "mã lực", Nm: "niu tơn mét", kN: "ki lô niu tơn", lm: "lu men", bpm: "nhịp trên phút", ppm: "phần triệu", BTU: "bê tê u", GWh: "ghi ga oát giờ", TWh: "tê ra oát giờ", Wp: "oát pích", kWp: "ki lô oát pích", UI: "u i", s: "giây", ms: "mi li giây", h: "giờ", ph: "phút", p: "phút", mol: "mol", mmol: "mi li mol", "μmol": "mic rô mol", "µmol": "mic rô mol", IU: "i u", oz: "ao xơ", lbs: "pao", lb: "pao", ft: "phít", mi: "dặm", mph: "dặm trên giờ", "°C": "độ xê", "°c": "độ xê", "ºC": "độ xê", "℃": "độ xê", "°F": "độ ép", "°K": "độ ca", "°": "độ", "%": "phần trăm", "‰": "phần nghìn" };
const _PER = { "km²": "ki lô mét vuông", km2: "ki lô mét vuông", "km³": "ki lô mét khối", km3: "ki lô mét khối", "dm²": "đề xi mét vuông", dm2: "đề xi mét vuông", "dm³": "đề xi mét khối", dm3: "đề xi mét khối", "cm²": "xen ti mét vuông", cm2: "xen ti mét vuông", "cm³": "xen ti mét khối", cm3: "xen ti mét khối", "mm²": "mi li mét vuông", mm2: "mi li mét vuông", "mm³": "mi li mét khối", mm3: "mi li mét khối", "m²": "mét vuông", m2: "mét vuông", "m³": "mét khối", m3: "mét khối", "Km²": "ki lô mét vuông", Km2: "ki lô mét vuông", "Km³": "ki lô mét khối", Km3: "ki lô mét khối", "KM²": "ki lô mét vuông", KM2: "ki lô mét vuông", "KM³": "ki lô mét khối", KM3: "ki lô mét khối", "ft²": "phít vuông", ft2: "phít vuông", "ft³": "phít khối", ft3: "phít khối", "mi²": "dặm vuông", mi2: "dặm vuông", "mi³": "dặm khối", mi3: "dặm khối", M2: "mét vuông", "M²": "mét vuông", km: "ki lô mét", Km: "ki lô mét", KM: "ki lô mét", dm: "đề xi mét", cm: "xen ti mét", mm: "mi li mét", nm: "na nô mét", "µm": "mic rô mét", "μm": "mic rô mét", m: "mét", kg: "ki lô gam", Kg: "ki lô gam", KG: "ki lô gam", g: "gam", gr: "gam", mg: "mi li gam", "µg": "mic rô gam", "μg": "mic rô gam", mcg: "mic rô gam", ha: "héc ta", l: "lít", L: "lít", ml: "mi li lít", mL: "mi li lít", ML: "mi li lít", Ml: "mi li lít", dl: "đề xi lít", dL: "đề xi lít", cc: "xê xê", kW: "ki lô oát", KW: "ki lô oát", kw: "ki lô oát", MW: "mê ga oát", mW: "mi li oát", GW: "ghi ga oát", Wh: "oát giờ", kWh: "ki lô oát giờ", KWh: "ki lô oát giờ", kwh: "ki lô oát giờ", MWh: "mê ga oát giờ", kV: "ki lô vôn", KV: "ki lô vôn", mV: "mi li vôn", kVA: "ki lô vôn am pe", KVA: "ki lô vôn am pe", mA: "mi li am pe", mAh: "mi li am pe giờ", mah: "mi li am pe giờ", Ah: "am pe giờ", "Ω": "ôm", "kΩ": "ki lô ôm", Hz: "héc", hz: "héc", HZ: "héc", kHz: "ki lô héc", KHz: "ki lô héc", MHz: "mê ga héc", Mhz: "mê ga héc", GHz: "ghi ga héc", Ghz: "ghi ga héc", Pa: "pát can", kPa: "ki lô pát can", MPa: "mê ga pát can", atm: "át mốt phe", mmHg: "mi li mét thuỷ ngân", mmhg: "mi li mét thuỷ ngân", kJ: "ki lô jun", cal: "ca lo", Cal: "ca lo", kcal: "ki lô ca lo", Kcal: "ki lô ca lo", KB: "ki lô bai", kB: "ki lô bai", MB: "mê ga bai", Mb: "mê ga bai", mb: "mê ga bai", GB: "ghi ga bai", Gb: "ghi ga bai", gb: "ghi ga bai", TB: "tê ra bai", Tb: "tê ra bai", tb: "tê ra bai", Mbps: "mê ga bít trên giây", mbps: "mê ga bít trên giây", Gbps: "ghi ga bít trên giây", Kbps: "ki lô bít trên giây", kbps: "ki lô bít trên giây", MP: "mê ga pích xeo", px: "pích xeo", fps: "khung hình trên giây", rpm: "vòng trên phút", dB: "đề xi ben", HP: "mã lực", hp: "mã lực", Nm: "niu tơn mét", kN: "ki lô niu tơn", lm: "lu men", bpm: "nhịp trên phút", ppm: "phần triệu", BTU: "bê tê u", GWh: "ghi ga oát giờ", TWh: "tê ra oát giờ", Wp: "oát pích", kWp: "ki lô oát pích", UI: "u i", s: "giây", ms: "mi li giây", h: "giờ", ph: "phút", p: "phút", mol: "mol", mmol: "mi li mol", "μmol": "mic rô mol", "µmol": "mic rô mol", IU: "i u", oz: "ao xơ", lbs: "pao", lb: "pao", ft: "phít", mi: "dặm", mph: "dặm trên giờ", "°C": "độ xê", "°c": "độ xê", "ºC": "độ xê", "℃": "độ xê", "°F": "độ ép", "°K": "độ ca", s2: "giây bình phương", "s²": "giây bình phương", "giây": "giây", "phút": "phút", "giờ": "giờ", "ngày": "ngày", "đêm": "đêm", "tuần": "tuần", "tháng": "tháng", "năm": "năm", "người": "người", "lần": "lần", "liều": "liều", "lít": "lít", "mét": "mét", "mét vuông": "mét vuông" };
const _DIGITS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
const _DAY_BEFORE = r("(?:^|[\\s(,;:])(?:ngày|hôm|sáng|trưa|chiều|tối|đêm|khuya|mùng|mồng|rằm|lễ|dịp|nghỉ lễ|sinh nhật|quốc khánh|giải phóng|cách mạng|kỷ niệm|kỉ niệm|giỗ|khai giảng|công viên|bệnh viện|quảng trường|đường|phố|phường|chợ|cầu|thứ [2-7]|thứ (?:hai|ba|tư|năm|sáu|bảy)|chủ nhật)(?: (?:nay|qua|mai|này|kia|tới|tuần này|tuần sau))?[\\s,:(]*$", "gi");
const _DAY_NAMED = r("(?:^|[\\s(,;:])(?:ngày|hôm|mùng|mồng|rằm|sáng|trưa|chiều|tối|đêm|khuya|lễ|dịp|nghỉ|kỷ niệm|kỉ niệm|quốc khánh|giải phóng|cách mạng|giỗ|tết|đường|phố|phường|chợ|cầu|công viên|bệnh viện|quảng trường|trước|sau|từ|đến|tới)\\s+$", "gi");
const _DAY_MAYBE = r("(?:^|[\\s(])(?:từ|đến|tới|trước|sau|qua|hết|vào|nghỉ|đợt|hạn|hẹn|bắt đầu|kết thúc|khai trương|diễn ra|tổ chức|nay|mai|kia|này|họp|cưới|thi|gặp)[\\s,:(]*$", "gi");
const _DAY_AFTER = r("^\\)?\\s*(?:này|tới|vừa rồi|vừa qua|năm nay|năm ngoái|năm sau|hằng năm|hàng năm|âm lịch|dương lịch|âm|AL|DL|tại|lúc)(?![])", "gi");
const _HOUSE_BEFORE = r("(?:^|[\\s(,:])(?:số nhà|nhà số|nhà|ngõ|ngách|hẻm|kiệt|lô|căn|căn hộ|địa chỉ|số|(?<!giỗ )tổ|lớp|biển số|quyết định|công văn)[\\s:]+$", "gi");
const _STREET_AFTER = r("^[A-Z]?,?\\s+(?:đường|phố|Đường|Phố|hẻm|ngõ|khu phố|ấp|[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]+\\s[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]+)");
const _SHARE_BEFORE = r("(?:^|\\s)(?:khoảng|gần|hơn|chiếm|còn|bằng|quá|mất|giảm|tăng|mới|đạt|chỉ|được|uống|thêm|lấy|dùng|cần|ăn|mua)\\s+$", "gi");
const _SHARE_AFTER = r("^\\s+(?:số|dân|diện tích|tổng|cốc|chén|bát|muỗng|thìa|lít|quả|trái|cái|chiếc|giá|thời gian|quãng|thế giới|trong|của|lượng|học sinh|phần|khối|chặng|thu nhập|lương|ngân sách|doanh thu|người|nước|bề mặt|cơ thể|hành trình|phiếu|đại biểu|tài sản|thế kỷ|ly|chai|gói|ổ|củ|viên|miếng|đĩa|hộp|lon|giờ|tiếng|kg|ký|cân|lớp|đường|công việc|sản lượng|nhân viên|gia đình|khách)(?![])", "gi");
const _MARK_BEFORE = r("(?:điểm|được|đạt|chấm|đúng|trả lời|xếp|hạng|thứ|top|trúng|bắn|câu)\\s+(?:thứ\\s+)?$", "gi");
const _SPORT_BEFORE = r("(?<![])(?:tỉ số|tỷ số|thắng|thua|hoà|hòa|dẫn|gỡ|hạ|đè bẹp|đánh bại|vượt qua|kết quả|chung cuộc|hiệp|séc|sét|set|ván|game|tie-?break|loạt|luân lưu|bóng đá|sân nhà|sân khách|lượt đi|lượt về|bán kết|chung kết|tứ kết|vòng bảng|cầm chân|chia điểm|đoán|kết thúc|phút \\d+|ghi bàn|trận)(?![])[^.!?;\\n]*$", "gi");
const _SUM_BEFORE = r("(?:[=+×*÷]\\s*|(?<![])(?:tính|phép tính|phép trừ|bằng)\\s+|[\\d)]\\s+(?:nhân|chia|cộng|trừ)\\s+)\\(?$", "gi");
const _SUM_AFTER = r("^\\s*\\)?\\s*(?:[=×÷*]|\\+\\s*\\d|(?:nhân|chia|cộng|trừ)\\s+[\\d(])");
const _SUM = r("[=²³√\\^≥≤<>|]");
const _COUNT_AFTER = r("^\\s?(?:(?:ngày|tuần|tháng|năm|lần|giờ|tiếng|phút|giây|người|tuổi|cái|chiếc|con|quả|bữa|viên|trang|câu|bài|điểm|phòng|tầng|cuốn|quyển|chai|ly|cốc|thìa|muỗng|độ|nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng|học sinh|đêm|buổi|bước|khách|chỗ|ghế|màu|loại|kiểu|size|món|suất|phần|hộp|gói|thùng|bao|túi|cây|bông|trái|củ|miếng|lát|nhánh|tép|bó|giọt|ca|vụ|đợt|chuyến|xe|căn|nhà|hộ|gia đình|em|bé|bạn|anh|chị|nhân viên|công nhân|sinh viên|thành viên|đại biểu|đội|nhóm|lớp|tổ|bàn|dòng|từ(?! (?:phút|đầu|khi|lúc|tay|chấm|hiệp))|chữ|ký tự|số|km|cây số|mét|cân|ký|kí|lạng|gam|lít|tấn|tạ|yến|sào|mẫu|công|héc ta|phần trăm|inch|bậc|cấp|giai đoạn|vòng|hiệp|trận|bàn thắng|đô|chục|tá|đôi|cặp|bộ|tín chỉ|môn|tiết|cổ phiếu|sản phẩm|đơn|kiện|bình|ống|vỉ|liều|mũi|nhịp|nơi|vị trí|dặm|hải lý|vạn|k|tr)(?![])|(?:mmHg|mmhg|kcal|Kcal|Mbps|mbps|Gbps|Kbps|kbps|mmol|μmol|µmol|km²|km2|km³|km3|dm²|dm2|dm³|dm3|cm²|cm2|cm³|cm3|mm²|mm2|mm³|mm3|Km²|Km2|Km³|Km3|KM²|KM2|KM³|KM3|ft²|ft2|ft³|ft3|mi²|mi2|mi³|mi3|mcg|kWh|KWh|kwh|MWh|kVA|KVA|mAh|mah|kHz|KHz|MHz|Mhz|GHz|Ghz|kPa|MPa|atm|cal|Cal|fps|rpm|bpm|ppm|BTU|GWh|TWh|kWp|mol|lbs|mph|m²|m2|m³|m3|M2|M²|km|Km|KM|dm|cm|mm|nm|µm|μm|kg|Kg|KG|gr|mg|µg|μg|ha|ml|mL|ML|Ml|dl|dL|cc|kW|KW|kw|MW|mW|GW|Wh|kV|KV|mV|mA|Ah|kΩ|Hz|hz|HZ|Pa|kJ|KB|kB|MB|Mb|mb|GB|Gb|gb|TB|Tb|tb|MP|px|dB|HP|hp|Nm|kN|lm|Wp|UI|ms|ph|IU|oz|lb|ft|mi|°C|°c|ºC|°F|°K|m|g|l|L|W|w|V|v|Ω|J|s|h|p|℃|°|%|‰)(?![²³]))", "gi");
const _HOLIDAYS = ["14/2", "3/2", "8/3", "26/3", "10/3", "30/4", "1/5", "19/5", "1/6", "27/7", "19/8", "2/9", "5/9", "20/10", "20/11", "22/12", "24/12", "25/12", "31/12"];
const _VARIABLE = r("(?<![])(?:(?:số|trị|biến|trục|độ|phức|suất|hàm|thực|nguyên|bậc|cạnh|góc|kính|tập|tham số|hệ số|chỉ số) [a-z](?![])|(?:trị|số|nghiệm|hàm|tích|tổng|hiệu|dài|phương|bội|ước|căn) của [a-z](?![])|[a-z]\\s*[=<>≥≤]|của (?:[a-z] (?:là|bằng|và [a-z])|[fghiklnpqrsuvwxyz])(?![])|khi [fghiklnpqrsuvwxyz](?![]))");
const _LETTERS = { A: "a", B: "bê", C: "xê", D: "đê", "Đ": "đê", E: "e", F: "ép", G: "gờ", H: "hát", I: "i", J: "giây", K: "ca", L: "lờ", M: "mờ", N: "nờ", O: "ô", P: "pê", Q: "qui", R: "rờ", S: "ét", T: "tê", U: "u", V: "vê", W: "vê kép", X: "ích", Y: "y", Z: "dét", "Ă": "á", "Â": "ớ", "Ê": "ê", "Ô": "ô", "Ơ": "ơ", "Ư": "ư" };
const _ALONE = { "đ": "đê", "ă": "á", "â": "ớ", "ắ": "á", "ằ": "à", "ẳ": "ả", "ẵ": "ã", "ặ": "ạ", "ấ": "ớ", "ầ": "ờ", "ẩ": "ở", "ẫ": "ỡ", "ậ": "ợ" };
const _SIDES = { D: "dài", R: "rộng", C: "cao", S: "sâu", N: "ngang" };
const _WINDS = { "ĐN": "đông nam", TN: "tây nam", "ĐB": "đông bắc", TB: "tây bắc", "Đ": "đông", T: "tây", N: "nam", B: "bắc" };
const _AIRPORTS = { SGN: "sài gòn", HAN: "hà nội", DAD: "đà nẵng", PQC: "phú quốc", CXR: "nha trang", HPH: "hải phòng", HUI: "huế", VII: "vinh", VCA: "cần thơ", DLI: "đà lạt", UIH: "quy nhơn", BMV: "buôn ma thuột", THD: "thanh hoá", VCS: "côn đảo", VDO: "vân đồn", VDH: "đồng hới", PXU: "pleiku" };
const _TITLE = r("(?<![])(?:GS|PGS|TSKH|TS|ThS|Ths|NCS|BSCKII|BSCKI|BSCK2|BSCK1|CKII|CKI|CK2|CK1|BSNT|BS|Bs|DS|ĐD|LS|KTS|KS|HLV|NSND|NSƯT|NGND|NGƯT|NS|CN|TTND|TTƯT)(?![])");
const _PRONOUN = r("(?<![.,/\\-])(?<!\\d )(?<!một )(?<!hai )(?<!bốn )(?<!sáu )(?<!bảy )(?<!tám )(?<!chín )(?<!mười )(?<!chỉ )(?<!Chỉ )(?<!tôi )(?<!Tôi )(?<!cũng )(?!e (?:rằng|ngại|dè|sợ|lệ|thẹn|ấp)(?![]))([tmbeac])(?![/\\-]|\\.\\s?[A-Z]|\\s?[=+])(?<!vitamin .)(?<!hepatitis .)(?<!gan .)(?<!độ .)(?<!lớp .)(?<!loại .)(?<!hạng .)(?<!nhóm .)(?<!câu .)(?<!khối .)(?<!size .)(?<!sz .)(?<!toà .)(?<!tòa .)(?<!phòng .)(?<!điểm .)(?<!máu .)(?<!chữ .)(?<!của .)(?<!số .)(?<!trị .)(?<!biến .)(?<!trục .)(?<!cạnh .)(?<!góc .)(?<!đỉnh .)(?<!hàng .)(?<!cột .)(?<!bảng .)(?<!phần .)(?<!ý .)(?<!đáp án .)(?<!tập .)(?<!block .)(?<!khu .)(?<!lô .)(?<!dãy .)(?<!cổng .)(?<!nhà .)(?<!tầng .)(?<!đường .)(?<!bước .)(?<!mục .)(?<!chỉ số .)(?<!kính .)(?<!bằng .)(?<!là .)(?<!âm .)(?<!giọng .)(?<!và .)(?<!theo .)(?<!x, .)(?<!a, .)", "gi");
const _CHAT_EACH = { h: "giờ", th: "tháng", ng: "người" };
const _SPEEDS = { "km/h": "ki lô mét trên giờ", "m/s": "mét trên giây" };
const _ENGLISH_PAIRS = ["up to", "how to", "check in", "check out", "log in", "log out", "sign up", "made in"];
const _D = "0";
const _C = "";
const _T = "";
const _P = "";
const _R = "";
const _CAPITALS = r("[A-ZĐƯƠ][a-zđ]?[A-ZĐƯƠ]");
const _POINT = r("(?![_])[]\\.(?![_])[]|:\\/\\/|www");
const _ROMANS = new Set(["I", "II", "III", "IV", "IX", "V", "VI", "VII", "VIII", "X", "XI", "XII", "XIII", "XIV", "XIX", "XV", "XVI", "XVII", "XVIII", "XX", "XXI", "XXII", "XXIII", "XXIV", "XXIX", "XXV", "XXVI", "XXVII", "XXVIII", "XXX", "XXXI", "XXXII", "XXXIII", "XXXIV", "XXXIX", "XXXV", "XXXVI", "XXXVII", "XXXVIII"]);
const _SHORT_FORMS = new Set(["ac", "ace", "ae", "ah", "ak", "alo", "alô", "anct", "anqp", "antq", "antt", "asxh", "atgt", "atlđ", "attp", "attt", "atvslđ", "atvstp", "bbbg", "bbnt", "bbt", "bca", "bch", "bchqs", "bcnn", "bct", "bctc", "bcđ", "bgdđt", "bgh", "bgio", "bgk", "bgtvt", "bgđ", "bh", "bhlđ", "bhtn", "bhxh", "bhyt", "bik", "bit", "bjo", "bk", "bkhcn", "bkhđt", "bks", "blds", "blhs", "bllđ", "blttds", "bltths", "blv", "blđ", "blđtbxh", "bme", "bn", "bng", "bnhiu", "bnhiêu", "bnnmt", "bnnptnt", "bql", "bqlda", "bqp", "brvt", "bs", "bsck1", "bsck2", "bscki", "bsckii", "bsnt", "bt", "btc", "bth", "bthg", "bthường", "btl", "btnmt", "btttt", "btv", "btvn", "btxh", "bv", "bvtv", "bvđk", "bxh", "byt", "bđbp", "bđh", "bđkh", "bđs", "cahn", "cand", "catp", "cbcc", "cbccvc", "cbcnv", "cbcs", "cbgv", "cbi", "cbnv", "ccb", "cccd", "ccdc", "cchc", "ccn", "ccq", "ccvc", "cf", "ch", "chcc", "chdcnd", "chdv", "check", "chlb", "chnd", "chs", "chxhcn", "chxhcnvn", "cj", "ck", "ck1", "ck2", "cki", "ckii", "clb", "cm", "cm2", "cm3", "cmhs", "cmnd", "cmon", "cmt", "cmtnd", "cm²", "cm³", "cmơn", "cn", "cnch", "cntb", "cntt", "cnv", "cnvc", "cnvclđ", "cnxh", "cp", "cpbh", "cph", "cpqldn", "cpsx", "cqđt", "cscđ", "csdl", "csgt", "cshs", "cskh", "cskv", "csnd", "csqlhc", "cssk", "csvc", "csđt", "cta", "ctch", "ctck", "ctcp", "ctkm", "ctrình", "ctv", "cty", "ctđt", "cug", "cviệc", "cx", "cđ", "cđcs", "cđha", "cđm", "cđs", "cđt", "cđv", "cỡ", "dc", "dg", "dn", "dnnn", "dnnvv", "dntn", "dnvvn", "dqtv", "dr", "ds", "dth", "dthw", "dthương", "dtsd", "dtt", "dv", "dvc", "dzậy", "eur", "fb", "gbp", "gcn", "gcnqsdđ", "gd", "gdcd", "gdmn", "gdnn", "gdpt", "gdqp", "gdtc", "gdtx", "gdv", "gdđt", "gg", "ghpgvn", "gks", "gpkd", "gplx", "gpmb", "gpxd", "gs", "gtcc", "gtgc", "gtgt", "gthich", "gthiệu", "gthích", "gtvt", "gv", "gvbm", "gvcn", "gvhb", "gvhd", "gđ", "h", "ha", "hagl", "hc", "hcb", "hcc", "hcm", "hcmc", "hcns", "hcv", "hcđ", "hdan", "hdsd", "hdẫn", "hh", "hhdv", "hic", "hix", "hjhj", "hk", "hktt", "hlhpn", "hlv", "hn", "hnai", "hnao", "hnay", "hok", "how", "hqua", "hs", "hscc", "hsd", "hsg", "hssv", "hstc", "htx", "hv", "hxh", "hđ", "hđba", "hđbt", "hđh", "hđkt", "hđlđ", "hđmb", "hđnd", "hđqt", "hđtd", "hđtv", "hđđt", "ib", "ip", "j", "jpy", "jr", "jì", "k", "k0", "kb", "kbh", "kbnn", "kbt", "kcb", "kcgi", "kcj", "kcn", "kcnc", "kcx", "kd", "kdc", "kdtm", "kg", "kh", "khcn", "khdn", "khg", "khhgđ", "khkt", "khtn", "khxh", "khxhnv", "khđt", "kkt", "klq", "kltn", "km", "km2", "km²", "kn", "kntc", "ko", "kp", "kpcđ", "kq", "kqkd", "kquả", "kqxn", "ks", "ksao", "ksv", "ktnn", "ktra", "kts", "ktt", "kttt", "kttv", "ktv", "ktx", "ktxh", "kv", "kwh", "kđc", "kđt", "kđtm", "lcb", "lg", "lh", "lhpn", "lhq", "llvt", "llvtnd", "lm", "lmht", "ln", "lnst", "lntt", "log", "lquan", "ls", "lsq", "lđbđ", "lđlđ", "lđpt", "lđtbxh", "m2", "m3", "made", "mbkd", "mg", "mik", "mjk", "mk", "ml", "mm", "mn", "mng", "mr", "mrs", "ms", "msdn", "mssv", "mst", "mtqg", "mttq", "mxh", "m²", "m³", "nc", "ncc", "nch", "nckh", "ncs", "nct", "ndt", "ng", "ngiu", "ngnd", "ngta", "ngưt", "nh", "nhcsxh", "nhg", "nhma", "nhnn", "nhtm", "nhtn", "nhtw", "nhưg", "nk", "nka", "nkt", "nlmt", "nlđ", "nma", "nmct", "nmà", "nn", "nnmt", "nnptnt", "nnt", "noxh", "npp", "nq", "ns", "nsdlđ", "nslđ", "nsnd", "nsnn", "nsx", "nsưt", "nt", "nta", "ntd", "ntm", "ntn", "ntnao", "ntnay", "nv", "nvay", "nvbh", "nvkd", "nvl", "nvqs", "nvvp", "nvyt", "nx", "nxb", "ny", "nyc", "nđ", "nđt", "nơxh", "ok", "okay", "oke", "okela", "oki", "okie", "okê", "onl", "p", "pccc", "pcie", "pclb", "pct", "pctn", "pctp", "pctt", "pgd", "pgs", "pgđ", "ph", "phcn", "phhs", "pht", "pin", "pk", "pkđk", "pls", "plz", "pn", "prm", "prof", "promax", "pt", "ptcs", "ptdt", "ptdtnt", "ptgđ", "pthh", "ptth", "pv", "pvhcc", "qa", "qc", "qcvn", "qh", "qlda", "qlhc", "qlnn", "qltt", "qlvnch", "qpan", "qsdđ", "qtam", "qtkd", "qtrong", "qtrọng", "qtâm", "qđ", "qđnd", "qđndvn", "qđịnh", "r", "rhm", "s", "sbd", "sbt", "scn", "sdt", "sdung", "sdụng", "sg", "sgk", "sgv", "shcc", "shr", "shtt", "sign", "size", "skss", "sl", "sll", "slna", "sn", "snnmt", "snvv", "sp", "spdv", "sr", "st", "stk", "stt", "sv", "svck", "svđ", "sx", "sxh", "sxkd", "sz", "sđcc", "sđt", "ta", "tand", "tandcc", "tandtc", "tbmmn", "tbt", "tbxh", "tcn", "tcnh", "tct", "tctd", "tcvn", "tdp", "tdtt", "tg", "tgia", "tgian", "tgtw", "tgđ", "th", "thads", "thcs", "thik", "thix", "thks", "thpt", "thptqg", "ths", "tk", "tkcn", "tks", "tl", "tloi", "tlời", "tmcp", "tmdv", "tmh", "tmđt", "tn", "tnao", "tnay", "tncn", "tncs", "tndn", "tngt", "tnhh", "tnhs", "tnlđ", "tnmt", "tnthpt", "tntp", "tnx", "tnxp", "tp", "tpcn", "tpdn", "tphcm", "tqlc", "trc", "trg", "trl", "trog", "ts", "tsbđ", "tscđ", "tskh", "tslđ", "tsđb", "tt", "ttatgt", "ttck", "ttcp", "ttg", "tthc", "ttin", "ttnd", "ttnt", "ttoan", "ttoán", "tts", "tttm", "tttt", "ttxh", "ttxvn", "ttyt", "ttđb", "ttưt", "tvđđ", "tw", "tx", "tyt", "tđc", "tư", "ubcknn", "ubkt", "ubmttq", "ubnd", "ubtvqh", "uh", "uk", "ukm", "up", "usd", "uvbct", "v", "vc", "vck", "vcsh", "vd", "vde", "vhtt", "vhxh", "vivut", "vivút", "vk", "vks", "vksnd", "vksndtc", "vlxd", "vn", "vnch", "vnd", "vndcch", "vne", "vnxk", "vnđ", "vp", "vpcp", "vpqh", "vpđd", "vpđk", "vqg", "vs", "vsattp", "vv", "vz", "vđ", "vđl", "vđqg", "vđtg", "vđv", "vđề", "wá", "xd", "xhcn", "xk", "xklđ", "xl", "xly", "xlý", "xn", "xnk", "xog", "xđgn", "yhct", "ytdp", "z", "zl", "zui", "zậy", "ôkê", "đag", "đatn", "đbqh", "đbscl", "đbsh", "đc", "đcs", "đcstq", "đcsvn", "đd", "đg", "đgnl", "đgtd", "đh", "đhbk", "đhbkhn", "đhcđ", "đhkhtn", "đhkhxhnv", "đhktqd", "đhnt", "đhqg", "đhqghn", "đhsp", "đhsphn", "đhspkt", "đhyd", "đhđcđ", "đk", "đki", "đkkd", "đkkh", "đktc", "đkvđ", "đkxđ", "đky", "đkí", "đký", "đpcm", "đr", "đsq", "đt", "đtb", "đtbc", "đtdđ", "đthoai", "đthoại", "đtn", "đtnn", "đtqg", "đtv", "đtđ", "đvt", "đvtn", "đvvc", "ưcln"]);
const _TEX = { times: "×", cdot: "×", div: "÷", pm: "±", leq: "≤", le: "≤", geq: "≥", ge: "≥", neq: "≠", ne: "≠", approx: "≈", infty: "∞", circ: "°", to: "→", rightarrow: "→", Rightarrow: "→", pi: "π", Delta: "Δ", alpha: "α", beta: "β", angle: "∠", parallel: "∥", perp: "⊥", in: "∈", quad: " ", left: "", right: "", text: "", mathrm: "", displaystyle: "" };
const _VOWEL = r("[AEIOUYÀ-ÃÈ-ÊÌÍÒ-ÕÙÚÝĂĨŨƠƯẠ-Ỹ]", "gi");
const _ENGLISH_WORDS = new Set(["about", "and", "are", "because", "been", "can't", "could", "don't", "for", "from", "has", "have", "how", "i'll", "i'm", "if", "into", "is", "it's", "just", "many", "much", "of", "only", "our", "please", "should", "some", "their", "there", "these", "they", "this", "those", "very", "was", "we", "were", "what", "when", "where", "which", "who", "why", "will", "with", "would", "you", "your"]);
const _ENGLISH_MAYBE = new Set(["at", "but", "by", "get", "it", "my", "not", "than", "that", "the", "then"]);
const _BARE_SYLLABLE = r("(?:ngh?|gh|gi|nh|kh|ph|th|tr|ch|qu|[bcdghklmnprstvx])?(?:a|ac|ach|ai|am|an|ang|anh|ao|ap|at|au|ay|e|ec|ech|em|en|eng|enh|eo|ep|et|eu|i|ia|ich|iec|iem|ien|ieng|iep|iet|ieu|im|in|inh|ip|it|iu|o|oa|oac|oach|oai|oan|oang|oanh|oat|oay|oc|oe|oen|oet|oi|om|on|ong|op|ot|u|ua|uan|uang|uat|uay|uc|ue|uech|uenh|ui|um|un|ung|uo|uoc|uoi|uom|uon|uong|uop|uot|uou|up|ut|uu|uy|uya|uych|uyen|uyet|uynh|uyt|y|yem|yen|yeu)");
const _KEEP = "qzq";
const _CAPITAL_WORDS = new Set(["AI", "APP", "ATM", "CEO", "CFO", "COO", "EU", "ID", "IP", "IT", "OTP", "UAE", "UFO", "UK", "USA", "USB"]);

const RULES = [
  ["0 Đ", "(?<![.,])(\\d{1,3}(?:[.,]\\d{3})+|\\d{1,3}000)(\\s?)Đ(?![]|-[A-ZĐ])", "g", "$1$2đ", "0 Đ|0Đ"],
  ["⁰", "(?<=\\d)\\s?⁰(?!\\s*=)", "g", "°", "0"],
  ["₀₁₂₃₄₅₆₇₈₉", "(?<![])log\\s?([₀₁₂₃₄₅₆₇₈₉]+)\\s?", "gi", (m) => `lốc cơ số ${_below(m[1])} của `, "g"],
  ["₀₁₂₃₄₅₆₇₈₉", "[₀₁₂₃₄₅₆₇₈₉]+", "g", (m) => _below(m[0]), "₀|₁|₂|₃|₄|₅|₆|₇|₈|₉"],
  ["⁺⁻", "(?<![])((?:(?:He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|Br|Ag|Cd|Sn|Ba|Pt|Au|Hg|Pb|H|B|C|N|O|F|P|S|K|I|U|W|V)\\d{0,2}|[([](?:(?:He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|Br|Ag|Cd|Sn|Ba|Pt|Au|Hg|Pb|H|B|C|N|O|F|P|S|K|I|U|W|V)\\d{0,2})+[)\\]]\\d{0,2})+)([²³⁴]?)([⁺⁻])", "g", (m) => `${_formula(m[1])} ${_above(m[2])} ` + (m[3] === "⁺" ? "cộng" : "trừ"), "⁺|⁻"],
  ["⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ", "(?<=[)])(?:(⁻)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)|()([⁰¹²³⁴⁵⁶⁷⁸⁹]{2,}|[⁰¹⁴⁵⁶⁷⁸⁹ⁿ]))", "g", (m) => " mũ " + (m[1] ? "trừ " : "") + _above(m[2] || m[4]), "²|³|¹|⁰|⁴|⁵|⁶|⁷|⁸|⁹|ⁿ"],
  ["<↔⇄⇆⇔", "\\s*(?:<=+>|<-+>|⇔|↔|⇄|⇆)\\s*", "g", _both, "<|↔|⇄|⇆|⇔"],
  [">→⇒➔➜➡", "\\s*(?:-+>|=+>|→|⇒|➔|➜|➡)\\s*", "g", _arrow, ">|→|⇒|➔|➜|➡"],
  ["-:;<=@DT^_", "\\s*(?:(?<![/:])(?:>?[:;=]['’`\\^\\-]?(?:[)(\\][}{|*>$@\\\\]+|[DdPpOo3vVcCxX]+|\\/(?!\\/))|[xX]D+|<3+|<\\/3|\\^[_.]?\\^+|[Tt][._][Tt]|[\\-=>][._][\\-=<]|[oOuU]_[oOuU]|@@+)(?![)])|(?<=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])[:;]['’\\-]?[)(]+(?![])|(?<=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])=[)(]{2,}(?![]))(?:\\s*(?:(?<![/:])(?:>?[:;=]['’`\\^\\-]?(?:[)(\\][}{|*>$@\\\\]+|[DdPpOo3vVcCxX]+|\\/(?!\\/))|[xX]D+|<3+|<\\/3|\\^[_.]?\\^+|[Tt][._][Tt]|[\\-=>][._][\\-=<]|[oOuU]_[oOuU]|@@+)(?![)])|(?<=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])[:;]['’\\-]?[)(]+(?![])|(?<=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])=[)(]{2,}(?![])))*\\s*", "g", (m) => search(r("[]$"), m.input.slice(0, m.index)) && search(r("^[]"), m.input.slice((m.index + m[0].length))) ? ", " : " ", ".|:|;|<|=|@|D|T|^|_|t"],
  ["★⭐🌟 0", "(\\d(?:[.,]\\d)?)\\s?(?:⭐️?|★|🌟)+", "g", "$1 sao ", "0"],
  ["[ 0", "(?<=[.,;:!?)”\"%])\\s?\\[\\d{1,3}(?:\\s?[,–\\-]\\s?\\d{1,3})*\\](?!\\()", "g", "", "0"],
  ["#", "(#[]+)\\s+(?=#[])", "g", "$1, ", " "],
  ["#", "(?<![&])#(?=(?![\\d_])[])", "g", "", "#"],
  ["#", "((?<![])#)(\\d{4,})(?![])", "g", (m) => "số " + _spell(m[2]), "#"],
  ["#", "(?<![])#(?=\\d)", "g", "số ", "#"],
  ["*Xx 0", "(?<![.])(?=[\\d.]*[xX*][xX*.])\\d[\\d.]*[xX*.]{2,}\\d*(?![])", "g", _masked, "**|*.|*X|*x|X*|X.|XX|Xx|x*|x.|xX|xx"],
  ["|", "(?<=[^\\s|])\\s*\\|\\s*(?=[^\\s|])", "g", (m) => search(r("\\|\\s*[=<>≤≥+*/]|[=<>≤≥+*/(]\\s*-?\\|"), m.input) ? m[0] : ", ", ""],
  ["Jj ", "(?<![])([A-Za-z][]*)\\.(js|JS)(?![])(?=\\s*(?:\\/|,|\\)|$|và|hoặc|hay|để|cho|\\d))", "g", "$1 <en>j s</en>", "."],
  [" Ee Vv", "(?<![])V\\.League(?![])", "gi", "vê <en>league</en>", "u"],
  ["- Ee Vv", "(?<![])V-League(?![])", "gi", "vê <en>league</en>", "-"],
  ["", "(?:https?:\\/\\/|www\\.)[^\\s,;!?()\"”]+(?:\\?[=&%.+\\-]+)?|(?<![.+\\-])[.+\\-]+@[\\-]+(?:\\.[\\-]+)+|[a-z0-9\\-]+(?:\\.[a-z0-9\\-]+)*\\.(?:com|vn|net|org|io|edu|gov|info|ai|app|dev|tv|xyz|shop|online|store|site)(?![])(?:\\/[^\\s,;!?()\"”]*)?(?:\\?[=&%.+\\-]+)?|[a-z0-9\\-]+(?:\\.[a-z0-9\\-]+)*\\.[a-z]{2,6}\\/[a-z0-9][^\\s,;!?()\"”]*", "gi", _address, ".a|.b|.c|.d|.e|.f|.g|.h|.i|.j|.k|.l|.m|.n|.o|.p|.q|.r|.s|.t|.u|.v|.w|.x|.y|.z|@|htt|www"],
  ["", "([\\-]+)\\.(html?|css|js|ts|json|py|txt|pdf|docx?|xlsx?|pptx?|csv|zip|rar|exe|apk|jpe?g|png|gif|mp[34]|mov|wav|md|php|xml|sh|sql|log|ini|dll|iso|svg|psd)(?![])(?!\\.[])", "g", _file, "apk|css|csv|dll|doc|exe|gif|htm|ini|iso|jp|js|jso|log|md|mov|mp0|pdf|php|png|ppt|psd|py|rar|sh|sql|svg|ts|txt|wav|xls|xml|zip"],
  [".", "(?:^|(?<=\\s))\\.(docx?|pdf|xlsx?|pptx?|jpe?g|png|mp[34]|zip|rar|exe|txt|csv|html?|css|js|py|json|apk|psd|gif|wav|mov)(?![])", "g", (m) => `chấm ${m[1].toUpperCase()}`, "apk|css|csv|doc|exe|gif|htm|jp|js|jso|mov|mp0|pdf|png|ppt|psd|py|rar|txt|wav|xls|zip"],
  ["E T N", "(?:(?<![])ASP)?\\.NET(?![])", "g", (m) => m[0][0] === "A" ? "ASP chấm nét" : " chấm nét", "."],
  ["@ 0 Kk", "(\\d)[kK]@(?=\\d)", "g", "$1 ca, ", "0"],
  ["@ Pp 0", "(?<=\\d[pP])@(?=\\d)", "g", ", ", "0"],
  ["@", "@(?=[.]*[])", "g", "a còng ", "@"],
  ["'’′ Cc", "(?<![])(cao\\s+(?:khoảng\\s+)?)(\\d)['’′]\\s?(\\d{1,2})(?:[\"”″]|'')?", "gi", "$1$2 phít $3 inch", " "],
  ["'CF’′ 0", "(?<=\\d)\\s?[oO](?=[CF](?![]))|(?<=\\d)o(?=\\d{1,2}\\s?['’′])", "g", "°", "OC|OF|o0|oC|oF"],
  ["°º -~–—−", "([°º](?:\\s?\\d{1,2}\\s?['’′])?(?:\\s?\\d{1,2}(?:[.,]\\d+)?\\s?(?:''|’’|[\"″”]))?\\s?(?:[BNĐTEWS](?![]))?)\\s*[\\-–—−~]\\s*(?=\\d+(?:[.,]\\d+)?\\s?[°º])", "g", "$1 đến ", "0"],
  ["°º", "(?<degree>\\d+(?:[.,]\\d+)?)\\s?[°º](?:\\s?(?<minute>\\d{1,2})\\s?['’′](?:\\s?(?<second>\\d{1,2}(?:[.,]\\d+)?)\\s?(?:''|’’|[\"″”]))?)?(?:\\s?(?<side>[BNĐTEWS])(?![]))?", "g", _degrees, "0"],
  ["\"»”", "(?<!['’′])[\"“„«]([^\"“”„«»]*)[\"”»]", "g", "$1", "\"|»|”"],
  ["'’′ Úú", "(?<![])(phút\\s+(?:thứ\\s+)?\\d{1,3}(?:\\s?\\+\\s?\\d{1,2})?)\\s?['’′]", "gi", "$1", " "],
  ["'’′", "(\\d{1,3})['’′]\\s?(\\d{1,2})(?:''|’’|[\"”″])", "g", "$1 phút $2 giây", "0"],
  ["\"”″ 0", "(?<=\\d)\\s?[\"”″](?![])", "g", " inch", "0"],
  [" Vv", "(?<![])v\\.\\s?v(?![])\\.*(?=\\s+[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ])", "gi", "vân vân.", "v."],
  [" Vv", "(?<![])v\\.\\s?v(?![])\\.*|(?<=[\\s,])vv(?![])\\.*(?=\\s*(?:[,;)]|$))", "gi", "vân vân", "v.|vv"],
  ["/ Vv", "(?<![])v\\/v(?![])", "gi", "về việc", "/v"],
  ["/ Kk", "(?<![])k\\/g(?![])\\.*:?", "gi", "kính gửi", "/g"],
  ["/ Vv", "(?<![])đ\\/v(?![])", "gi", "đối với", "/v"],
  ["/", "(?<![])t\\/g(?![])", "gi", "thời gian", "/g"],
  ["/ Ee", "(?<![])a\\/c\\/e(?![])", "gi", "anh chị em", "/c"],
  ["/ Aa", "(?<![])a\\/c(?![])", "gi", "anh chị", "/c"],
  ["/ Ôô Bb", "(?<![])[Ôô]\\/[Bb](?![])", "g", "ông bà", "/"],
  ["/ Ll Đđ", "(?<![])đ\\/l(?![])", "gi", "định lý", "/l"],
  ["/ m", "(?<![])c\\/m(?![])(?!\\s*\\d)", "g", "chứng minh", "/m"],
  ["/ Đđ", "(?<![])[Đđ]\\/[Cc](?=\\s+[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ])", "g", "đồng chí", "/C|/c"],
  [":", "(?<![])(?:(?:ĐC|Đ\\/[Cc]|đ\\/c)(?=\\s*:)|đc(?=\\s*:\\s*\\d))", "g", "địa chỉ", ":|đ"],
  ["N 0 o", "(?<![])No\\.?\\s?(?=\\d)", "g", "<en>number</en> ", "No"],
  ["M  s", "(?<![])Ms\\.?(?=\\s+[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])", "g", "<en>miss</en>", "Ms"],
  ["f t", "(?<![])ft\\.?(?=\\s+[A-ZĐ])", "g", "<en>feat</en>", " "],
  [" DJMSfs", "(?<![])(Mr|Mrs|Ms|Dr|Prof|St|Jr|Sr|vs)\\.(?=\\s?[])", "g", "$1 ", "Dr|Jr|Mr|Mrs|Ms|Pro|Sr|St|vs"],
  [" Ee", "(?<![])e\\.g\\.,?", "gi", "ví dụ", ".g"],
  [" Ee", "(?<![])i\\.e\\.,?", "gi", "tức là", ".e"],
  ["", "(?<![.])((?:[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]\\.)+[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ])(?![])\\.?", "g", (m) => m[1].replaceAll(".", " "), "."],
  ["r 0", "(?<![])tr\\.\\s?(?=\\d)", "g", "trang ", "r."],
  [" T Kk", "(?<![])T[Kk]\\.?\\s?(?=(?:[IVX]+|\\d{1,2})(?![]|[.,]\\d|[\\s.\\-]\\d))", "g", "thế kỷ ", "TK|Tk"],
  ["%/", "%[oO0](?![])|(?<=\\d)\\s?0\\/00(?![])", "g", "‰", "%0|%O|%o|0/0"],
  ["0", "(\\d)(?=(?:kilômét|ki lô|mét|tháng|năm|ngày|người|đồng|triệu|nghìn|ngàn|tỷ|phút|giờ|giây|tuổi|cái|con|lần|sao|điểm)(?![]))", "g", "$1 ", "0c|0g|0k|0l|0m|0n|0p|0s|0t|0đ"],
  ["0", "(?<![.,])(\\d{1,2})\\s?in\\s?(\\d)(?![])", "gi", "$1 trong $2", "0 i|0i"],
  ["(", "(?<![.,/\\-])(\\d{1,3})\\s?\\(([a-zà-ỹđ ]+)\\)\\s*(?=[a-zà-ỹđ])", "gi", _repeated, "("],
  ["K B C", "(?<![])B[Ss]\\.?\\s?CK\\s?(II|I|2|1)(?![])", "g", "BSCK$1", "B"],
  ["K C 12I", "(?<![])CK\\s(II|I|1|2)(?![])", "g", "CK$1", " "],
  ["K S", "(?<![])KS(?:\\.?(?=\\s+(?:Nguyễn|Trần|Lê|Phạm|Huỳnh|Phan|Vũ|Võ|Đặng|Bùi|Đỗ|Ngô|Đinh|Trịnh|Trương|Lưu|Hoàng|Hồ|Dương|Lý)(?:\\s+[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]*){2})|(?=\\s+(?:xây dựng|cầu đường|phần mềm|cơ khí|điện|hoá|hóa|nông nghiệp|CNTT|trưởng|chính|giám sát|thiết kế|công trình)(?![])))", "g", "kỹ sư", "KS"],
  ["í T", "(?<![])(?:HT|TT|ĐĐ)\\.\\s*(?=Thích\\s)", "g", (m) => ({ H: "hoà thượng ", T: "thượng toạ ", "Đ": "đại đức " })[m[0][0]], "íc"],
  ["L m", "(?<![])Lm\\.\\s*(?=[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ])", "g", "linh mục ", "Lm"],
  ["", "(?<![.])(?:BSCKII|BSCKI|BSCK2|BSCK1|TSKH|CKII|BSNT|NSND|NSƯT|NGND|NGƯT|TTND|TTƯT|PGS|ThS|Ths|NCS|CKI|CK2|CK1|KTS|HLV|GS|TS|BS|Bs|DS|ĐD|LS|KS|NS|CN)(?:\\s?[.,/\\-]\\s?(?:BSCKII|BSCKI|BSCK2|BSCK1|TSKH|CKII|BSNT|NSND|NSƯT|NGND|NGƯT|TTND|TTƯT|PGS|ThS|Ths|NCS|CKI|CK2|CK1|KTS|HLV|GS|TS|BS|Bs|DS|ĐD|LS|KS|NS|CN)(?![]))*\\.\\s*(?=[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ](?:[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]|[.\\s]|$))(?!(?:Sau|Trước|Khi|Nếu|Và|Nhưng|Đây|Đó|Các|Bạn|Tôi|Em|Chị|Không|Xin|Vui|Cảm|Nên|Hãy|Những|Một|Theo|Với|Để|Do|Vì|Trong|Tại|Nhà|Người|Bé|Mẹ|Con|Cô|Thầy|Giá|Có|Hôm|Ngày|Mọi|Chúng|Hiện|Đã|Sẽ|Tuy|Ngoài|Bên|Từ|Đến|Thời|Cần|Phải|Thuốc|Mỗi|Mình|Nó|Họ|Ông|Bà|Quý (?:khách|vị|thầy|phụ|ông|bà)|Lưu ý|Chi (?:tiết|phí)|Tổng|Kết|Ai|Nhiều|Như|Còn|Riêng|Đặc|Tuyệt|Lúc|Đừng|Uống|Ăn|Vậy|Thế|Rồi|Cả|Dạ|Vâng)(?![]))|(?<![.])(?:BSCKII|BSCKI|BSCK2|BSCK1|TSKH|CKII|BSNT|NSND|NSƯT|NGND|NGƯT|TTND|TTƯT|PGS|ThS|Ths|NCS|CKI|CK2|CK1|KTS|HLV|GS|TS|BS|Bs|DS|ĐD|LS|KS|NS|CN)(?:\\s?[.,/\\-]\\s?(?:BSCKII|BSCKI|BSCK2|BSCK1|TSKH|CKII|BSNT|NSND|NSƯT|NGND|NGƯT|TTND|TTƯT|PGS|ThS|Ths|NCS|CKI|CK2|CK1|KTS|HLV|GS|TS|BS|Bs|DS|ĐD|LS|KS|NS|CN)(?![]))+", "g", _titles, "BS|BSC|BSN|Bs|CK0|CKI|CN|DS|GS|HLV|KS|KTS|LS|NCS|NGN|NGƯ|NS|NSN|NSƯ|PGS|TS|TSK|TTN|TTƯ|ThS|Ths|ĐD"],
  [" MPTp", "(?<![])(?:(?:TP|Tp|tp)[.\\s]*(?:HCM|Hcm|hcm)(?![])|(?:HCMC|tphcm)(?![]))", "g", "thành phố Hồ Chí Minh", "HCM|Hcm|hcm|tph"],
  [" PTp", "(?<![])(?:TP|Tp|tp)(?:\\.\\s*|\\s)(?=[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ])", "g", "thành phố ", "TP|Tp|tp"],
  ["Xx  T", "(?<![])T[Xx](?:\\.\\s*|\\s)(?=[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])", "g", "thị xã ", "X |X.|x |x."],
  [" T", "(?<![])TT(?:\\.\\s*(?=[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ])|\\s+(?=(?:[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]*\\s?){1,3},\\s*(?:huyện|H\\.)))", "g", "thị trấn ", "TT"],
  ["8 M C", "(?<![])CMT\\s?8(?![])", "g", "cách mạng tháng tám", "CM"],
  ["P 0", "(^|[,;:(\\-]\\s*|(?<![])(?:tại|ở|về|đến|tới|gặp|qua|lên|là)\\s+)P\\.\\s?(?=\\d{3,4}(?![]))", "g", "$1phòng ", "P."],
  ["Q ", "(?<![])Q\\.\\s?(?=[A-ZĐ]{2,3}(?![]))", "g", "quận ", "."],
  ["HPQTXpqĐ", "((?:^|[,;:(\\-])\\s*|\\d\\s|\\d [A-Z] |(?<![])(?:[Ởở]|[Tt][Ạạ][Ii]|[Tt][Rr][Êê][Nn]|[Tt][Hh][Uu][Ộộ][Cc]|[Vv][Ềề]|[Đđ][Ếế][Nn]|[Tt][Ừừ]|[Đđ][Ii]|[Qq][Uu][Aa]|[Ss][Aa][Nn][Gg]|[Gg][Ầầ][Nn]|[Tt][Ớớ][Ii]|[Kk][Hh][Uu]|[Nn][Gg][Ụụ]|[Tt][Rr][Úú]|[Qq][Uu][Êê]|[Ss][Ốố][Nn][Gg]|[Bb][Áá][Nn]|[Tt][Hh][Uu][Êê]|[Cc][Ôô][Nn][Gg] [Aa][Nn]|[Ss][Ốố] []+)\\s+)([QPHXĐTqp])\\.\\s*(?=\\d|(?:[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][]*\\s){0,2}[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]?[]*[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])", "g", (m) => has("HXT", m[2]) && isdigit(m.input[(m.index + m[0].length)]) ? m[0] : `${m[1]}${_PLACES[m[2].toUpperCase()]} `, "H.|P.|Q.|T.|X.|p.|q.|Đ."],
  ["HPQX ,", "(,\\s*)([QPHX])\\.\\s*(?=[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])", "g", (m) => `${m[1]}${_PLACES[m[2]]} `, "H.|P.|Q.|X."],
  ["0", "(?<![])(?![IVX]+\\.\\d(?![]))([A-Z]{1,3})\\.(?=\\d+(?![]))", "g", "$1 ", "A.0|B.0|C.0|D.0|E.0|F.0|G.0|H.0|I.0|J.0|K.0|L.0|M.0|N.0|O.0|P.0|Q.0|R.0|S.0|T.0|U.0|V.0|W.0|X.0|Y.0|Z.0"],
  ["K 0 Pp", "((?:^|[,;(\\-]|\\d)\\s*)K[Pp]\\.?\\s?(?=\\d)", "g", "$1khu phố ", "KP|Kp"],
  ["S N 29", "(?<![])SN\\.?\\s?(?=(?:19|20)\\d\\d(?![]))", "g", "sinh năm ", "0"],
  ["S 0", "(?:^|(?<=[,;(] ))SN\\.?\\s?(?=\\d)|(?<![])SN\\.?\\s?(?=\\d+\\s*(?:,|ngõ|đường|phố|ngách))", "g", "số nhà ", "SN"],
  ["L H 0", "(?<![])HL\\.?\\s?(?=\\d)", "g", "hương lộ ", "0"],
  ["Q L", "(?<![])QL\\.?\\s?(?=\\d)", "g", "quốc lộ ", "0"],
  ["L T 0", "(?<![])TL(?=\\s*:?\\s*\\d+(?:[.,]\\d+)?\\s?(?:g|kg|gr|tấn|tạ)(?![]))", "g", "trọng lượng", "TL"],
  ["L T 0", "(?<![])TL\\.?\\s?(?=\\d)", "g", "tỉnh lộ ", "TL"],
  ["Đ T 0", "(?<![])ĐT\\.?\\s?(?=\\d{3}[A-Z]?(?![])(?![\\s.]?\\d))", "g", "đường tỉnh ", "00"],
  ["+ Kk", "(?<![])[Kk][Mm]\\s?(\\d+)\\s?\\+\\s?(\\d+)(?![])", "g", "ki lô mét $1 cộng $2", "+"],
  ["I S B", "(?<![])ISBN(?:-1[03])?\\s*:?\\s*([\\d\\-]{9,16}[\\dX])(?![])", "g", (m) => "ISBN " + [...[...split(m[1], "-")].map((g) => isdigit(g) ? _spell(g) : _spell(g.slice(0, -1)) + " ích")].join(", "), "B"],
  ["ΦØφ⌀", "[ΦØφ⌀]\\s?(?=\\d)", "g", "phi ", "0"],
  ["T - :", "(\\d{4}-\\d\\d-\\d\\d)T(\\d\\d:\\d\\d)(?::\\d\\d(?:\\.\\d+)?)?(?:Z|[+\\-]\\d\\d:?\\d\\d)?(?![])", "g", "$1 $2", "-"],
  ["-/", "(?<![/.,\\-])(?<number>\\d{1,5})(?:\\/(?<year>(?:19|20)\\d\\d))?\\s?[/\\-]\\s?(?<code>[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][A-Za-zĐƯđư]*\\d{0,2}(?:[\\-/&][A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][A-Za-zĐƯđư]*\\d{0,2})*)(?:[\\-/](?<last>20\\d\\d))?(?![])", "g", _document, "0"],
  ["/ ÔôĂăẬậỆệỈỉỊị", "(?<![])((?:NĐ|TT|NQ|QĐ|CV|CT|(?:[Nn][Gg][Hh][Ịị] [Đđ][Ịị][Nn][Hh]|[Tt][Hh][Ôô][Nn][Gg] [Tt][Ưư]|[Nn][Gg][Hh][Ịị] [Qq][Uu][Yy][Ếế][Tt]|[Qq][Uu][Yy][Ếế][Tt] [Đđ][Ịị][Nn][Hh]|[Ll][Uu][Ậậ][Tt]|[Cc][Hh][Ỉỉ] [Tt][Hh][Ịị]|[Cc][Ôô][Nn][Gg] [Vv][Ăă][Nn]|[Pp][Hh][Áá][Pp] [Ll][Ệệ][Nn][Hh]))\\s+(?:số\\s+)?\\d{1,5})\\/((?:19|20)\\d\\d)(?![\\d/\\-])", "g", "$1 năm $2", "CT|CV|NQ|NĐ|QĐ|TT|chỉ|côn|luậ|ngh|phá|quy|thô"],
  ["Q 1234", "(?<![])Q\\s?([1-4])\\s?[/.\\-]\\s?(\\d{4})(?![])", "g", "quý $1 năm $2", "Q 0|Q0"],
  ["/ H", "(?<![])H([12])\\/(?=\\d{4}(?![]))", "g", (m) => m[1] === "1" ? "nửa đầu năm " : "nửa cuối năm ", "H0"],
  ["Q 1234", "(?<![])((?:[Bb][Áá][Oo] [Cc][Áá][Oo]|[Dd][Oo][Aa][Nn][Hh] [Tt][Hh][Uu]|[Dd][Oo][Aa][Nn][Hh] [Ss][Ốố]|[Kk][Ếế][Tt] [Qq][Uu][Ảả]|[Kk][Ii][Nn][Hh] [Dd][Oo][Aa][Nn][Hh]|[Ll][Ợợ][Ii] [Nn][Hh][Uu][Ậậ][Nn]|[Cc][Uu][Ốố][Ii]|[Đđ][Ầầ][Uu]|[Hh][Ếế][Tt]|[Mm][Ụụ][Cc] [Tt][Ii][Êê][Uu]|[Kk][Ếế] [Hh][Oo][Ạạ][Cc][Hh]|[Kk][Pp][Ii]|[Tt][Rr][Oo][Nn][Gg]|[Bb][Cc][Tt][Cc]|[Kk][Qq][Kk][Dd]|[Ll][Nn][Ss][Tt]|[Ll][Nn]|[Dd][Tt])\\s+)Q([1-4])(?![])", "g", "$1quý $2", "Q0"],
  ["Q 1234", "(?<![])Q([1-4])(?=\\s+(?:này|năm|tới|sau|trước|vừa|đạt|tăng|giảm|lãi|lỗ|doanh|\\d{4})(?![]))", "g", "quý $1", "Q0"],
  ["Q 0", "(?<![\\-])Q\\.?\\s?(\\d{1,2})(?![/\\-]|\\.\\d)", "g", "quận $1", "0"],
  ["Đ N 0", "(?<![])(\\d{1,2})N\\s?(\\d{1,2})Đ(?![])", "g", "$1 ngày $2 đêm", "0N"],
  ["ă k", "ă(?=k(?![]))", "g", "ắ", "ăk"],
  ["0 AlÂâ", "(?<=\\d)\\s?(?:ÂL|AL|âl|al)(?![])", "g", " âm lịch", "AL|al|ÂL|âl"],
  ["Dd 0", "(?<=\\d)\\s?(?:DL|dl)(?![])(?!\\s*\\d)", "g", " dương lịch", "DL|dl"],
  ["0", "(?<![])((?:[Ss][Hh][Ii][Pp]|[Pp][Hh][Íí]|[Gg][Ii][Áá]|[Cc][Hh][Ỉỉ]|[Tt][Ừừ]|[Vv][Ớớ][Ii]|[Mm][Uu][Aa]|[Gg][Óó][Ii]|[Cc][Ưư][Ớớ][Cc]|[Vv][Éé]|[Ll][Ãã][Ii]|[Dd][Ee][Aa][Ll]|[Cc][Òò][Nn]|[Tt][Rr][Ảả]|[Vv][Oo][Uu][Cc][Hh][Ee][Rr]|[Cc][Ọọ][Cc])\\s+)0\\s?[đĐ](?![])|(?<![.,])0\\s?Đ(?![])", "g", (m) => (m[1] || "") + "0 đồng", "Đ|đ"],
  ["0 đ", "(?<![.,])(\\d|10|\\d[.,]\\d{1,2})\\s?đ(?![])", "g", "$1 điểm", "0 đ|0đ"],
  ["0 Đđ", "(?<![])((?:đạt|được|thang|tổng|chấm|trừ|cộng|dưới|trên)\\s+)(\\d\\d(?:[.,]\\d{1,2})?)\\s?đ(?![])", "gi", "$1$2 điểm", "chấ|cộn|dướ|tha|trê|trừ|tổn|đượ|đạt"],
  ["0 v", "(\\d)\\s?v(?=\\s*(?:[x×]\\s?\\d|\\/\\s?(?:lần|ngày))|\\s+(?:sáng|trưa|chiều|tối|sau ăn|trước ăn|mỗi)(?![]))", "g", "$1 viên", "0 v|0v"],
  ["0 t h", "(?<![])((?:[Ss][Aa][Uu]|[Tt][Rr][Oo][Nn][Gg]|[Đđ][Ưư][Ợợ][Cc]|[Hh][Ơơ][Nn]|[Kk][Hh][Oo][Ảả][Nn][Gg]|[Mm][Ỗỗ][Ii]|[Kk][Ỳỳ] [Hh][Ạạ][Nn]|[Bb][Ảả][Oo] [Hh][Àà][Nn][Hh]|[Gg][Óó][Pp]|[Tt][Hh][Aa][Ii]|[Bb][Éé]|[Cc][Ọọ][Cc]|[Tt][Hh][Uu][Êê]|[Vv][Aa][Yy])\\s+)(\\d{1,2})\\s?th(?![])", "g", "$1$2 tháng", "0 t|0t"],
  ["Vv 0", "(?<![])((?:lần|uống|sáng|trưa|chiều|tối|ngày|x)\\s*)(\\d{1,2}(?:\\/\\d)?)\\s?v(?![])", "gi", "$1$2 viên", "chi|lần|ngà|sán|trư|tối|uốn|x"],
  ["/ Ppổ", "\\s?\\/\\s?(?:cp|CP|cổ phiếu)(?![])", "g", " một cổ phiếu", "CP|cp|cổ "],
  ["AEOQV 0", "(?<![])(TCVN|QCVN|ISO|IEC|ASTM)([\\s/A-Z]*?)\\s?(\\d+)(?:-(\\d+))?(?::(\\d{4}))?(?![])", "g", (m) => [...[`${m[1]}${m[2]} ${m[3]}`, ...[...[m[4], m[5]]].filter((g) => g)]].join(", "), "AST|IEC|ISO|QCV|TCV"],
  ["&D V H", "(?<![])VH(?:TT\\s?&\\s?DL|\\s?,\\s?TT\\s?&\\s?DL|TTDL|-?TT\\s?[&\\-]\\s?DL)(?![])", "g", "văn hoá thể thao và du lịch", "H"],
  ["&- V H", "(?<![])VH\\s?[\\-&]\\s?TT(?![])", "g", "văn hoá thể thao", "H"],
  ["& P", "(?<![])NN\\s?&\\s?PTNT(?![])", "g", "nông nghiệp và phát triển nông thôn", "&"],
  ["D &- Đ", "(?<![])GD\\s?[&\\-]\\s?ĐT(?![])", "g", "giáo dục đào tạo", "D"],
  ["&- M N", "(?<![])TN\\s?[&\\-]\\s?MT(?![])", "g", "tài nguyên môi trường", "M"],
  ["K &- C", "(?<![])KH\\s?[&\\-]\\s?CN(?![])", "g", "khoa học công nghệ", "C"],
  ["K Đ &-", "(?<![])KH\\s?[&\\-]\\s?ĐT(?![])", "g", "kế hoạch đầu tư", "H"],
  ["&-  T", "(?<![])TT\\s?[&\\-]\\s?TT(?![])", "g", "thông tin truyền thông", "T"],
  ["X B L", "(?<![])LĐ-?TB\\s?[&\\-]?\\s?XH(?![])", "g", "lao động thương binh xã hội", "B"],
  ["P ", "(?<![])(?:PT\\s?-\\s?TH(?![])|((?:[Đđ][Àà][Ii]|[Bb][Áá][Oo]|[Kk][Êê][Nn][Hh]|[Ss][Óó][Nn][Gg])\\s+(?:và\\s+)?)PTTH(?![]))", "g", (m) => (m[1] || "") + "phát thanh truyền hình", "PT|PTT"],
  ["&- M N", "(?<![])S?NN\\s?[&\\-]\\s?MT(?![])", "g", (m) => (m[0][0] === "S" ? "sở " : "") + "nông nghiệp và môi trường", "M"],
  ["Đ C H", "(?<![])CNH\\s?[\\-,]\\s?HĐH(?![])", "g", "công nghiệp hoá, hiện đại hoá", "C"],
  ["&- S H", "(?<![])TH\\s?[&\\-]\\s?THCS(?![])", "g", "tiểu học và trung học cơ sở", "C"],
  ["P &- S", "(?<![])THCS\\s?[&\\-]\\s?THPT(?![])", "g", "trung học cơ sở và trung học phổ thông", "C"],
  ["X - K", "(?<![])KT\\s?-\\s?XH(?![])", "g", "kinh tế xã hội", "-"],
  ["- B V", "(?<![])CB\\s?-\\s?CNV(?![])", "g", "cán bộ công nhân viên", "-"],
  ["- V S", "(?<![])HS\\s?-\\s?SV(?![])", "g", "học sinh sinh viên", "-"],
  ["X - A", "(?<![])ANTT\\s?-\\s?ATXH(?![])", "g", "an ninh trật tự an toàn xã hội", "-"],
  ["T C", "(?<![])(VKSND|TAND)\\s?(TC|CC)(?![])", "g", (m) => _ABBREVIATIONS[m[1]] + (m[2] === "TC" ? " tối cao" : " cấp cao"), "TAN|VKS"],
  ["V H N", "(?<![])TNHH\\s+(?:MTV|1TV)(?![])", "g", "trách nhiệm hữu hạn một thành viên", "T"],
  ["D G", "(?<![])((?:[Bb][Ộộ]|[Ss][Ởở]|[Pp][Hh][Òò][Nn][Gg]|[Nn][Gg][Àà][Nn][Hh]|[Cc][Ụụ][Cc]|[Nn][Xx][Bb]|[Nn][Hh][Àà] [Xx][Uu][Ấấ][Tt] [Bb][Ảả][Nn]|[Nn][Ềề][Nn])\\s+)GD(?![])(?!\\s?[&\\-])", "g", "$1giáo dục", " G"],
  ["V ÒòỘộỞở N", "(?<![])((?:[Ss][Ởở]|[Bb][Ộộ]|[Pp][Hh][Òò][Nn][Gg])\\s+)NV(?![])", "g", "$1nội vụ", "NV"],
  [" ÒòỘộỞở C", "(?<![])((?:[Ss][Ởở]|[Bb][Ộộ]|[Pp][Hh][Òò][Nn][Gg])\\s+)TC(?![])", "g", "$1tài chính", "TC"],
  [" ỘộỞở C", "(?<![])((?:[Ss][Ởở]|[Bb][Ộộ])\\s+)CT(?![])", "g", "$1công thương", "CT"],
  ["K C", "(?<![])((?:[Ss][Àà][Nn]|[Cc][Ôô][Nn][Gg] [Tt][Yy]|[Cc][Tt][Yy]|[Tt][Hh][Ịị] [Tt][Rr][Ưư][Ờờ][Nn][Gg]|[Cc][Ổổ] [Pp][Hh][Ii][Ếế][Uu]|[Mm][Ãã]|[Cc][Hh][Ơơ][Ii]|[Đđ][Ầầ][Uu] [Tt][Ưư])\\s+)CK(?![])", "g", "$1chứng khoán", " C"],
  ["P S", "(?<![])((?:ĐH|CĐ|(?:[Đđ][Ạạ][Ii] [Hh][Ọọ][Cc]|[Cc][Aa][Oo] [Đđ][Ẳẳ][Nn][Gg]|[Tt][Rr][Ưư][Ờờ][Nn][Gg]|[Nn][Gg][Àà][Nn][Hh]))\\s+)SP(?![])", "g", "$1sư phạm", "SP"],
  ["Đ H", "(?<![])((?:[Xx][Uu][Ấấ][Tt]|[Ll][Ấấ][Yy]|[Vv][Ii][Ếế][Tt]|[Ii][Nn]|[Gg][Ửử][Ii]|[Mm][Ấấ][Tt])\\s+)HĐ(?![])(?!\\s+(?:lao động|thuê|mua bán))", "g", "$1hoá đơn", "HĐ"],
  ["Đ H AGẻềỏử", "(?<![])HĐ(?=\\s+(?:điện tử|GTGT|VAT|đỏ|tiền|bán lẻ)(?![]))", "g", "hoá đơn", "HĐ"],
  ["H Ờờ T", "(?<![])((?:[Tt][Rr][Ưư][Ờờ][Nn][Gg])\\s+)TH(?![])(?!\\s*(?:THCS|-|&))", "g", "$1tiểu học", "TH"],
  ["H Ee T", "(?<![])TH(?=\\s+(?:[Tt][Rr][Uu][Ee])(?![]))", "g", "<en>t h</en>", "H "],
  ["W O", "(?<![])WHO(?![])", "g", "<en>w h o</en>", "H"],
  ["N ", "(?<![])(?:((?:[Tt][Hh][Ii]|[Bb][Ằằ][Nn][Gg]|[Đđ][Ii][Ểể][Mm]|[Ll][Ễễ]|[Xx][Éé][Tt]|[Đđ][Ãã]|[Mm][Ớớ][Ii]|[Đđ][Ồồ] [Áá][Nn]|[Ll][Uu][Ậậ][Nn] [Vv][Ăă][Nn]|[Kk][Hh][Oo][Áá] [Ll][Uu][Ậậ][Nn]|[Kk][Hh][Óó][Aa] [Ll][Uu][Ậậ][Nn])\\s+)TN(?![])|TN(?=\\s+(?:THPT|THCS|ĐH|đại học|cấp|loại)(?![])))", "g", (m) => (m[1] || "") + "tốt nghiệp", " TN|TN "],
  ["K *Xx× T", "(?<![])KT(?=\\s*:?\\s*\\d+(?:[.,]\\d+)?\\s?(?:cm|mm|m)?\\s?[x×*X]\\s?\\d)", "g", "kích thước", "* 0|*0|X 0|X0|x 0|x0|× 0|×0"],
  ["*x× CDNRS", "(?<![])([DRCSN])\\s?[x×*]\\s?([DRCSN])(?:\\s?[x×*]\\s?([DRCSN]))?(?![])", "g", (m) => [...[...m.slice(1)].filter((g) => g).map((g) => _SIDES[g])].join(", "), "* C|* D|* N|* R|* S|*C|*D|*N|*R|*S|x C|x D|x N|x R|x S|xC|xD|xN|xR|xS|× C|× D|× N|× R|× S|×C|×D|×N|×R|×S"],
  [" BbÔôỚớỬử", "(?<![])((?:[Hh][Ưư][Ớớ][Nn][Gg]|[Bb][Aa][Nn] [Cc][Ôô][Nn][Gg]|[Bb][Cc]|[Cc][Ửử][Aa] [Cc][Hh][Íí][Nn][Hh]|[Gg][Ii][Óó])\\s+)(ĐN|TN|ĐB|TB|Đ|T|N|B)(?:\\s?[\\-,]\\s?(ĐN|TN|ĐB|TB))?(?![])", "g", (m) => m[1] + _WINDS[m[2]] + (m[3] ? `, ${_WINDS[m[3]]}` : ""), "ban|bc|cửa|gió|hướ"],
  ["-/–→ ADGIOPQRUV", "(?<![])(SGN|HAN|DAD|PQC|CXR|HPH|HUI|VII|VCA|DLI|UIH|BMV|THD|VCS|VDO|VDH|PXU)\\s?[\\-–/→]\\s?(SGN|HAN|DAD|PQC|CXR|HPH|HUI|VII|VCA|DLI|UIH|BMV|THD|VCS|VDO|VDH|PXU)(?![])", "g", (m) => `${_AIRPORTS[m[1]]}, ${_AIRPORTS[m[2]]}`, "BMV|CXR|DAD|DLI|HAN|HPH|HUI|PQC|PXU|SGN|THD|UIH|VCA|VCS|VDH|VDO|VII"],
  ["K ", "(?<![])(?:((?:[Bb][Àà][Ii]|[Ll][Àà][Mm]|[Cc][Óó]|[Đđ][Ii][Ểể][Mm]|[Đđ][Ềề]|[Gg][Ii][Ờờ]|[Ll][Ịị][Cc][Hh]|[Ll][Ầầ][Nn])\\s+)KT(?![])|KT(?=\\s+(?:\\d|một tiết|giữa|cuối|học|miệng|bài|chất|lại)))", "g", (m) => (m[1] || "") + "kiểm tra", " KT|KT "],
  ["GK ", "(?<![])((?:[Tt][Hh][Ii]|[Đđ][Ii][Ểể][Mm]|[Kk][Ii][Ểể][Mm] [Tt][Rr][Aa]|[Bb][Àà][Ii]|[Đđ][Ềề]|[Ôô][Nn]|[Hh][Ọọ][Cc])\\s+)(GK|CK)(?![])", "g", (m) => m[1] + (m[2] === "GK" ? "giữa kỳ" : "cuối kỳ"), " C| G"],
  ["K H", "(?<![])HK\\s?(?=I|1|2|3|này|hè)", "g", "học kỳ ", "HK"],
  ["V N 0", "(?<![])NV\\s?(?=\\d(?![]))", "g", "nguyện vọng ", "NV"],
  ["( B T", "\\(BT\\s*:?\\s*(?=[<>≤≥]?\\s?\\d)", "g", "(bình thường ", "("],
  ["B ", "(?<![])(?:BT\\s?(?=\\d)|((?:[Ll][Àà][Mm]|[Nn][Ộộ][Pp]|[Cc][Hh][Ữữ][Aa]|[Gg][Ii][Ảả][Ii])\\s+)BT(?![]))", "g", (m) => (m[1] || "") + "bài tập ", " BT|BT"],
  ["B T", "(?<![])BT(?=\\s+(?:về nhà|trang|số|nhóm|tự luyện|SGK|cuối|chương)(?![]))", "g", "bài tập", "BT"],
  ["M N", "(?<![])((?:[Tt][Rr][Ưư][Ờờ][Nn][Gg]|[Ll][Ớớ][Pp]|[Kk][Hh][Ốố][Ii]|[Cc][Ôô] [Gg][Ii][Áá][Oo]|[Nn][Gg][Àà][Nn][Hh]|[Bb][Ậậ][Cc]|[Cc][Ấấ][Pp]|[Gg][Vv])\\s+)MN(?![])", "g", "$1mầm non", "MN"],
  ["T VA", "(?<![])((?:[Mm][Ôô][Nn]|[Ss][Áá][Cc][Hh]|[Ss][Gg][Kk]|[Vv][Ởở]|[Bb][Àà][Ii]|[Đđ][Ii][Ểể][Mm]|[Cc][Ôô]|[Tt][Hh][Ầầ][Yy])\\s+)(T[VA])(?![])", "g", (m) => m[1] + (m[2] === "TV" ? "tiếng việt" : "tiếng anh"), "TA|TV"],
  ["H B", "(?<![])(?:((?:[Xx][Ii][Nn]|[Ss][Ăă][Nn]|[Nn][Hh][Ậậ][Nn]|[Gg][Ii][Àà][Nn][Hh]|[Cc][Ấấ][Pp]|[Ss][Uu][Ấấ][Tt]|[Qq][Uu][Ỹỹ]|[Đđ][Ưư][Ợợ][Cc])\\s+)HB(?![])|HB(?=\\s+(?:toàn phần|bán phần|du học|\\d+\\s?%)))", "g", (m) => (m[1] || "") + "học bổng", " HB|HB "],
  ["H B", "(?<![])((?:[Xx][Éé][Tt]|[Đđ][Ii][Ểể][Mm])\\s+)HB(?![])", "g", "$1học bạ", "HB"],
  ["T K", "(?<![])((?:[Đđ][Ii][Ểể][Mm])\\s+)TK(?![])", "g", "$1tổng kết", "iể"],
  ["T D", "(?<![])((?:[Tt][Ậậ][Pp]|[Mm][Ôô][Nn]|[Gg][Ii][Ờờ]|[Tt][Ii][Ếế][Tt]|[Hh][Ọọ][Cc])\\s+)TD(?![])", "g", "$1thể dục", " T"],
  ["T B C", "(?<![])TBC(?![])", "g", "trung bình chung", "BC"],
  ["S A", "(?<![])(?:SA(?=\\s+(?:thai|bụng|tim|tuyến|ổ bụng|vú|màu|đầu dò|[45]D|doppler)(?![]))|((?:[Đđ][Ii]|[Ll][Àà][Mm]|[Kk][Ếế][Tt] [Qq][Uu][Ảả]|[Pp][Hh][Òò][Nn][Gg]|[Pp][Hh][Ii][Ếế][Uu])\\s+)SA(?![]))", "g", (m) => (m[1] || "") + "siêu âm", " SA|SA "],
  ["G Đ", "(?<![])GĐ(?=\\s*(?:\\d|[IVX]+(?![])|đầu|cuối|sớm|muộn))", "g", "giai đoạn ", "GĐ"],
  ["K S", "(?<![])((?:[Uu][Ốố][Nn][Gg]|[Dd][Ùù][Nn][Gg]|[Tt][Ii][Êê][Mm]|[Tt][Hh][Uu][Ốố][Cc]|[Kk][Êê]|[Đđ][Ơơ][Nn]|[Ll][Ii][Ềề][Uu])\\s+)KS(?![])", "g", "$1kháng sinh", "KS"],
  ["T H A", "(?<![])THA(?=\\s+(?:độ|vô căn|thai kỳ|nguyên phát|thứ phát|kèm|\\d))", "g", "tăng huyết áp", "A "],
  ["T MBD", "(?<![])((?:[Tt](?:[Ii][Êê][Mm]|[Rr][Uu][Yy][Ềề][Nn]))\\s+)(T(?:M|B|DD))(?![])", "g", (m) => m[1] + ({ TM: "tĩnh mạch", TB: "bắp", TDD: "dưới da" })[m[2]], "TB|TD|TM"],
  ["T D", "(?<![])TDD(?![])", "g", "tiêm dưới da", "DD"],
  ["+- R h", "(?<![])Rh\\s?([+\\-])(?![])", "g", (m) => "Rh " + (m[1] === "+" ? "dương" : "âm"), "R"],
  ["+- ABO", "(?<![])(AB|[ABO])([+\\-])(?=[\\s,.;)/]|$)", "g", (m) => search(r("(?<![])máu(?![])", "gi"), m.input) ? `${_formula(m[1])} ${m[2] === "+" ? "cộng" : "trừ"}` : m[0], "+|-"],
  ["0 B S", "(?<![])BS(?=\\s*:?\\s*\\d{2}\\s?-?[A-ZĐ])", "g", "biển số", "BS"],
  ["T S", "(?<![])TS(?=\\s+(?:ngắn hạn|dài hạn|cố định|lưu động|đảm bảo|bảo đảm|ròng|thế chấp|chung|riêng)(?![]))", "g", "tài sản", "TS "],
  ["K H", "(%\\s+)KH(?=\\s*(?:[,.;)]|$|năm|quý|tháng|cả năm|đề ra|giao|được giao))|(?<![])((?:[Hh][Oo][Àà][Nn] [Tt][Hh][Àà][Nn][Hh]|[Vv][Ưư][Ợợ][Tt]|[Tt][Hh][Ee][Oo]|[Ll][Ậậ][Pp]|[Gg][Ii][Aa][Oo]|[Ss][Oo] [Vv][Ớớ][Ii])\\s+)KH(?![])(?!\\s?[&\\-])", "g", (m) => (m[1] || m[2]) + "kế hoạch", " KH"],
  ["L ", "(?<![])(?:((?:[Nn][Ộộ][Pp]|[Ll][Àà][Mm]|[Bb][Àà][Ii]|[Đđ][Ii][Ểể][Mm]|[Xx][Oo][Nn][Gg]|[Cc][Hh][Ấấ][Mm]|[Dd][Ee][Aa][Dd][Ll][Ii][Nn][Ee]|[Hh][Ỏỏ][Ii])\\s+)BTL(?![])|BTL(?=\\s+(?:môn|nhóm|cuối|giữa|nộp|này)(?![])))", "g", (m) => (m[1] || "") + "bài tập lớn", " BT|BTL"],
  ["P ", "(?<![])(?:((?:[Nn][Ợợ]|[Đđ][Óó][Nn][Gg]|[Nn][Ộộ][Pp]|[Mm][Ii][Ễễ][Nn]|[Gg][Ii][Ảả][Mm]|[Tt][Hh][Uu]|[Tt][Ăă][Nn][Gg]|[Hh][Oo][Àà][Nn]|[Tt][Ii][Ềề][Nn])\\s+)HP(?![])|HP(?=\\s+(?:kỳ|học kỳ|HK|năm học|tháng)(?![])))", "g", (m) => (m[1] || "") + "học phí", " HP|HP "],
  ["P H", "(?<![])((?:[Ởở]|[Vv][Ềề]|[Tt][Ạạ][Ii]|[Tt][Ừừ]|[Đđ][Ii]|[Rr][Aa]|[Tt][Hh][Àà][Nn][Hh] [Pp][Hh][Ốố])\\s+)HP(?![])", "g", "$1hải phòng", " HP"],
  ["C T 0", "(\\d)\\s?TC(?![])", "g", "$1 tín chỉ", "TC"],
  ["H C", "(?<![])((?:[Gg][Ii][Ờờ]|[Nn][Gg][Àà][Yy]|[Cc][Aa])\\s+)HC(?![])", "g", "$1hành chính", " HC"],
  ["P ", "(?<![])(?:((?:[Đđ][Ii]|[Bb][Uu][Ổổ][Ii]|[Ll][Ịị][Cc][Hh]|[Mm][Ờờ][Ii]|[Vv][Òò][Nn][Gg]|[Qq][Uu][Aa]|[Đđ][Ậậ][Uu]|[Rr][Ớớ][Tt]|[Tt][Rr][Ưư][Ợợ][Tt]|[Hh][Ẹẹ][Nn]|[Kk][Ếế][Tt] [Qq][Uu][Ảả])\\s+)PV(?![])|PV(?=\\s+(?:xong|online|lúc|vòng|trực tiếp|tại|ngay|ngày)(?![])))", "g", (m) => (m[1] || "") + "phỏng vấn", " PV|PV "],
  [" Ss", "(?<![])(?:((?:nộp|gửi|làm|duyệt|bộ|hoàn thiện|chuẩn bị|bổ sung|cầm|mang)\\s+)hs(?![])|hs(?=\\s+(?:photo|gồm|xin|vay|giấy|công chứng|đầy đủ|scan|gốc|online)(?![])))", "gi", (m) => (m[1] || "") + "hồ sơ", " hs|hs "],
  ["P B", "(?<![])((?:[Cc][Áá][Cc]|[Tt][Rr][Ưư][Ởở][Nn][Gg]|[Tt][Ừừ][Nn][Gg]|[Tt][Oo][Àà][Nn]|[Mm][Ỗỗ][Ii]|[Pp][Hh][Ụụ] [Tt][Rr][Áá][Cc][Hh])\\s+)BP(?![])", "g", "$1bộ phận", "BP"],
  ["A ", "(?<![])(?:CA(?=\\s+(?:phường|quận|huyện|xã|tỉnh|TP|thành phố|thị xã|thị trấn|địa phương|viên|[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]))|((?:[Pp][Hh][Íí][Aa]|[Bb][Êê][Nn]|[Bb][Áá][Oo]|[Cc][Ơơ] [Qq][Uu][Aa][Nn]|[Tt][Rr][Ụụ] [Ss][Ởở]|[Đđ][Ồồ][Nn])\\s+)CA(?![]))", "g", (m) => (m[1] || "") + "công an", " CA|CA "],
  ["G Đ ẢảẸẹỖỗỘộỜờ", "(?<![])((?:[Hh][Ộộ]|[Cc][Ảả]|[Mm][Ỗỗ][Ii]|[Bb][Ốố] [Mm][Ẹẹ]|[Nn][Gg][Ưư][Ờờ][Ii] [Tt][Rr][Oo][Nn][Gg])\\s+)GĐ(?![])", "g", "$1gia đình", " G"],
  [" Kk", "(?<![])(?:k[vV](?![])(?=\\s+[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])|K[vV](?![])(?=\\s+(?:[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]|trung tâm|nội thành|ngoại thành|phía|miền)))", "g", "khu vực", "KV |Kv |kV |kv "],
  ["K V 123", "(?<![])KV\\s?([123])(-?NT)?(?![])", "g", (m) => `khu vực ${m[1]}` + (m[2] ? " nông thôn" : ""), "0"],
  ["X B", "(?<![])BX(?=\\s+[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])", "g", "bến xe", "BX"],
  ["B C", "(?<![])BC(?=\\s+[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])", "g", (m) => search(r("bưu|kiện|đơn|giao hàng|shipper|post|GHN|GHTK", "gi"), m.input) ? "bưu cục" : m[0], "BC"],
  ["W C", "(?<![])WC(?![])", "g", "nhà vệ sinh", "C"],
  ["Đ H ,", "(?<![])ĐH(?=\\s*,\\s*(?:NL|MG|TL|WC|nóng lạnh|máy giặt|tủ lạnh|giường|quạt))", "g", "điều hoà", ","],
  ["L N ÁÌÒÓáìòóỀềỦủ", "(?<![])((?:[Bb][Ìì][Nn][Hh]|[Mm][Áá][Yy]|[Đđ][Ii][Ềề][Uu] [Hh][Oo][Àà],|[Đđ][Ii][Ềề][Uu] [Hh][Òò][Aa],|[Cc][Óó]|[Đđ][Ủủ])\\s+)NL(?![])", "g", "$1nóng lạnh", "NL"],
  ["G M ,ÒÓòóỀềỦủ", "(?<![])((?:[Cc][Óó]|[Đđ][Ủủ]|[Đđ][Ii][Ềề][Uu] [Hh][Oo][Àà],|[Đđ][Ii][Ềề][Uu] [Hh][Òò][Aa],|[Nn][Ll],|[Nn][Óó][Nn][Gg] [Ll][Ạạ][Nn][Hh],|[Tt][Ll],|[Tt][Ủủ] [Ll][Ạạ][Nn][Hh],)\\s+)MG(?![])(?!\\s?\\d)", "g", "$1máy giặt", " M"],
  ["G ", "(?<![])(?:((?:[Pp][Hh][Íí]|[Hh][Oo][Aa] [Hh][Ồồ][Nn][Gg]|[Mm][Ii][Ễễ][Nn])\\s+)MG(?![])|((?:[Cc][Hh][Oo]|[Qq][Uu][Aa]|[Kk][Hh][Ôô][Nn][Gg]|[Kk][Oo]|[Bb][Êê][Nn]|[Ll][Àà][Mm]|[Nn][Gg][Hh][Ềề])\\s+)MG(?![])(?!\\s?\\d)|MG(?=\\s+(?:miễn|nhà|đất|bđs|BĐS)(?![])))", "g", (m) => (m[1] || m[2] || "") + "môi giới", " MG|MG "],
  ["G M", "(?<!\\d)(?<!\\d )(?<![])MG(?![])", "g", "M G", "MG"],
  ["L ", "(?<![])(?:((?:MG|máy giặt|NL|nóng lạnh),\\s+)TL(?![])|TL(?=\\s*,\\s*(?:MG|NL|ĐH|máy giặt|giường|tủ|bếp|nóng lạnh|điều h)))", "g", (m) => (m[1] || "") + "tủ lạnh", " TL|TL"],
  ["L N", "(\\d)\\s?NL(?![])", "g", "$1 người lớn", "NL"],
  ["E", "(\\d)\\s?TE(?![])|(?<![])TE(?=\\s+(?:dưới|trên|từ|cao|miễn|\\d))", "g", (m) => (m[1] ? `${m[1]} ` : "") + "trẻ em", "TE|TE "],
  ["Eẻ L N", "(?<![])NL(?=\\s*[/,&+\\-]\\s*(?:trẻ em|TE))", "g", "người lớn", "L"],
  ["(L ", "(?<![])((?:[Cc][Òò][Nn]|[Cc][Óó]|[Gg][Ii][Áá]|[Đđ][Ưư][Ợợ][Cc])\\s+)TL(?![])(?!\\s?\\d)|((?:tỷ|tỉ|triệu|tr|\\dk|đồng|rưỡi)\\s+)TL(?![])|\\(TL\\)|(?<![])TL(?=\\s+(?:mạnh|cho|trực tiếp|thêm|nhẹ|chính chủ)(?![]))", "g", (m) => (m[1] || m[2] || "") + "thương lượng", " TL|(TL|TL "],
  ["0 M T", "(\\d)\\s?MT(?![])", "g", "$1 mặt tiền", "MT"],
  ["0 T", "(?<![])((?:[Nn][Hh][Àà]|[Cc][Aa][Oo]|[Xx][Ââ][Yy]|[Gg][Ồồ][Mm])\\s+)(\\d{1,2})T(?![])", "g", "$1$2 tầng", "0T"],
  ["0", "(?<![])((?:[Cc][Hh][Uu][Yy][Ếế][Nn]|[Cc][Hh][Uu][Yy][Ếế][Nn] [Bb][Aa][Yy]|[Ss][Ốố] [Hh][Ii][Ệệ][Uu]|[Ff][Ll][Ii][Gg][Hh][Tt])\\s+)([A-Z]{2})\\s?(\\d{2,4})(?![])", "g", (m) => m[1] + _formula(m[2]) + " " + _spell(m[3]), "A 0|A0|B 0|B0|C 0|C0|D 0|D0|E 0|E0|F 0|F0|G 0|G0|H 0|H0|I 0|I0|J 0|J0|K 0|K0|L 0|L0|M 0|M0|N 0|N0|O 0|O0|P 0|P0|Q 0|Q0|R 0|R0|S 0|S0|T 0|T0|U 0|U0|V 0|V0|W 0|W0|X 0|X0|Y 0|Y0|Z 0|Z0"],
  ["", "(?:hh(?=\\s+\\d|\\s*:)|((?:có|hưởng|trả|chia|nhận|lương|\\+)\\s+)hh(?![]))", "g", (m) => (m[1] || "") + "hoa hồng", " hh|hh"],
  ["% H", "(?<![])HH(?=\\s+\\d+\\s?%)", "g", "hoa hồng", "H "],
  ["B H", "(?<![])((?:[Pp][Hh][Íí]|[Mm][Uu][Aa]|[Đđ][Óó][Nn][Gg]|[Gg][Óó][Ii]|[Tt][Ii][Ềề][Nn]|[Cc][Ôô][Nn][Gg] [Tt][Yy]|[Cc][Tt][Yy]|[Đđ][Ạạ][Ii] [Ll][Ýý]|[Hh][Ợợ][Pp] [Đđ][Ồồ][Nn][Gg]|[Hh][Đđ])\\s+)BH(?![])", "g", "$1bảo hiểm", "cty|côn|gói|hđ|hợp|mua|phí|tiề|đón|đại"],
  ["P ", "(?<![])(?:((?:[Đđ][Ộộ]|[Cc][Hh][Ỉỉ] [Ss][Ốố]|[Nn][Ồồ][Nn][Gg] [Đđ][Ộộ])\\s+)PH(?![])|PH(?=\\s*[=<>:]?\\s*\\d))", "g", (m) => (m[1] || "") + "pê hát", " PH|PH"],
  [" k ÓóĂăƯưẦầỀề", "(?<![])((?:[Cc][Óó]|[Cc][Ầầ][Nn]|[Nn][Ăă][Mm]|[Nn][Hh][Ii][Ềề][Uu]|[Cc][Hh][Ưư][Aa])\\s+)kn(?![])", "g", "$1kinh nghiệm", "kn"],
  [" l", "(?<![])lg(?=\\s+(?:net|gross|tháng|cứng|cơ bản|thưởng|\\d))", "g", "lương", "lg"],
  ["B Ểể ", "(?<![])((?:[Đđ][Ii][Ểể][Mm])\\s+)TB(?![])", "g", "$1trung bình", " "],
  [": B T", "(?<![])TB(?=\\s*:)", "g", "thông báo", ":"],
  [" C T", "(?<![])CT(?=\\s+(?:UBND|HĐND|HĐQT|nước|tỉnh|xã|phường|huyện)(?![]))", "g", "chủ tịch", "CT"],
  [" C T", "(?<![])CT(?=\\s+(?:TNHH|CP|cổ phần)(?![]))", "g", "công ty", "CT"],
  ["M T ÀàẤấẶặ", "(?<![])((?:[Mm][Ặặ][Tt]|[Nn][Hh][Àà]|[Đđ][Ấấ][Tt])\\s+)MT(?![])", "g", "$1mặt tiền", "MT"],
  ["K T", "(?<![])KTT(?=\\s+[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])", "g", "khu tập thể", "TT"],
  [" C", "(?<![])(?:CC(?=\\s+[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])|((?:[Cc][Ăă][Nn] [Hh][Ộộ]|[Nn][Hh][Àà])\\s+)CC(?![]))", "g", (m) => (m[1] || "") + "chung cư", " CC|CC "],
  ["V H", "(?<![])HV(?=\\s+[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])", "g", "học viện", "HV"],
  ["L S", "(?<![])LS(?=\\s+(?:\\d|vay|tiết kiệm|huy động|cho vay|ngân hàng))", "g", "lãi suất", "LS"],
  ["D S", "(?<![])DS(?=\\s+(?:lớp|thí sinh|học sinh|khách|nhân viên|trúng|những|các))", "g", "danh sách", "DS"],
  ["A H T", "(?<![])((?:[Bb][Ệệ][Nn][Hh]|[Đđ][Ii][Ềề][Uu] [Tt][Rr][Ịị]|[Mm][Ắắ][Cc]|[Bb][Nn]|[Bb][Ịị])\\s+)THA(?![])", "g", "$1tăng huyết áp", "HA"],
  ["V B T", "(?<![])BTV(?=\\s+(?:Tỉnh|Thành|Huyện|Đảng|Quận|Đoàn))", "g", "ban thường vụ", " "],
  ["P ", "(?<![])(?:(\\d+)\\s?(?:CP|cp)(?![])|CP(?=\\s+(?:của|tăng|giảm|FPT|[A-Z]{3}(?![]))))", "g", (m) => (m[1] ? `${m[1]} ` : "") + "cổ phiếu", "CP|CP |cp"],
  ["K M", "(?<!\\d)(?<!\\d\\s)(?<![])KM(?![])(?!\\s*\\d+(?![\\d.,]*\\s?%))", "g", "khuyến mãi", "KM"],
  ["Kk 0", "(?<![/])[Kk][mM](?:\\s(?=\\d)|(?=\\d\\d|[014-9]))", "g", "ki lô mét ", "KM|Km|kM|km"],
  [" k", "(?<![])[Cc]k(?=\\s+(?:r|rồi|cho|qua|trước|nhé|nha|vào|liền|ngay|đủ|tiền|cọc|phí|ship|hết|lại|thiếu|dư|nhầm|xong|\\d))", "g", "chuyển khoản", "Ck|ck"],
  [" k", "(?<![])((?:[Đđ][Ãã]|[Đđ][Ểể]|[Bb][Ấấ][Mm]|[Ss][Ẽẽ]|[Cc][Hh][Ưư][Aa]|[Nn][Hh][Ậậ][Nn]|[Vv][Ừừ][Aa]|[Cc][Ầầ][Nn]|[Ee][Mm]|[Cc][Hh][Ịị]|[Aa][Nn][Hh]|[Mm][Ìì][Nn][Hh])\\s+)ck(?![])", "g", "$1chuyển khoản", "ck"],
  [" b ẾếỚớ", "(?<![])((?:[Đđ][Ếế][Nn]|[Tt][Ớớ][Ii])\\s+)bh(?![])", "g", "$1bao giờ", "bh"],
  ["D S", "(?<![])SD(?=\\s+(?:TK|tài khoản)(?![])|\\s*:\\s*[\\-+]?\\d|\\s+[\\-+]?\\d+(?:[.,]\\d+)*\\s?(?:VND|VNĐ|đ|đồng|USD)(?![]))", "g", "số dư", "SD"],
  ["-", "(?<![)\\-])-(?=\\d+(?:[.,]\\d+)*\\s?(?:VND|VNĐ|vnd|vnđ|đ|đồng|USD)(?![]))", "g", "trừ ", "USD|VND|VNĐ|vnd|vnđ|đ|đồn"],
  [": D N", "(?<![])ND(?=\\s*:)", "g", "nội dung", ":"],
  ["D T ", "(?<![])DT(?=\\s*:?\\s*\\d[\\d.,]*\\s?(?:[x×*]\\s?\\d[\\d.,]*\\s?)?(?:m|ha|km|cm)|\\s+(?:đất|sàn|sử dụng|xây dựng|nhà|sân|căn hộ)(?![]))", "g", "diện tích", "DT"],
  ["D T", "(?<![])DT(?=\\s*:?\\s*(?:đạt|tăng|giảm|quý|thuần|năm|tháng|\\d[\\d.,]*\\s?(?:tỷ|tỉ|triệu|tr|nghìn))(?![]))", "g", "doanh thu", "DT"],
  ["M T ", "(?<![])MT(?=\\s*:?\\s*\\d+(?:[.,]\\d+)?\\s?m(?![])|\\s+(?:đường|phố|rộng|hẻm|kinh doanh|quốc lộ|QL|tỉnh lộ|chợ)(?![]))", "g", "mặt tiền", "MT"],
  ["% K C", "(?<![])CK(?=\\s+\\d+\\s?%\\s*(?:khi|trước|sau|tiền|cọc|qua))", "g", "chuyển khoản", " "],
  ["% K C", "(?<![])CK(?=\\s+\\d+\\s?%)", "g", "chiết khấu", " "],
  ["A /", "(?<![])(?:HA(?=[^.;!?\\n]{0,30}\\d{2,3}\\/\\d{2,3}(?![])|\\s+(?:cao|thấp|tăng|tụt|ổn định|tối đa|tối thiểu|tâm)(?![]))|((?:[Đđ][Oo]|[Tt][Ụụ][Tt]|[Tt][Hh][Uu][Ốố][Cc]|[Cc][Hh][Ỉỉ] [Ss][Ốố]|[Tt][Hh][Ee][Oo] [Dd][Õõ][Ii])\\s+)HA(?![]))", "g", (m) => (m[1] || "") + "huyết áp", " HA|00/|cao|thấ|tâm|tăn|tối|tụt|ổn "],
  ["/ p l", "(\\d)\\s?l\\/p(?![])", "g", "$1 lần một phút", "/p"],
  ["P N", "(\\d)\\s?PN(?![])", "g", "$1 phòng ngủ", "PN"],
  ["W C", "(\\d)\\s?WC(?![])", "g", "$1 nhà vệ sinh", "0"],
  ["ZzỠỡ LMSX ", "(?<![])((?:[Ss][Ii][Zz][Ee]|[Ss][Zz]|[Cc][Ỡỡ])\\s*:?\\s+)((?:XS|S|M|L|X{1,3}L|[2-5]XL)(?:\\s?[\\-–/,]\\s?(?:XS|S|M|L|X{1,3}L|[2-5]XL))+)(?![])", "g", _sizes, " "],
  ["ZzỠỡ ", "(?<![])((?:[Ss][Ii][Zz][Ee]|[Ss][Zz]|[Cc][Ỡỡ])\\s+)((?:[Xx][Ss]|[Ss]|[Mm]|[Ll]|[Xx]{1,3}[Ll]))(?![])(?!\\s*=)", "g", (m) => `${m[1]}<en>${[...[...m[2].toLowerCase()]].join(" ")}</en>`, "l|m|s"],
  ["X L 2345", "(?<![])([2-5])XL(?![])", "g", "$1 <en>x l</en>", "0X"],
  ["34 Pp", "(?<![])MP(?=[34](?![]))", "gi", "<en>m p</en> ", "mp"],
  ["2 BCGOP", "(?<![])([BCDOPG])2([BCOPG])(?![])", "g", (m) => `<en>${m[1].toLowerCase()} two ${m[2].toLowerCase()}</en>`, "B0|C0|D0|G0|O0|P0"],
  [" T ekqsơằếềốớủ", "(?<![])TT(?=\\s+(?:tiền|hoá đơn|hóa đơn|trước|sau|đủ|khi|qua|bằng|online|nốt|hết)(?![]))", "g", "thanh toán", "TT"],
  ["T 0 EeẠạỦủ", "(?<![])((?:[Tt][Hh][Ee][Oo]|[Tt][Ạạ][Ii]|[Cc][Ủủ][Aa])\\s+)TT(?=\\s+(?:số\\s+)?\\d)", "g", "$1thông tư", "T "],
  ["Đ T (+0:", "(?<![])ĐT(?=\\s*:|\\s*[\\d(+])", "g", "điện thoại", "ĐT"],
  ["Đ T ", "(?<![])ĐT(?=\\s+(?:[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]|nam(?![])|nữ(?![])|quốc gia|bóng|futsal|trẻ))", "g", "đội tuyển", "T "],
  ["/", "(?<![/\\-])([A-ZĐ]{2,6})\\/(?=[A-ZĐ][A-Za-zĐđ0-9]+(?![/\\-]))", "g", "$1, ", "/A|/B|/C|/D|/E|/F|/G|/H|/I|/J|/K|/L|/M|/N|/O|/P|/Q|/R|/S|/T|/U|/V|/W|/X|/Y|/Z|/Đ"],
  ["", "(?<![/&\\-])(CHXHCNVN|ĐHKHXHNV|BNNPTNT|BLĐTBXH|VKSNDTC|GCNQSDĐ|UBMTTQ|UBTVQH|LĐTBXH|NNPTNT|TANDTC|TANDCC|QĐNDVN|LLVTND|BLTTHS|BLTTDS|TTATGT|ATVSLĐ|CBCCVC|CNVCLĐ|CHXHCN|VNDCCH|QLVNCH|CHDCND|CSQLHC|GHPGVN|NHCSXH|UBCKNN|CPQLDN|TNTHPT|THPTQG|PTDTNT|ĐHQGHN|ĐHKHTN|ĐHKTQD|KHXHNV|ĐHSPHN|ĐHBKHN|ĐHSPKT|VSATTP|ATVSTP|BSCKII|BQLDA|BGDĐT|BKHCN|BKHĐT|BTNMT|BGTVT|BTTTT|VKSND|THADS|BCHQS|CMTND|NSDLĐ|HLHPN|KHHGĐ|ĐCSVN|ĐCSTQ|ĐBSCL|PVHCC|UVBCT|BNNMT|SNNMT|TTXVN|DNNVV|DNVVN|ĐHĐCĐ|CBCNV|TBMMN|BSCKI|BSCK2|BSCK1|UBND|HĐND|MTTQ|ĐBQH|VPQH|VPCP|TTCP|HĐBT|GTVT|GDĐT|TNMT|KHCN|KHĐT|TTTT|TBXH|VHTT|VHXH|TAND|CQĐT|CSĐT|CSHS|CSGT|CSCĐ|CSKV|CSND|CAND|CATP|ANTT|ANQP|QPAN|ANTQ|PCCC|CNCH|PCTT|TKCN|QĐND|BĐBP|LLVT|DQTV|NVQS|TQLC|BLHS|BLDS|BLLĐ|ATGT|TNGT|TNLĐ|ATLĐ|GPLX|GPMB|TTHC|CCHC|CCCD|CMND|HKTT|ĐKKD|ĐKKH|GPXD|GPKD|QSDĐ|NSNN|KBNN|QLNN|CBCC|CCVC|CNVC|BHXH|BHYT|BHTN|ASXH|BTXH|BHLĐ|HĐLĐ|XKLĐ|LĐLĐ|CĐCS|ĐVTN|TNCS|TNTP|TNXP|LHPN|XĐGN|MTQG|KTXH|XHCN|CNXH|CNTB|VNCH|CHND|CHLB|HĐBA|BRVT|ĐBSH|KTTV|BĐKH|ATTT|TTXH|QLHC|TNHS|KNTC|PCTN|PCTP|PCLB|CBCS|ANCT|UBKT|TGTW|VPĐK|VPĐD|KTNN|NNMT|ĐTNN|GTCC|BVTV|TNHH|CTCP|TMCP|DNTN|DNNN|PTGĐ|HĐQT|HĐTV|ĐHCĐ|VCSH|TSCĐ|TSĐB|TSBĐ|BCTC|KQKD|SVCK|SXKD|KDTM|LNST|LNTT|GTGT|TNCN|TNDN|TTĐB|GTGC|HĐĐT|HĐMB|HĐKT|BBNT|BBBG|KHDN|CSKH|ĐVVC|CBNV|NVBH|NVKD|NVVP|HCNS|SPDV|CTKM|CCDC|NHNN|NHTM|NHTW|TCTD|TMĐT|TMDV|TTTM|QLTT|QLDA|TTCK|CTCK|TPDN|SHTT|VLXD|MBKD|VNXK|LĐPT|CSVC|HĐTD|MSDN|NSLĐ|KPCĐ|HHDV|NLMT|TSLĐ|CPSX|CPBH|GVHB|KCNC|KĐTM|CHCC|CHDV|NOXH|NƠXH|SHCC|SĐCC|DTSD|ĐTDĐ|HDSD|TCVN|QCVN|THPT|THCS|PTTH|PTCS|PTDT|GDTX|GDNN|GDPT|GDCD|GDTC|GDQP|ĐHQG|ĐHBK|ĐHSP|KHTN|KHXH|HSSV|GVCN|GVBM|CBGV|PHHS|CMHS|BTVN|ĐTBC|ĐGNL|ĐGTD|NCKH|KHKT|CNTT|TTNT|QTKD|TCNH|CSDL|MSSV|GVHD|ĐATN|KLTN|CTĐT|GDMN|ĐHNT|ĐHYD|PTHH|ĐKTC|ĐPCM|ĐKXĐ|ƯCLN|BCNN|BVĐK|TTYT|PKĐK|ATTP|TPCN|HSCC|HSTC|PHCN|YHCT|NMCT|YTDP|CSSK|KQXN|CĐHA|CTCH|NVYT|TVĐĐ|SKSS|ĐTQG|LĐBĐ|ĐKVĐ|VĐQG|VĐTG|TDTT|HAGL|SLNA|CAHN|LMHT|KTTT|TSKH|CKII|BSNT|NSND|NSƯT|NGND|NGƯT|TTND|TTƯT|TTg|TBT|BCH|BCĐ|BTC|BGK|BQL|BĐH|BGĐ|BLĐ|BCA|BQP|BYT|BNG|VKS|BTL|KSV|ĐTV|TĐC|DVC|CMT|GKS|GCN|NLĐ|ĐTN|CCB|NCT|NKT|NTM|TDP|ĐCS|LHQ|ĐSQ|LSQ|TCN|SCN|HCM|CĐS|HCC|BCT|BBT|HTX|TCT|TGĐ|PGĐ|PCT|VĐL|XNK|DTT|MST|NCC|NPP|NTD|CTV|CNV|GDV|KTT|SLL|ĐVT|STT|NVL|PGD|CĐT|NĐT|CCQ|CPH|BĐS|LCB|NNT|TTS|KCN|KCX|KKT|CCN|KĐT|KDC|SHR|HXH|STK|SĐT|BKS|HSD|NSX|NDT|HSG|NCS|BGH|PHT|SGK|SGV|SBT|ĐTB|KTX|SBD|HĐH|TYT|KCB|SXH|TMH|RHM|ĐTĐ|VĐV|CĐV|CLB|VCK|HCV|HCB|HCĐ|BXH|SVĐ|NXB|BTV|KTV|MXH|CĐM|BLV|VQG|PIN|PGS|ThS|Ths|NCS|CKI|CK2|CK1|KTS|HLV|QH|TƯ|TW|NQ|NĐ|QĐ|VN|HN|SG|TP|CP|DN|GĐ|KD|SX|XK|NK|LN|NV|DV|SL|ĐG|VP|NH|XD|TK|MK|ĐH|CĐ|HS|SV|HV|GV|BV|PK|XN|BK|PV|QC|VD|OK|CK|KH|SP|HĐ|GD|ĐK|BN|TT|TH|BH|KS|LH|KQ|KN|PH|GS|TS|BS|Bs|LS|KS)(?!\\s?&|[/\\-])", "g", _abbreviation, "A|B|C|D|G|H|K|L|M|N|O|P|Q|R|S|T|U|V|X|Y|Đ|Ư"],
  ["0 NSV", "(\\d)(TCN|SCN|NV|HS|SV|CTV|VĐV|HCV|HCB|HCĐ)(?![/&\\-])", "g", (m) => `${m[1]} ${_ABBREVIATIONS[m[2]]}`, "0C|0H|0N|0S|0T|0V"],
  ["", "(?<![/&.\\-])(hđnd|mttq|đbqh|vpqh|vpcp|ttcp|tbt|bch|bcđ|btc|bgk|bql|bđh|bgđ|blđ|hđbt|bqp|bng|bgdđt|bkhcn|bkhđt|btnmt|bnnptnt|bgtvt|blđtbxh|btttt|gtvt|gdđt|tnmt|khcn|khđt|lđtbxh|nnptnt|tttt|tbxh|vhtt|vhxh|vks|vksnd|vksndtc|cqđt|csđt|cshs|csgt|cscđ|cskv|csnd|pccc|cnch|pctt|tkcn|qđnd|qđndvn|bđbp|btl|bchqs|llvt|llvtnd|dqtv|nvqs|tqlc|blhs|bltths|blds|blttds|bllđ|ksv|đtv|tngt|tnlđ|gplx|gpmb|tđc|tthc|cchc|dvc|cccd|cmnd|cmtnd|hktt|gks|đkkd|đkkh|gpxd|gpkd|gcn|gcnqsdđ|qsdđ|nsnn|kbnn|qlnn|cbcc|cbccvc|ccvc|cnvc|cnvclđ|bhxh|bhtn|btxh|nlđ|nsdlđ|bhlđ|hđlđ|xklđ|lđlđ|cđcs|đtn|đvtn|tncs|tntp|tnxp|lhpn|hlhpn|ccb|nct|nkt|khhgđ|xđgn|mtqg|ktxh|tdp|đcsvn|đcs|chxhcn|chxhcnvn|xhcn|cnxh|cntb|vndcch|vnch|qlvnch|chdcnd|chnd|chlb|đcstq|lhq|đsq|lsq|tcn|scn|hcm|brvt|đbscl|đbsh|kttv|bđkh|cđs|ttxh|qlhc|csqlhc|tnhs|kntc|pctn|pctp|pclb|hcc|pvhcc|cbcs|bct|bbt|tgtw|vpđk|vpđd|ktnn|nnmt|bnnmt|snnmt|đtnn|gtcc|bvtv|ghpgvn|ttxvn|tnhh|ctcp|tmcp|dntn|dnnn|dnnvv|dnvvn|htx|tct|tgđ|ptgđ|pgđ|pct|hđqt|hđtv|đhđcđ|đhcđ|vđl|vcsh|tscđ|tsđb|tsbđ|bctc|kqkd|svck|sxkd|xnk|kdtm|lnst|lntt|gtgt|tncn|tndn|ttđb|gtgc|mst|hđđt|hđmb|hđkt|bbnt|bbbg|ncc|npp|khdn|cskh|ntd|đvvc|ctv|cnv|cbnv|cbcnv|nvbh|nvkd|nvvp|gdv|hcns|ktt|spdv|sll|đvt|stt|ctkm|nvl|ccdc|pgd|nhnn|nhtm|nhtw|nhcsxh|tctd|tmđt|tmdv|tttm|qltt|cđt|nđt|ttck|ctck|tpdn|ccq|cph|shtt|bđs|vlxd|mbkd|vnxk|lđpt|lcb|nnt|csvc|hđtd|msdn|nslđ|kpcđ|hhdv|nlmt|tslđ|cpsx|cpbh|cpqldn|gvhb|tts|kcn|kcx|kcnc|kkt|ccn|kđt|kđtm|kdc|chcc|chdv|shr|shcc|sđcc|dtsd|hxh|stk|sđt|đtdđ|bks|hsd|nsx|hdsd|ndt|tcvn|qcvn|thpt|thcs|thptqg|ptth|ptcs|ptdt|ptdtnt|gdtx|gdnn|gdpt|gdcd|gdtc|gdqp|đhqg|đhqghn|đhbk|đhsp|đhkhtn|đhktqd|khtn|khxh|khxhnv|hssv|hsg|ncs|gvcn|gvbm|cbgv|bgh|pht|phhs|cmhs|btvn|sgk|sgv|sbt|đtb|đtbc|đgnl|đgtd|ktx|nckh|khkt|cntt|ttnt|qtkd|tcnh|sbd|csdl|hđh|mssv|gvhd|kltn|ctđt|gdmn|đhsphn|đhbkhn|đhkhxhnv|đhnt|đhspkt|pthh|đktc|đpcm|đkxđ|bcnn|bvđk|pkđk|kcb|tpcn|sxh|tmh|rhm|hscc|hstc|phcn|đtđ|tbmmn|nmct|cssk|kqxn|ctch|tvđđ|skss|vđv|cđv|clb|đtqg|hcv|hcb|hcđ|lđbđ|bxh|svđ|đkvđ|vđqg|vđtg|tdtt|nxb|btv|ktv|mxh|cđm|blv|lmht|vqg|kttt)(?!\\s?&|[/\\-]|\\.[])", "g", _abbreviation, "b|c|d|g|h|k|l|m|n|p|q|r|s|t|v|x|đ"],
  ["V DĐ N", "(?<![])(\\d{1,4})\\s?VN[ĐD](?![])", "g", "$1 việt nam đồng", "VN"],
  ["V Đ N", "(?<![])VNĐ(?![])", "g", "việt nam đồng", "NĐ"],
  ["0", "(?<![])([A-Z]{3,6})(\\d{1,16})(K?)(?![])", "g", _code, "A0|B0|C0|D0|E0|F0|G0|H0|I0|J0|K0|L0|M0|N0|O0|P0|Q0|R0|S0|T0|U0|V0|W0|X0|Y0|Z0"],
  [" AEFIJORUWXYZ", "(?<![])(?:SALE|FLASH|HOT|NEW|FREE|SHIP|DEAL|SHOP|SIZE|STYLE|BLACK|WHITE|LIVE|TOP|BIG|MINI|MAX|PRO|PLUS|ULTRA|OFF|CLICK|CHECK|LINK|TREND|FULL|BOX|BEST|GIFT|CARD|CASH|BANK|TEAM|YEAR|NOTE|TOUR|CAFE|MILK|TEA|FAST|FOOD|MEGA|CLUB|SHOW|NIGHT|GAME|PLAY|WIN|START|STOP|OPEN|THANK|THANKS|YOU|LOVE|BABY|KIDS|GOLD|HOME|CITY|PARK|SKY|STAR|LAND|SOFT|DATA|WEB|APP|CODE|BETA|DEMO|TEST|DRAFT|STEP|TIPS|HACK|NEWS|GIRL|BOY|FAN|IDOL|ROOT|VISA|GRAB|SONY|SAMSUNG|PATH|SMART|WORLD|NEXT|SET|PACK|SPORT|STREET|LIGHT|DARK|MODE|MENU|SIGN|LOGIN|START|END|HELP|INFO|BRAND|FASHION|BEAUTY|SKIN|CARE|MASK|CREAM|LOOK|COOL|NICE|GOOD|FRESH|CLEAN|HAIR|NAIL|BODY|FACE|FORM|SLIM|JEAN|JEANS|SHIRT|DRESS|SHOES|BAG|TEE|POLO|HOODIE|JACKET|SHORT|TOY|LEGO|BOOK|PEN|FILM|MOVIE|ZOOM|SLIDE|FILE|SCAN|PRINT|COPY|POST|STORY|REEL|SHARE|LIKE|FOLLOW|COMMENT|CHAT|CALL|INBOX|DIRECT|STOCK|SOLD|OUT|READY|AUTH|REAL|FAKE|SECOND|HAND|LIKENEW|PASS|TRADE|COIN|TOKEN|HOLD|LONG|SELL|BUY|IMAX)(?![])", "g", (m) => m[0].toLowerCase(), "A|B|D|E|F|G|H|I|K|L|M|N|O|P|R|S|T|U|W|X|Y"],
  ["", "(?<![])[A-Z]{5,}(?![])", "g", _capitals, "A|B|C|D|E|F|G|H|I|J|K|L|M|N|O|P|Q|R|S|T|U|V|W|X|Y|Z"],
  ["", "(?<![])(?:([Uu][Pp]|[Hh][Oo][Ww]|[Cc][Hh][Ee][Cc][Kk]|[Ll][Oo][Gg]|[Ss][Ii][Gg][Nn]|[Mm][Aa][Dd][Ee])[ \\-]([Tt][Oo]|[Ii][Nn]|[Oo][Uu][Tt]|[Uu][Pp]))(?![])", "g", (m) => has(_ENGLISH_PAIRS, m[0].toLowerCase().replaceAll("-", " ")) ? `<en>${m[0].replaceAll("-", " ")}</en>` : m[0], "che|how|log|mad|sig|up"],
  [" Kk", "(?<![])(?:ko|k0|hok)(?![])", "gi", "không", "hok|k0|ko"],
  [" p k", "(?<![.,/\\-])k(?:g||hông) p(?=\\s+[a-zà-ỹđ])", "g", "không phải", " p "],
  ["K ", "(?:^|(?<=[.!?…] ))K(?=\\s+(?:biết|bt|có|được|đc|phải|thể|cần|muốn|thích|hiểu|rõ|nên|sao|ai|gì|đâu)(?![]))", "g", "không", "K "],
  [" k", "(?<![.,\\-])(?<!\\d )(?<!của )(?<!số )(?<!trị )(?<!biến )(?<!theo )(?<!bằng )(?<!là )(?<!và )kh?(?=\\s+(?:biết|bt|bit|có|được|đc|dc|phải|thể|còn|cần|muốn|thích|hiểu|rõ|nên|đi|về|ăn|làm|thấy|nhớ|sao|ai|gì|j|nữa|đâu|bao giờ|bị|cho|mua|bán|đủ|đúng|hết|nói|nghe|dám|chắc|ngủ|vào|ra|tin|sợ|quen|vui|đẹp|ngon|kịp|trả lời|liên quan|thèm|xem|chơi|học|dùng|sai|khác|lấy|nhận|gửi|gọi|uống|mặc|mang|tốn|bằng|được|vấn đề|vđ|việc|ạ|à|nhỉ|shop|ad|em|anh|chị|bạn)(?![]))", "g", "không", "k |kh "],
  [" ?Óó", "(?<=\\s)k(?=\\s*\\?)|((?<![])(?:[Cc][Óó])\\s+(?:[a-zà-ỹđ]+\\s+){1,4})k(?=\\s*[,.])", "g", (m) => `${m[1] || ""}không`, "k"],
  [" a", "(?<![])ng\\s?ta(?![])", "g", "người ta", "ta"],
  [" b", "(?<![])(?:((?:[Gg][Ii][Áá]|[Hh][Ếế][Tt]|[Tt][Ổổ][Nn][Gg]|[Ll][Àà]|[Cc][Òò][Nn]|[Pp][Hh][Íí]|[Ss][Hh][Ii][Pp]|[Ss][Ii][Zz][Ee]|[Ll][Ưư][Ơơ][Nn][Gg]|[Tt][Ii][Ềề][Nn]|[Mm][Ấấ][Tt]|[Cc][Aa][Oo]|[Nn][Ặặ][Nn][Gg])(?:\\s+[]+){0,2})\\s+bn(?![])(?!\\s+(?:ơi|nhé|nha))|bn(?=\\s+(?:tiền|vậy|1|một)(?![])))", "g", (m) => m[1] ? `${m[1]} bao nhiêu` : "bao nhiêu", " bn|bn "],
  [" b", "(?<![])bn(?![])", "g", "bạn", "bn"],
  ["", "(?<![])((?:[Mm][Ấấ][Yy]|[Bb][Ââ][Yy]|[Tt][Rr][Ưư][Ớớ][Cc]|[Tt][Rr][Cc]|[Tt][Ừừ]|[Đđ][Ếế][Nn]|[Tt][Ớớ][Ii]|[Ll][Úú][Cc]|[Nn][Ãã][Yy]|[Ll][Ạạ][Ii]|[Vv][Ss] [Ll][Ạạ][Ii])\\s)h(?![])|(?:^|(?<=[,.] ))[Hh](?=\\s+(?:tớ|mình|em|anh|chị|bạn|mày|mới|thì|đi|làm|này|tính|sao|mà|phải|chưa|đang|vẫn|là|cũng)(?![]))", "g", (m) => `${m[1] || ""}giờ`, " h|H |h "],
  [" v sớ", "(?<![])nc(?=\\s+v(?:s|ới)(?![]))", "g", "nói chuyện", "nc"],
  ["t n", "(?<![])tn(?=\\s+(?:vs|với|cho|tớ|em|anh|chị|mày|mình|qua|lại|riêng|đi|nha|nhé)(?![]))", "g", "nhắn tin", "tn "],
  ["zZ", "(?:^|(?<=[,.!?] ))[zZ](?=\\s+(?:hả|à|thì|nha|nhé|ok|đi|mà|sao|thôi|được)(?![]))", "g", "vậy", " "],
  ["t r", "(?<=[a-zà-ỹđ] )tr(?=\\s*(?:[,.!?…]|$)|\\s+(?:ơi|ạ|má|đất)(?![]))", "g", "trời", "tr"],
  [" Vv", "(?<![])((?:ở|về|tại|sang|qua|người|hàng|đội|tuyển)\\s+)vn(?![])", "gi", "$1việt nam", "vn"],
  [" a", "(?<=[a-zà-ỹđ] )ah(?=\\s*(?:[?.!,]|$))", "g", "à", "ah"],
  [" Bb", "(?<![])(không|ko|có|đã|chưa|ai|mới)\\s+b(?:t|it|ik)(?![])", "gi", "$1 biết", "ai|chư|có|khô|ko|mới|đã"],
  [" Bb", "(?<![\\-])([Bb]t)(?=\\s+(?:j|gì|chưa|ai|đâu|sao|là|được|đc|rồi|r|không|ko|k|hông|mà|thế|vậy|nữa|nên)(?![]))", "g", "biết", "Bt|bt"],
  [" Bb", "(?<![\\-])[Bb]t(?![\\-])", "g", "bình thường", "Bt|bt"],
  [" k đ", "(?<![])((?:[Đđ][Ủủ]|[Tt][Hh][Ee][Oo]|[Cc][Óó]|[Mm][Ọọ][Ii]|[Nn][Hh][Ii][Ềề][Uu]|[Xx][Éé][Tt]|[Tt][Rr][Oo][Nn][Gg]|[Vv][Ớớ][Ii])\\s+)đk(?![])", "g", "$1điều kiện", "đk"],
  [" k đ", "(?<![])đk(?=\\s*(?:[?,.!]|$))", "g", "đúng không", "đk"],
  [" k đ", "(?<![])đk(?![])", "g", "đăng ký", "đk"],
  [" r", "(?<![])((?:[Cc][Ổổ][Nn][Gg]|[Ss][Ââ][Nn]|[Tt][Ớớ][Ii]|[Đđ][Ếế][Nn]|[Vv][Ềề]|[Ởở]|[Tt][Ạạ][Ii]|[Ll][Ớớ][Pp]|[Bb][Ạạ][Nn] [Cc][Ùù][Nn][Gg]|[Nn][Hh][Àà])\\s+)trg(?![])(?!\\s+(?:nhà|đó|này|lúc|khi|ngày|tháng|năm|tuần|lớp|phòng))", "g", "$1trường", "rg"],
  [" k", "(?<=[a-zà-ỹđ] )kg(?=\\s+(?:shop|ạ|em|anh|chị|ad|vậy|v|nhỉ|bạn|được|có|biết|phải|thể|còn|cần|muốn|thích|hiểu)(?![])|\\s*\\?)(?<!nhiêu kg)(?<!mấy kg)(?<!một kg)(?<!mỗi kg)(?<!vài kg)(?<!nửa kg)(?<!theo kg)(?<!chục kg)(?<!trăm kg)", "g", "không", "kg"],
  ["j ", "(?<![.,/>\\-])(?<!cột )(?<!số )(?<!biến )j(?=\\s+[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]|\\s*(?:[,.!?…]|$))", "g", "gì", "j"],
  [" Rr", "(?<![])(xong|về|ăn|đi|biết|hiểu|được|đến|tới|hết|có|ngủ|làm|mua|nói|thấy|gửi|chuyển|nhận|chán|mệt|đủ|đúng|trễ|muộn|lâu|qua|khuya|sáng|trưa|chiều|tối|kịp|bận|đói|no|quên|nhớ|ổn|lỡ|hỏng|hư|mất|nghỉ|chốt|cọc|thôi|bảo|nghe|xem|đóng|mở|toán|đặt|trả|khoản|ok) r(?=\\s*(?:[,.!?]|$)|\\s+[a-zà-ỹđ])", "gi", "$1 rồi", "a r|c r|e r|g r|i r|k r|m r|n r|o r|p r|t r|u r|y r|ó r|ư r|ả r|ề r|ễ r|ỉ r|ớ r|ở r|ỡ r|ủ r"],
  [" r", "(?<=[a-zà-ỹđ] )r(?=\\s+(?:nhé|nha|à|hả|đó|mà|ạ|nè)(?![]))", "g", "rồi", "r "],
  ["Zz ", "(?<![])(sao|gì|đâu|nào|ai|mấy|nhiêu|đi|làm|đó|ghê|dữ|quá|hay|đẹp|thế) z(?=\\s*(?:[,.!?]|$)|\\s+[a-zà-ỹđ])", "gi", "$1 vậy", " "],
  [" Vv", "(?<![])(sao|gì|đâu|nào|ai|mấy|nhiêu|đi|làm|đó|ghê|dữ|quá|hay|đẹp|thế|xong|về|rồi) v(?=\\s*(?:[,.!?…]|$)|\\s+(?:trời|má|bạn|em|anh|chị|ta|nè|ạ|hả|nhỉ|cà|ta)(?![]))", "gi", "$1 vậy", "ai|dữ|ghê|gì|hay|làm|mấy|nhi|nào|quá|rồi|sao|thế|về|xon|đi|đâu|đó|đẹp"],
  [" dđ 0", "(?<=\\d )(?:đc|dc)(?![/\\-])", "g", "được", "dc|đc"],
  [" k", "(?<![])[Cc]k(?=\\s+(?:cho\\s+)?(?:tớ|mình|em|anh|chị|bạn|tui|tao|mày|shop)\\s+\\d)", "g", "chuyển khoản", "Ck|ck"],
  ["", "(?<![.,/\\-])(?<!\\d )(?<!cú )(?<!quả )(mn|mng|ng|ngta|nta|ae|ac|ace|cj|cta|ngiu|gđ|mk|mik|mjk|vk|ck|vck|ny|nyc|bme|hs|sv|gv|nv|hk|khg|kbt|kbh|ksao|kp|vc|onl|kcj|kcgi|chs|klq|kđc|đc|dc|đr|ch|cx|cug|nx|trc|trg|vs|ms|đg|dg|đag|xog|nhg|nhưg|nhma|nma|nmà|ntn|nhtn|ntnay|ntnao|tnao|tnay|nvay|trog|jì|nka|bnhiu|bnhiêu|hnay|hnai|hqua|hnao|bjo|bgio|bh|zậy|dzậy|vz|ak|wá|lm|hc|nch|ns|bik|thik|thix|zui|ktra|cbi|đki|đky|đkí|đký|ttoan|ttoán|trl|tl|tloi|tlời|gthich|gthích|gthiệu|hdan|hdẫn|qa|qtam|qtâm|qtrong|qtrọng|qđịnh|sdung|sdụng|tgia|xly|xlý|cmon|cmơn|tks|thks|tnx|sr|xl|pls|plz|dth|dthw|dthương|bth|bthg|bthường|nn|hh|sdt|sđt|đt|sp|sz|cmt|kb|nt|tn|ib|cf|ts|đthoai|đthoại|vde|vđ|vđề|tgian|tg|kq|kquả|sn|snvv|ttin|cviệc|ctrình|lquan|bv|đh|hn|sg|hcm|tk|fb|zl|gg|Mn|Mng|Ng|Ngta|Nta|Ae|Ac|Ace|Cj|Cta|Ngiu|Gđ|Mk|Mik|Mjk|Vk|Ck|Vck|Ny|Nyc|Bme|Hs|Sv|Gv|Nv|Hk|Khg|Kbt|Kbh|Ksao|Kp|Vc|Onl|Kcj|Kcgi|Chs|Klq|Kđc|Đc|Dc|Đr|Ch|Cx|Cug|Nx|Trc|Trg|Vs|Ms|Đg|Dg|Đag|Xog|Nhg|Nhưg|Nhma|Nma|Nmà|Ntn|Nhtn|Ntnay|Ntnao|Tnao|Tnay|Nvay|Trog|Jì|Nka|Bnhiu|Bnhiêu|Hnay|Hnai|Hqua|Hnao|Bjo|Bgio|Bh|Zậy|Dzậy|Vz|Ak|Wá|Lm|Hc|Nch|Ns|Bik|Thik|Thix|Zui|Ktra|Cbi|Đki|Đky|Đkí|Đký|Ttoan|Ttoán|Trl|Tl|Tloi|Tlời|Gthich|Gthích|Gthiệu|Hdan|Hdẫn|Qa|Qtam|Qtâm|Qtrong|Qtrọng|Qđịnh|Sdung|Sdụng|Tgia|Xly|Xlý|Cmon|Cmơn|Tks|Thks|Tnx|Sr|Xl|Pls|Plz|Dth|Dthw|Dthương|Bth|Bthg|Bthường|Nn|Hh|Sdt|Sđt|Đt|Sp|Sz|Cmt|Kb|Nt|Tn|Ib|Cf|Ts|Đthoai|Đthoại|Vde|Vđ|Vđề|Tgian|Tg|Kq|Kquả|Sn|Snvv|Ttin|Cviệc|Ctrình|Lquan|Bv|Đh|Hn|Sg|Hcm|Tk|Fb|Zl|Gg)(?![/\\-]| ?lon(?![]))\\.?(?=[^]|$)", "g", (m) => _CHAT[m[1].toLowerCase()] + (m[0].endsWith(".") && m[1] !== "vs" ? "." : ""), "a|b|c|e|f|g|h|i|j|k|l|m|n|o|p|q|r|s|t|u|v|w|x|y|z|à|á|ì|í|ý|đ|ả|ề"],
  [" 0", "(?<=\\d )(ng|sp|hs|sv|nv|ae)(?![/\\-])", "g", (m) => _CHAT[m[1]], "0 "],
  ["", "(?<![.,/\\-])(alo|alô|ok|oke|oki|okê|ôkê|okie|okay|okela|hjhj|hic|hix|uk|uh|ukm)(?![/\\-])", "gi", (m) => m[1] !== "UK" ? _SPOKEN[m[1].toLowerCase()] : m[0], "alo|alô|hic|hix|hjh|ok|oka|oke|oki|okê|uh|uk|ukm|ôkê"],
  [" Vv UuÚú", "(?<![])viv[uú]t(?![])", "gi", "vi vút", "iv"],
  ["q", "(?<![])q(?=[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợỳýỷỹỵ])", "g", "qu", "qà|qá|qâ|qã|qè|qé|qê|qì|qí|qò|qó|qô|qõ|qý|qă|qĩ|qơ|qạ|qả|qấ|qầ|qẩ|qẫ|qậ|qắ|qằ|qẳ|qẵ|qặ|qẹ|qẻ|qẽ|qế|qề|qể|qễ|qệ|qỉ|qị|qọ|qỏ|qố|qồ|qổ|qỗ|qộ|qớ|qờ|qở|qỡ|qợ|qỳ|qỵ|qỷ|qỹ"],
  [" IPp", "(?<![])(?:(?:ip|Ip|iP)\\s?(?=(?:\\d{1,2}|x|xs|xr|se|X|XS|XR|SE)(?![])(?!\\.\\d))|IP\\s?(?=1[1-9]\\s*(?:pro|plus|prm|pm|promax|mini|thường|Pro|Plus)(?![])))", "g", "<en>iphone</en> ", "IP|Ip|iP|ip"],
  [" Rr Pp", "(?<![])pr(?:m|omax)(?![])", "gi", "<en>pro max</en>", "pr"],
  ["V Ee Dd", "(?<![])VNe\\s?ID(?![])", "gi", "<en>v n e i d</en>", "d"],
  ["Ss Oo", "(?<![])iOS(?![])", "gi", "<en>i o s</en>", "io"],
  ["Dd Ll", "(?<![])iCloud(?![])", "gi", "<en>i cloud</en>", "cl"],
  ["I P Ee", "(?<![])PCI-?[eE](?![])", "g", "pê xê i e", "C"],
  ["Hh", "(?<![])(h[aeiouơô])(?:(?:\\1))+", "gi", (m) => [...Array(Math.min(Math.floor(m[0].length / 2), 4)).fill(m[1].toLowerCase().replaceAll("e", "ê"))].join(" "), "ha|he|hi|ho|hu|hô|hơ"],
  ["m", "(?<!\\d )(?<![])[Hh]m+(?![])", "g", "hừm", "Hm|hm"],
  ["UuƯư", "(?<![])(?:u+hm+|umm+|ưmm*)(?![])", "gi", "ừm", "uhm|umm|ưm"],
  [" Yy", "(?<![])cty(?![])", "gi", "công ty", "ct"],
  ["I A", "(?<![])AI(?![])", "g", "<en>a i</en>", "A"],
  ["I T", "(?<![])IT(?![])", "g", "<en>i t</en>", "I"],
  ["H  p", "(?<![])pH(?![])", "g", "pê hát", "pH"],
  ["O S p", "(?<![])SpO[2₂]", "g", "ét pê ô hai", "O"],
  ["O í C", "(?<![])[Kk]hí CO(?![])", "g", "khí xê ô", " "],
  [": , 0", "(?<=\\d),(?=(?:[01]\\d|2[0-3]):[0-5]\\d(?![\\d:]))|(?<=[A-ZĐ]\\d),(?=\\d:[0-5]\\d(?![\\d:]))", "g", ", ", ","],
  [", 0", "(?<=(?![\\d_])[]),(?=\\d)", "g", ", ", ",0"],
  ["ứ 0", "(?<![])[Tt]hứ(?:\\s+[2-7](?:\\s*(?:,|-|và|hoặc|hay)\\s*[2-7]){1,5}(?![])(?!\\s*(?:giờ|h(?![])|[\\-/:]\\s*\\d|%))(?<!\\d-\\d)|\\s+[2-7](?:\\s*-\\s*[2-7]){2,5}(?![]))", "g", _weekdays, "Thứ|thứ"],
  ["ứ -~–—−", "(?<![])([Tt]hứ\\s+[2-7])\\s*[\\-–—−~]\\s*(?:[Tt]hứ\\s+)?([2-7])(?![])(?!\\s*[\\-/]\\s*\\d)", "g", "$1 đến thứ $2", "Th|th"],
  ["ứ -~–—− C", "(?<![])([Tt]hứ\\s+[2-7])\\s*[\\-–—−~]\\s*CN(?![])", "g", "$1 đến chủ nhật", "N"],
  ["29", "(?<![/.,\\-])(\\d{1,2})\\s[Tt]h(?:g|)\\.?\\s?(1[0-2]|[1-9]),?\\s+((?:19|20)\\d\\d)(?![])", "g", "$1 tháng $2 năm $3", "0 T|0 t"],
  ["0", "(?<![/.,\\-])(\\d{1,2})\\s[Tt]h(?:g|)\\.?\\s?(1[0-2]|[1-9])(?![])", "g", "$1 tháng $2", "0 T|0 t"],
  ["T 0", "(?<![])Th\\s([2-7])(?=\\s*(?:,|$|ngày))", "g", "thứ $1", "Th "],
  ["0", "(?<![])(?:[Tt]hg|Th)\\.?\\s?(1[0-2]|[1-9])(?![])", "g", "tháng $1", "Th|Thg|thg"],
  ["T 0", "(?<![])((?:[Kk][Ỳỳ] [Hh][Ạạ][Nn]|[Kk][Ìì] [Hh][Ạạ][Nn]|[Bb][Ảả][Oo] [Hh][Àà][Nn][Hh]|[Bb][Hh]|[Gg][Óó][Ii]|[Gg][Óó][Pp]|[Tt][Rr][Ảả] [Gg][Óó][Pp]|[Tt][Hh][Ờờ][Ii] [Hh][Ạạ][Nn]|[Hh][Ợợ][Pp] [Đđ][Ồồ][Nn][Gg]|[Hh][Đđ]|[Tt][Hh][Uu][Êê]|[Vv][Aa][Yy]|[Tt][Hh][Ửử] [Vv][Ii][Ệệ][Cc]|[Hh][Ạạ][Nn])\\s+(?:từ\\s+)?)(\\d{1,2})\\s?T(?![])", "g", "$1$2 tháng", "0 T|0T"],
  ["% T", "(?<![.,/\\-])(\\d{1,2})T(?=\\s*:?\\s*\\d{1,2}(?:[.,]\\d{1,2})?\\s?%)", "g", "$1 tháng", "0T"],
  ["T /189", "(?<!ga )(?<!sảnh )(?<!toà )(?<!tòa )(?<!khu )(?<!cổng )(?<!block )(?<!sống )(?<![])T(?=(?:1[0-3]|[1-9])\\/(?:19|20)\\d\\d(?![])|(?:1[0-3]|[189])(?![])(?![/.,]?\\d|[]))", "g", "tháng ", "T0"],
  ["-~–—−", "(?<![])[Tt]([2-7])\\s*[\\-–—−~]\\s*[Tt]([2-7])(?![])", "g", "thứ $1 đến thứ $2", "T0|t0"],
  ["-~–—−", "(?<![])[Tt]([2-7])\\s*[\\-–—−~]\\s*(?:CN|cn)(?![])", "g", "thứ $1 đến chủ nhật", "CN|cn"],
  ["T 0", "(?<![])T([2-7])(?=\\s*(?:,|và|&|hoặc|hay)\\s*(?:T[2-7]|CN)(?![])|\\s*,?\\s*\\(?\\d{1,2}\\/\\d{1,2}(?![]))", "g", "thứ $1", "T0"],
  ["T 0", "(?<![])T([2-7])(?=\\s*[:,]?\\s*\\d{1,2}\\s?(?:[hg](?![])|[hg:]\\d\\d|giờ))", "g", "thứ $1", "T0"],
  ["0 T", "(\\d{1,2}[hg:](?:[0-5]\\d)?['p]?\\s+(?:(?:sáng|trưa|chiều|tối)\\s+)?|\\d{1,2}[/\\-]\\d{1,2}(?:[/\\-]\\d{2,4})?\\s+)T([2-7])(?![])(?![/.]\\d)", "g", "$1thứ $2", "T0"],
  ["0 C N", "(\\d{1,2}[/\\-]\\d{1,2}(?:[/\\-]\\d{2,4})?\\s+)CN(?![])", "g", "$1chủ nhật", "-|/"],
  ["N C 0", "(?<![])CN(?=\\s*[:,]?\\s*\\d{1,2}\\s?(?:[hg](?![])|[hg:]\\d\\d|giờ))", "g", "chủ nhật", "CN"],
  ["/ N C", "(?<![])CN(?=\\s*,?\\s*\\(?\\d{1,2}\\/\\d{1,2}(?![]))", "g", "chủ nhật", "/"],
  ["ứ T 0", "((?<![])thứ \\d\\s*(?:,|và|&|hoặc|hay)\\s*)T([2-7])(?![])", "g", "$1thứ $2", "T0"],
  ["ứ N C", "((?<![])thứ \\d\\s*(?:,|và|&|hoặc|hay)\\s*)CN(?![])", "g", "$1chủ nhật", " "],
  ["0", "(?<![])((?:sáng|trưa|chiều|tối|đêm|hẹn|vào|cả|nghỉ|ngày|từ|đến|hôm|mỗi|hằng|hàng)\\s+)T([2-7])(?![])(?!\\s*\\/)", "gi", "$1thứ $2", "t0"],
  ["0", "(?<![])[Tt]([2-7])(?=\\s+(?:tuần|này|tới|sau|hằng tuần|hàng tuần|vừa rồi|đi|nghỉ|họp|học|ngày|sáng|trưa|chiều|tối|đêm|lúc)(?![]))", "g", "thứ $1", "T0 |t0 "],
  ["", "(?<![])((?:sáng|trưa|chiều|tối|đêm|hẹn|vào|cả|nghỉ|ngày|từ|đến|hôm|mỗi)\\s+)CN(?![])", "gi", "$1chủ nhật", "cn"],
  ["N ", "(?<![])CN(?=\\s+(?:tuần|này|tới|sau|hằng tuần|hàng tuần|vừa rồi|nghỉ|ngày))|((?:\\dh\\d{0,2}|\\sgiờ)\\s+(?:(?:sáng|trưa|chiều|tối)\\s+)?)CN(?![])", "g", (m) => (m[1] || "") + "chủ nhật", "CN|CN "],
  ["N C", "(?<![])CN(?=\\s+[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])", "g", "chi nhánh", "CN"],
  ["", "^(?=[IVX]+(?![]))(?<roman>X{0,3}(?:IX|IV|V?I{0,3}))(?<=[IVX])(?=\\.\\s)", "g", _roman, " "],
  [" -~–—−", "(?<![])((?:[Tt][Hh][Ếế] [Kk][Ỷỷ]|[Tt][Hh][Ếế] [Kk][Ỉỉ]|[Kk][Ỷỷ]|[Cc][Hh][Ưư][Ơơ][Nn][Gg]|[Kk][Hh][Óó][Aa]|[Kk][Hh][Oo][Áá]|[Đđ][Ạạ][Ii] [Hh][Ộộ][Ii]|[Pp][Hh][Ầầ][Nn]|[Mm][Ụụ][Cc]|[Đđ][Ii][Ềề][Uu]|[Kk][Hh][Oo][Ảả][Nn]|[Kk][Ỳỳ]|[Kk][Ìì]|[Ll][Ầầ][Nn]|[Tt][Hh][Ứứ]|[Qq][Uu][Ýý]|[Tt][Ậậ][Pp]|[Cc][Ấấ][Pp]|[Hh][Ạạ][Nn][Gg]|[Ll][Oo][Ạạ][Ii]|[Gg][Ii][Aa][Ii] [Đđ][Oo][Ạạ][Nn]|[Vv][Ùù][Nn][Gg]|[Qq][Uu][Ââ][Nn] [Kk][Hh][Uu]|[Qq][Uu][Ââ][Nn] [Đđ][Oo][Àà][Nn]|[Đđ][Ờờ][Ii]|[Bb][Ảả][Nn][Gg]|[Nn][Hh][Óó][Mm]|[Đđ][Ộộ]|[Tt][Hh][Ếế] [Cc][Hh][Ii][Ếế][Nn]|[Cc][Hh][Ii][Ếế][Nn] [Tt][Rr][Aa][Nn][Hh] [Tt][Hh][Ếế] [Gg][Ii][Ớớ][Ii]|[Bb][Ậậ][Cc]|[Hh][Ồồ][Ii]|[Qq][Uu][Yy][Ểể][Nn]|[Đđ][Ợợ][Tt]|[Vv][Òò][Nn][Gg]|[Kk][Hh][Uu] [Vv][Ựự][Cc]|[Hh][Ọọ][Cc] [Kk][Ỳỳ]|[Hh][Ọọ][Cc] [Kk][Ìì]|[Tt][Ổổ])\\s+)(?=[IVX]+(?![]))(?<roman>X{0,3}(?:IX|IV|V?I{0,3}))(?<=[IVX])(?<=[])\\s*[\\-–—−~]\\s*(?=[IVX]+(?![]))", "g", (m) => `${m[1]}${_roman(m)} đến ${m[1]}`, " "],
  ["", "(?<![])((?:[Tt][Hh][Ếế] [Kk][Ỷỷ]|[Tt][Hh][Ếế] [Kk][Ỉỉ]|[Kk][Ỷỷ]|[Cc][Hh][Ưư][Ơơ][Nn][Gg]|[Kk][Hh][Óó][Aa]|[Kk][Hh][Oo][Áá]|[Đđ][Ạạ][Ii] [Hh][Ộộ][Ii]|[Pp][Hh][Ầầ][Nn]|[Mm][Ụụ][Cc]|[Đđ][Ii][Ềề][Uu]|[Kk][Hh][Oo][Ảả][Nn]|[Kk][Ỳỳ]|[Kk][Ìì]|[Ll][Ầầ][Nn]|[Tt][Hh][Ứứ]|[Qq][Uu][Ýý]|[Tt][Ậậ][Pp]|[Cc][Ấấ][Pp]|[Hh][Ạạ][Nn][Gg]|[Ll][Oo][Ạạ][Ii]|[Gg][Ii][Aa][Ii] [Đđ][Oo][Ạạ][Nn]|[Vv][Ùù][Nn][Gg]|[Qq][Uu][Ââ][Nn] [Kk][Hh][Uu]|[Qq][Uu][Ââ][Nn] [Đđ][Oo][Àà][Nn]|[Đđ][Ờờ][Ii]|[Bb][Ảả][Nn][Gg]|[Nn][Hh][Óó][Mm]|[Đđ][Ộộ]|[Tt][Hh][Ếế] [Cc][Hh][Ii][Ếế][Nn]|[Cc][Hh][Ii][Ếế][Nn] [Tt][Rr][Aa][Nn][Hh] [Tt][Hh][Ếế] [Gg][Ii][Ớớ][Ii]|[Bb][Ậậ][Cc]|[Hh][Ồồ][Ii]|[Qq][Uu][Yy][Ểể][Nn]|[Đđ][Ợợ][Tt]|[Vv][Òò][Nn][Gg]|[Kk][Hh][Uu] [Vv][Ựự][Cc]|[Hh][Ọọ][Cc] [Kk][Ỳỳ]|[Hh][Ọọ][Cc] [Kk][Ìì]|[Tt][Ổổ])\\s+)(?=[IVX]+(?![]))(?<roman>X{0,3}(?:IX|IV|V?I{0,3}))(?<=[IVX])(?!-[]|\\.[A-Z])", "g", (m) => m[1] + _roman(m), " "],
  ["", "(?<=(?:(?![\\d_])[]){2}\\s)(?=[IVX]{2,}(?![]))(?=[IVX]+(?![]))(?<roman>X{0,3}(?:IX|IV|V?I{0,3}))(?<=[IVX])(?!-(?:[][]|\\d))", "g", _roman, " "],
  ["- IVX", "(?<=\\d)-(?=[IVX]{2}|V(?![]))(?=[IVX]+(?![]))(?<roman>X{0,3}(?:IX|IV|V?I{0,3}))(?<=[IVX])(?![\\-])", "g", (m) => " " + _roman(m), "-I|-V|-X"],
  ["Ýý Qq 0", "(?<![])(quý\\s+[1-4])\\s?[/.\\-]\\s?(\\d{4})(?![])", "gi", "$1 năm $2", "000"],
  ["0", "(?<![])([a-z]{2,})(?!(?:19|20)\\d\\d(?![]))(\\d{4,})(?![])", "g", (m) => `${m[1]} ${_spell(m[2])}`, "a00|b00|c00|d00|e00|f00|g00|h00|i00|j00|k00|l00|m00|n00|o00|p00|q00|r00|s00|t00|u00|v00|w00|x00|y00|z00"],
  ["0", "(?<![.,/\\-])(?<town>[1-9]\\d)\\s?-?\\s?(?<series>[A-ZĐ]{1,2}\\d?)\\s?[\\-– ]?\\s?(?<first>\\d{3})\\.(?<last>\\d\\d)(?![]|[.,]\\d)", "g", _plate, ".00"],
  ["XxỂể 0", "(?<![])(?<lead>(?:[Bb][Ii][Ểể][Nn](?:\\s+[Ss][Ốố]|\\s+[Kk][Ii][Ểể][Mm] [Ss][Oo][Áá][Tt]|\\s+[Ss][Ốố] [Xx][Ee])?|[Bb][Ii][Ểể][Nn] [Kk][Ii][Ểể][Mm] [Ss][Oo][Áá][Tt]|[Xx][Ee])\\s*:?\\s+)(?<town>[1-9]\\d)\\s?-?\\s?(?<series>[A-ZĐ]{1,2}\\d?)\\s?[\\- ]\\s?(?<first>\\d{4,5})(?<last>)(?![]|[.,]\\d)", "g", (m) => m.groups.lead + _plate(m), "biể|xe"],
  ["0", "(?<![])(?<lead>(?:[Bb][Ii][Ee][Nn] (?:[Ss][Oo]|[Kk][Ii][Ee][Mm] [Ss][Oo][Aa][Tt])(?: [Xx][Ee])?)\\s*:?\\s+)(?<town>[1-9]\\d)\\s?-?\\s?(?<series>[A-Z]{1,2}\\d?)\\s?[\\- ]\\s?(?<first>\\d{4,5})(?<last>)(?![]|[.,]\\d)", "g", (m) => m.groups.lead + _plate(m), "en"],
  ["0", "(?<![.,/\\-])(?<town>[1-9]\\d)\\s?-?(?<series>[A-ZĐ]\\d)\\s?[\\- ]\\s?(?<first>\\d{4,5})(?<last>)(?![]|[.,]\\d)", "g", _plate, "A0|B0|C0|D0|E0|F0|G0|H0|I0|J0|K0|L0|M0|N0|O0|P0|Q0|R0|S0|T0|U0|V0|W0|X0|Y0|Z0|Đ0"],
  ["-/–", "(\\d[\\d. ]{7,}\\d)\\s?[/–\\-]\\s?(?=0\\d[\\d. ]{7,})", "g", "$1, ", "00 |00.|000"],
  ["0", "(?<![.,/\\-])(?:\\(\\+?84\\)|\\+84|\\(0\\d{1,3}\\)|\\(84[\\-. ]?\\d{2}\\)|0\\d{1,4}|84(?=[\\-. ]\\d{3}))(?:[\\s.\\-]?\\d{2,4}){2,4}(?![]|[.,\\-]\\d)", "g", _phone, "00"],
  ["89 1", "(?<![.,/\\-])(?<!năm )(1[89]00)((?:[\\s.\\-]?\\d{2,6}){1,3})(?![]|[.,]\\d)", "g", _service, "000"],
  ["0", "(?<![])((?:gọi|gọi số|hotline|tổng đài|tong dai|đường dây nóng|đầu số|số máy lẻ|máy lẻ|nhánh|nhấn phím|soạn tin gửi|gửi tới số|gửi đến số|gửi)(?:\\s+(?:số|tới|đến))?:?\\s+)(\\d{3,6})(?![])(?![.,/]?\\d|\\s*(?:nghìn|ngàn|triệu|đồng|dong(?![])|việt nam đồng|đ(?![])|k(?![])|người|cái|kg|g(?![])|m(?![])))", "gi", _digits, "gọi|gửi|hot|máy|nhá|nhấ|soạ|số |ton|tổn|đườ|đầu"],
  ["1 ÔôẢảỌọỎỏỐốỨứỮữ", "(?<![])((?:gọi|số|cảnh sát|cấp cứu|cứu hỏa|cứu hoả|chữa cháy|công an):?\\s+)(11[1-5])((?:\\s*(?:\\/|,|và|hoặc|hay)\\s*11[1-5])*)(?![])(?![.,/]?\\d)", "gi", (m) => m[1] + _spell(m[2]) + sub(r("11[1-5]"), (d) => _spell(d[0]), m[3]).replaceAll("/", ", "), "chữ|côn|cản|cấp|cứu|gọi|số"],
  ["0", "(?<![])((?:mã(?:\\s+(?:số|xác nhận|xác minh|xác thực|bưu chính|đơn|hàng|vận đơn|giảm giá|khuyến mãi|sinh viên|học sinh|nhân viên|khách hàng|thuế|otp|pin|vạch|đặt chỗ|đặt phòng|giao dịch|hồ sơ|vùng))*|otp|mật khẩu|pin|cccd|cmnd|căn cước công dân|chứng minh nhân dân|tài khoản|số thẻ|thẻ|đuôi|căn cước|hộ chiếu|imei|pass|số báo danh|sê ri|serial|mã số thuế|đơn hàng|hoá đơn|hóa đơn|số tài khoản)(?:\\s+của\\s+(?:quý khách|[^\\s\\d]+))?(?:\\s+(?:là|số)|\\s*:)*\\s+)(\\d{4,}(?:[\\s.\\-]\\d{2,6})*)(?![])(?!\\s*(?:đồng|việt nam đồng|đ(?![])|VND|nghìn|triệu|người|mah(?![])))", "gi", _digits, "ccc|chứ|cmn|căn|hoá|hóa|hộ |ime|mã|mã |mật|otp|pas|pin|ser|sê |số |thẻ|tài|đuô|đơn"],
  ["0", "(?<![])((?:ma (?:otp|pin|xac nhan|xac minh|xac thuc|don hang|van don|giao dich|khach hang|dat cho|dat phong|so thue)|otp|mat khau|so tai khoan|stk|so dien thoai|sdt|the (?:tin dung|ghi no|atm) (?:so|duoi))(?: cua (?:quy khach|ban|anh|chi|em|minh|shop))?(?: (?:la|so)|\\s*:)*\\s+)(\\d{4,}(?:[\\s.\\-]\\d{2,6})*)(?![])(?![.,]\\d|\\s*(?:dong|đồng|việt nam đồng|d|đ|vnd|k|nghin|ngan|trieu|nguoi|mah)(?![]))", "gi", _digits, "ma |mat|otp|sdt|so |stk|the"],
  ["Ãã 0 Àà", "((?<![])mã(?![])[^,;!?\\n]{0,40}?\\slà:?\\s+)(\\d{4,8})(?![])(?!\\s*(?:đồng|việt nam đồng|đ(?![])|VND|nghìn|triệu|người)|[.,]\\d)", "gi", _digits, "mã"],
  ["0 Ll", "(?<![.,/\\-])()(\\d{4,8})(?=\\s+l[aà]\\s+(?:ma|mã|otp|mat khau|mật khẩu|số)(?![]))", "gi", _digits, "ma|mat|mã|mật|otp|số"],
  ["-", "(?<![])((?:hợp đồng|HĐ|hồ sơ|đơn|đơn hàng|mã|hoá đơn|hóa đơn|vận đơn|phiếu|khoản vay|biên bản)(?:\\s+(?:số|hợp đồng))?\\s*:?\\s+)(\\d{3,8}(?:-\\d{2,8})+)(?![])(?!\\s*(?:nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng|k(?![])|đ(?![])|ngày|tuần|tháng|năm|lần|giờ|tiếng|phút|giây|người|tuổi|cái|chiếc|con|quả|bữa|viên|trang|câu|bài|điểm|phòng|tầng|cuốn|quyển|chai|ly|cốc|thìa|muỗng|độ|nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng|học sinh|đêm|buổi|bước|khách|chỗ|ghế|màu|loại|kiểu|size|món|suất|phần|hộp|gói|thùng|bao|túi|cây|bông|trái|củ|miếng|lát|nhánh|tép|bó|giọt|ca|vụ|đợt|chuyến|xe|căn|nhà|hộ|gia đình|em|bé|bạn|anh|chị|nhân viên|công nhân|sinh viên|thành viên|đại biểu|đội|nhóm|lớp|tổ|bàn|dòng|từ(?! (?:phút|đầu|khi|lúc|tay|chấm|hiệp))|chữ|ký tự|số|km|cây số|mét|cân|ký|kí|lạng|gam|lít|tấn|tạ|yến|sào|mẫu|công|héc ta|phần trăm|inch|bậc|cấp|giai đoạn|vòng|hiệp|trận|bàn thắng|đô|chục|tá|đôi|cặp|bộ|tín chỉ|môn|tiết|cổ phiếu|sản phẩm|đơn|kiện|bình|ống|vỉ|liều|mũi|nhịp|nơi|vị trí|dặm|hải lý|vạn|k|tr)(?![]))", "gi", _digits, "00"],
  ["ÒòĂă 0", "(?<![])((?:phòng|căn hộ|căn)\\s+(?:số\\s+)?)(\\d{3,4})(?![])(?!\\s*(?:người|m2|m²|triệu|tỷ|nghìn|mét))", "gi", _digits, "căn|phò"],
  ["Kk 0", "(?<![.,])(\\d{1,3}(?:\\.\\d{3})+)\\s?[kK](?![])", "g", "$1.000", ".00"],
  ["Kk 0", "(?<![.,])(?<![A-Za-jl-z]-)(\\d{1,4}(?:[.,]\\d{1,2})?)(?:k|(?<=\\d\\d)\\s?K|(?<=\\d\\d) k)(?![]|-(?!\\d))|(?<=giá )(\\d)K(?![])", "g", _thousand, "0"],
  ["M 0 eswảờợ", "(\\d+(?:[.,]\\d+)*)\\s?M(?=\\s+(?:view|sub|follow|lượt|like|người|user|download|tải))", "g", "$1 triệu", "M "],
  ["$", "(?:US)?\\$\\s?(\\d+(?:[.,]\\d+)*)(?:\\s?(K|M|B|nghìn|ngàn|triệu|tỷ|tỉ|thousand|million|billion)(?![]))?", "g", (m) => [...[_plain(m[1]), get(({ K: "nghìn", M: "triệu", B: "tỷ", thousand: "nghìn", million: "triệu", billion: "tỷ" }), m[2] || "", m[2] || ""), "đô la"]].join(" "), "$"],
  ["0 Aa", "(?<![])((?:dòng|dòng điện|cường độ|sạc|nguồn|ổ cắm|cầu chì|aptomat|cầu dao)(?:\\s+[a-zà-ỹđ]+){0,2}\\s+\\d{1,3}(?:[.,]\\d)?)\\s?A(?![])", "gi", "$1 am pe", "apt|cườ|cầu|dòn|ngu|sạc|ổ c"],
  ["A V 0", "(\\dV\\s?[/\\-]?\\s?\\d{1,3}(?:[.,]\\d)?)\\s?A(?![])", "g", "$1 am pe", "0V"],
  ["V B", "(?<![])BV(?=\\d)", "g", "bệnh viện ", "0"],
  ["0 Mm", "(\\d)\\s?([Mm])(?=\\s+(?:nước mắm|nước cốt|nước tương|mắm|đường|muối|dầu|bột|tương|giấm|dấm|hạt nêm|tiêu|tỏi|hành|ớt|sữa|mật ong|rượu|sa tế|bơ|vani|gừng|ngũ vị|xì dầu|cà ri))", "g", (m) => `${m[1]} muỗng ${m[2] === "M" ? "canh" : "cà phê"}`, "0 M|0 m|0M|0m"],
  ["0", "(?<=(?:(?![\\d_])[]){3})-(?=v?\\d{1,2}\\.\\d{1,2}(?![]))|(?<=\\.\\d)-(?=\\d+[BMK](?![]))|(?<=\\d\\d)(?=[A-Z]{2,}\\d)", "g", " ", ".0|0.0|00"],
  ["-", "(?<![])([A-ZĐ]{1,3})-(\\d{1,3})-(\\d{1,3})(?![])", "g", "$1 $2 $3", "A-|B-|C-|D-|E-|F-|G-|H-|I-|J-|K-|L-|M-|N-|O-|P-|Q-|R-|S-|T-|U-|V-|W-|X-|Y-|Z-|Đ-"],
  ["-", "(?<=(?![\\d_])[])-(\\d{1,3})([A-Z]{1,3})(\\d?)(?![.\\-])", "g", (m) => ` ${_integer(m[1])} ${_formula(m[2] + m[3])}`, "0A|0B|0C|0D|0E|0F|0G|0H|0I|0J|0K|0L|0M|0N|0O|0P|0Q|0R|0S|0T|0U|0V|0W|0X|0Y|0Z"],
  ["-", "(?<=(?![\\d_])[])(?<!nghìn)(?<!triệu)(?<!đồng)(?<!tỷ)-(?=\\d{1,3}(?![.\\-]|\\s?\\/))|(?<=[a-zA-Z]\\d)-(?=\\d{3,5}[A-Z]{0,2}(?![]))", "g", " ", "-0|-00"],
  ["O 2 H", "(?<=[A-Za-z)]\\d)\\.(?=\\d?H2O)", "g", " chấm ", "."],
  ["O x", "(?<![])(NO|SO|CO)x(?![])", "g", (m) => _formula(m[1] + "x"), "O"],
  ["2", "(?<![])(?:h2o(?![])|co2(?![]))", "g", (m) => _formula(m[0]), "co0|h0o"],
  [" 8", "(?<![])802\\.11([a-z]{0,2})(?![])", "g", (m) => `8 không 2 chấm 11 ${_formula(m[1])}`, ".00"],
  ["0", "(?<![])([A-Z])(\\d{1,2})\\.(0\\d)(?:\\.(\\d\\d))?(?![])", "g", (m) => `${_LETTERS[m[1]]} ${_integer(m[2])} chấm ${_spell(m[3])}` + (m[4] ? ` chấm ${_spell(m[4])}` : ""), "A0|B0|C0|D0|E0|F0|G0|H0|I0|J0|K0|L0|M0|N0|O0|P0|Q0|R0|S0|T0|U0|V0|W0|X0|Y0|Z0"],
  ["0", "(?<![])(?=[]*\\d[A-Z]+\\d)(?=[]*[A-Z]\\d+[A-Z])[A-Z0-9]{6,20}(?![])", "g", _serial, "0A|0B|0C|0D|0E|0F|0G|0H|0I|0J|0K|0L|0M|0N|0O|0P|0Q|0R|0S|0T|0U|0V|0W|0X|0Y|0Z"],
  ["EPRSV 0", "(?<![])(LPDDR|DDR|GDDR|NVME|PT|SM|CV)(\\d)(X?)(?![])", "g", (m) => _formula(m[1] + m[2] + m[3]), "E0|M0|R0|T0|V0"],
  ["0", "(?<![])([A-ZĐ]{1,2})(?!(?:19|20)\\d\\d(?![]))(\\d{4,8})(?![])(?![.,]\\d)", "g", (m) => [...[...m[1]].map((c) => _LETTERS[c])].join(" ") + " " + _model(m[2]), "A00|B00|C00|D00|E00|F00|G00|H00|I00|J00|K00|L00|M00|N00|O00|P00|Q00|R00|S00|T00|U00|V00|W00|X00|Y00|Z00|Đ00"],
  ["-", "(?<![])([A-Z]{2,6})-(\\d{4,10})(?![])(?![.,]\\d)", "g", (m) => `${m[1]} ${_model(m[2])}`, "00"],
  ["H 0", "(?<![])(\\d{3})H(?![])", "g", (m) => `${_integer(m[1])} hát`, "0H"],
  ["A / V", "(?<![])VN\\/A(?![])", "g", "vê nờ a", "/"],
  ["/", "(?<![])([A-Z])\\/([A-Z])(?![])", "g", "$1 $2", "/A|/B|/C|/D|/E|/F|/G|/H|/I|/J|/K|/L|/M|/N|/O|/P|/Q|/R|/S|/T|/U|/V|/W|/X|/Y|/Z"],
  ["+", "(?:(?<=[+>→] )|^|(?<=:\\s))(\\d{0,2})(He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|Br|Ag|Cd|Sn|Ba|Pt|Au|Hg|Pb|H|B|C|N|O|F|P|S|K|I|U|W|V)(?=\\s*(?:\\+|→|->|$|[.,;]\\s*$))", "g", (m) => has(m.input, "+") ? _formula(m[0]) : m[0], "A|B|C|F|H|I|K|L|M|N|O|P|S|T|U|V|W|Z"],
  ["agloạốộử", "(?:|(?<=\\d))((?:g|gam|mol|kim loại|nguyên tố|ion|nguyên tử|bột)\\s+)(He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|Br|Ag|Cd|Sn|Ba|Pt|Au|Hg|Pb|H|B|C|N|O|F|P|S|K|I|U|W|V)(?![+\\-])", "g", (m) => m[1] + _formula(m[2]), " A| B| C| F| H| I| K| L| M| N| O| P| S| T| U| V| W| Z"],
  ["=", "(?<![])(He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|Br|Ag|Cd|Sn|Ba|Pt|Au|Hg|Pb|H|B|C|N|O|F|P|S|K|I|U|W|V)(?=\\s*=\\s*\\d+(?:[.,]5)?(?![])(?!\\s?[a-zA-Z]))", "g", (m) => m[1].length === 2 ? _formula(m[1]) : m[0], "0"],
  ["d", "(?<![])(?:dd(?=\\s+(?:[A-Z(]|\\d|làm|chứa|sau|muối|axit|bazơ|kiềm|thu|nước|có|này|trên|brom|hỗn hợp))|((?:trong|vào|được|lít|ml|g|gam|cho)\\s+)dd(?![]))", "g", (m) => (m[1] || "") + "dung dịch", " dd|dd "],
  [":= =ồ", "(?<![])C[Mm](?=\\s*=)|(?<=nồng độ mol )CM(?![])", "g", "C M", "C"],
  ["p", "(?<![])(?:pt(?=\\s+(?:có|vô|bậc|này|đã|trên|sau|hoành|đường|tương|trở|chứa|:))|((?:giải|hệ|nghiệm của)\\s+)pt(?![]))", "g", (m) => (m[1] || "") + "phương trình", " pt|pt "],
  ["<=>²³√∥≤≥⊥", "(?<![.,])(?<!\\d )(?!(?:AM|PM|OK|PE|CV|IQ|EQ|KB|MB|GB|TB)(?![]))([A-Z]{2}(?=\\s*[=⊥∥]|\\s*\\/\\/)|[A-Z]{2,4}(?=[²³]))", "g", (m) => !has(_ABBREVIATIONS, m[1]) ? _formula(m[1]) : m[0], "//|=|²|³|∥|⊥"],
  ["", "(?<![])((?:tam giác|cạnh|đoạn|đoạn thẳng|đường thẳng|góc|tứ giác|hình vuông|hình thang|hình bình hành|hình chữ nhật|hình thoi|tia|trung điểm(?: của)?|đường cao|trung tuyến|đường chéo|phân giác|quãng đường)\\s+)([A-Z]{2,4})(?![])", "gi", (m) => isupper(m[2]) ? m[1] + _formula(m[2]) : m[0], "cạn|góc|hìn|phâ|quã|tam|tia|tru|tứ |đoạ|đườ"],
  ["<=>^|²³√≤≥", "(?<![])(W(?=[đt](?![]))|[A-Z](?=tđ|max|min|hd))(tđ|đ|t|max|min|hd)(?![])(?=\\s*(?:[\\-+=<>≥≤)/,.]|$))", "g", (m) => search(_SUM, m.input) ? `${m[1]} ${m[2] === "tđ" ? "tương đương" : m[2]}` : m[0], "W|h|m|t"],
  ["Hc", "(?<![])(?:hcn|HCN(?=\\s+(?:[A-Z]{4}|có|là)(?![])))", "g", "hình chữ nhật", "HCN|hcn"],
  ["Bb", "(?<![])(?:hbh|HBH(?=\\s+(?:[A-Z]{4}|có|là)(?![])))", "g", "hình bình hành", "HBH|hbh"],
  ["'’′ (=", "(?<![])([fyuvgh])['’′](?=\\s*[=(])", "g", "$1 phẩy", "(|="],
  ["Vv 0", "(?<![.\\-])[vV]\\.?(?=\\d+\\.\\d)", "g", "vê ", "V.0|V0|v.0|v0"],
  ["0", "(?<=[A-Z]{2})(?=\\d+\\.\\d)|(?<=\\d\\.\\d)(?=[A-Z](?![]))", "g", " ", "0.0"],
  ["-", "(?<![])([A-Z])-([BCDFGHJKLMNPQRSTVWXZ]{2,3})(?![])", "g", (m) => _formula(m[1] + m[2]), "A-|B-|C-|D-|E-|F-|G-|H-|I-|J-|K-|L-|M-|N-|O-|P-|Q-|R-|S-|T-|U-|V-|W-|X-|Y-|Z-"],
  ["0", "(?<![.\\-])(\\d{1,2})?((?:(?:He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|Br|Ag|Cd|Sn|Ba|Pt|Au|Hg|Pb|H|B|C|N|O|F|P|S|K|I|U|W|V)\\d{0,2}|[([](?:(?:He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|Br|Ag|Cd|Sn|Ba|Pt|Au|Hg|Pb|H|B|C|N|O|F|P|S|K|I|U|W|V)\\d{0,2})+[)\\]]\\d{0,2}){2,}|(?:He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|Br|Ag|Cd|Sn|Ba|Pt|Au|Hg|Pb|H|B|C|N|O|F|P|S|K|I|U|W|V)\\d{1,2})(\\d?\\+(?![]))?(?![])", "g", (m) => search(r("[\\da-z]"), m[2]) || has(["KOH", "KCN", "HCN"], m[2]) ? (m[1] ? _integer(m[1]) + " " : "") + _formula(m[2] + (m[3] || "")) : m[0], "(|A|B|C|F|H|I|K|L|M|N|O|P|S|T|U|V|W|Z|["],
  ["+-", "(?<![.\\-])((?:He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|Br|Ag|Cd|Sn|Ba|Pt|Au|Hg|Pb|H|B|C|N|O|F|P|S|K|I|U|W|V)\\d?|OH|NO3|SO4|CO3|HCO3|PO4|NH4)([+\\-])(?=[\\s,.;:)]|$)(?!\\s?\\d)", "g", (m) => m[2] === "+" || m[1].length > 1 ? _formula(m[1] + m[2]) : m[0], "A|B|C|F|H|I|K|L|M|N|O|P|S|T|U|V|W|Z"],
  ["Pp 0", "(?<![.\\-])(\\d{1,4})(p)(?=\\d{2}(?![])|(?=\\s*(?:full|hd|video|60)))", "gi", "$1 pê ", "0p"],
  ["G /", "(?<![])([357]G|[2-6]G)(?:\\s?\\/\\s?([2-6]G))+(?![])", "g", (m) => [...[...split(m[0].replaceAll(" ", ""), "/")].map((g) => `${g[0]} gờ`)].join(", "), "0G"],
  ["0", "(?<![.\\-])(?<!\\d,)(?:[A-ZĐ]{1,3}\\d{1,3}(?:[A-ZĐ]{1,2}\\d{0,2}){0,2}|[A-ZĐ]\\d{4}|\\d{1,5}(?!(?:KM2|M2|KM|KG|L|ML|W|KW|MW|GW|V|KV|KVA|HZ|J|KB|MB|GB|TB|MP|HP|BTU|UI|IU|AM|PM|H)(?![]))[A-ZĐ]{1,2}\\d{0,2})(?![\\-]|\\.\\d)", "g", _symbols, "000|0A|0B|0C|0D|0E|0F|0G|0H|0I|0J|0K|0L|0M|0N|0O|0P|0Q|0R|0S|0T|0U|0V|0W|0X|0Y|0Z|0Đ|A0|B0|C0|D0|E0|F0|G0|H0|I0|J0|K0|L0|M0|N0|O0|P0|Q0|R0|S0|T0|U0|V0|W0|X0|Y0|Z0|Đ0"],
  ["(", "(?<![])([fghFGP])\\(([a-zA-Z])\\)", "g", "$1 $2", "("],
  ["! )*+-/=×", "(\\d|(?<![])n)!(?=\\s*[=+×*/)\\-])", "g", "$1 giai thừa", "!"],
  ["<=>^|²³√≤≥", "(?<![])(\\d*)(?!ba(?![])|ca(?![])|ma(?![])|na(?![])|xa(?![])|max(?![])|[kcdmn]m(?![a-z]))(a[bcdxyz]{1,2}|[bcdkmnpqxz]{2,3}|x[yz]{1,2}|[bckmnpq][xyz]|mgh|gh|mv|at|vt|gt)(?=[²³\\^]|\\s?[\\-+=×*/)]|\\s*$|\\s[<>≥≤])", "g", (m) => search(_SUM, m.input) ? [...[...[m[1], ...[...m[2]].map((c) => _LETTERS[c.toUpperCase()])]].filter((p) => p)].join(" ") : m[0], "a|b|c|d|g|k|m|n|p|q|v|x|z"],
  ["-− (,<=>≤≥", "([=(,<>≥≤])\\s?[\\-−]\\s?(?=\\d*[a-zA-Z](?![])|∞)", "g", "$1 âm ", "( -|( −|(-|(−|, -|, −|,-|,−|< -|< −|<-|<−|= -|= −|=-|=−|> -|> −|>-|>−|≤ -|≤ −|≤-|≤−|≥ -|≥ −|≥-|≥−"],
  ["<=>^|²³√≤≥ -–−", "(?<![\\-])(\\d*[a-zA-Z][²³]?|\\d[²³]|\\))\\s?[\\-−–]\\s?(?=\\d+[a-z]{0,3}(?![])(?!-)|[a-z](?![])|\\(|√)", "g", (m) => search(_SUM, m.input) ? `${m[1]} trừ ` : m[0], "-|–|−"],
  ["5 r", "(?<![\\d.,])(\\d{1,3})[.,]5\\s?tr(?![])", "g", "$1 triệu rưỡi", "0 t|0t"],
  ["5 r", "(\\d)\\s?tr5(?![])", "g", "$1 triệu rưỡi", "r0"],
  ["r 0", "(\\d)\\s?tr(\\d{1,3})(?![])", "g", "$1 triệu $2", "r0"],
  ["r 0 đ", "(\\d)\\s?trđ(?![])", "g", "$1 triệu đồng", "rđ"],
  ["r 0", "(\\d)\\s?tr(?![])", "g", "$1 triệu", "0 t|0t"],
  ["0 yỉỷ", "(\\d)\\s?t[ỷỉy](\\d{1,3})(?![])", "g", "$1 tỷ $2", "y0|ỉ0|ỷ0"],
  ["2 Kk", "(?<![])((?:sinh|gen|thế hệ|lứa)(?![])[^.!?]{0,20}?)(?<![])2k(\\d{1,2})(?![])", "gi", "$1hai ca $2", "0k"],
  ["2 Kk", "(?<![])((?:sinh|sn|gen|thế hệ|lứa|đời|tuổi|các bạn|mấy đứa|em|bé|hội|dân|học sinh|sinh viên)\\s+(?:năm\\s+)?)2k(\\d{1,2})(?![])", "gi", "$1hai ca $2", "0k"],
  ["5 k", "(?<![.,])(\\d{1,3})k5(?![])", "g", "$1 nghìn rưỡi", "k0"],
  ["k 0", "(?<![.,])(\\d{1,3})k(\\d{1,3})(?![])", "g", "$1 nghìn $2", "k0"],
  ["$Ud $0", "(\\d|nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng)\\s?(?:\\$|US\\$|USD(?![])|usd(?![]))", "g", "$1 đô la", "$|US$|USD|usd"],
  ["U D S", "(?<![])USD(?![])", "g", "đô la", "D"],
  ["E€", "€\\s?(\\d+(?:[.,]\\d+)*)|(\\d|nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng)\\s?(?:€|EUR(?![]))", "g", (m) => `${m[1] || m[2]} ơ rô`, "0 E|0 €|0E|0€|g E|g €|gE|g€|n E|n €|nE|n€|u E|u €|uE|u€|ỉ E|ỉ €|ỉE|ỉ€|ỷ E|ỷ €|ỷE|ỷ€|€ 0|€0"],
  ["G£", "£\\s?(\\d+(?:[.,]\\d+)*)|(\\d|nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng)\\s?(?:£|GBP(?![]))", "g", (m) => `${m[1] || m[2]} bảng`, "0 G|0 £|0G|0£|g G|g £|gG|g£|n G|n £|nG|n£|u G|u £|uG|u£|£ 0|£0|ỉ G|ỉ £|ỉG|ỉ£|ỷ G|ỷ £|ỷG|ỷ£"],
  ["₩", "₩\\s?(\\d+(?:[.,]\\d+)*)", "g", (m) => `${_plain(m[1])} won`, "0"],
  ["₫đ 0", "(?<![])[₫đ]\\s?(\\d{1,3}(?:[.,]\\d{3})+|\\d{4,})(?![]|[.,]\\d)", "g", "$1 đồng", "đ 0|đ0|₫ 0|₫0"],
  ["J¥ 0¥", "¥\\s?(\\d+(?:[.,]\\d+)*)|(\\d|nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng)\\s?(?:¥|JPY(?![]))", "g", (m) => `${m[1] || m[2]} yên`, "J|¥"],
  ["0 d", "(\\d{1,3}(?:[.,]\\d{3})+)\\s?d(?![])", "g", "$1 đồng", ",00|.00"],
  ["0 DVdvđ", "(\\d|nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng)\\s?(?:VND|VNĐ|vnđ|vnd)(?![])", "g", "$1 việt nam đồng", "VND|VNĐ|vnd|vnđ"],
  ["0 đ₫", "(\\d|nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng)\\s?[đ₫](?![])", "g", "$1 đồng", "0 đ|0 ₫|0đ|0₫|g đ|g ₫|gđ|g₫|n đ|n ₫|nđ|n₫|u đ|u ₫|uđ|u₫|ỉ đ|ỉ ₫|ỉđ|ỉ₫|ỷ đ|ỷ ₫|ỷđ|ỷ₫"],
  ["ồ", "(?<![])đồng\\s+(?=việt nam đồng(?![]))", "g", "", "am"],
  ["ồ 0", "(?<![])(nghìn|ngàn|triệu|tỷ|tỉ)\\s+đồng\\s+đồng(?![])", "g", "$1 đồng", "ngh|ngà|tri|tỉ|tỷ"],
  ["5 àìệỉỷ", "(?<![])(nghìn|ngàn|triệu|tỷ|tỉ)\\s+5(?=\\s*(?:[,.;:!?)]|$)|\\s+[a-zà-ỹđ])(?!\\s+(?:nghìn|ngàn|trăm|đồng|triệu))", "g", "$1 rưỡi", "ngh|ngà|tri|tỉ|tỷ"],
  ["/½", "(?<![/.,\\-])(\\d{1,2})(?:\\s+1\\/2|\\s?½)\\s*(chén|bát|cốc|ly|muỗng|thìa|lít|kg|ký|cân|giờ|tiếng|ngày|tháng|năm|mét|m|km|củ|quả|trái|gói|hộp)(?![])", "g", "$1 $2 rưỡi", " 0/|½"],
  ["0", "(?<![.,/\\-])(?<!phòng )(?<!lớp )(?<!căn )[1-9]\\d{0,2}(?:\\s\\d{3})+(?![/\\-]|[.,]\\d|\\s\\d)", "g", (m) => _integer(m[0].replaceAll(" ", "")), "000"],
  [", 0", "(?<![.,])(\\d{1,3}(?:,\\d{3})+)(?=,?\\s+[a-zà-ỹđ]|\\s?đ(?:|ồng|ô la)(?![]))(?!\\s*(?:ki lô mét|ki lô gam|ki lô|km|mét|cm|mm|m|kg|ký|cân|gam|gr|g|tấn|tạ|yến|lạng|lít|ml|l|ha|inch|độ|°C)(?![]))", "g", (m) => _integer(m[0].replaceAll(",", "")), ",00"],
  [", 0", "(?<![.,])(?<whole>0|[1-9]\\d{0,2}),(?<part>\\d{3})(?=\\s?(?:ki lô mét|ki lô gam|ki lô|km|mét|cm|mm|m|kg|ký|cân|gam|gr|g|tấn|tạ|yến|lạng|lít|ml|l|ha|inch|độ|°C|nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng|mmHg|mmhg|kcal|Kcal|Mbps|mbps|Gbps|Kbps|kbps|mmol|μmol|µmol|km²|km2|km³|km3|dm²|dm2|dm³|dm3|cm²|cm2|cm³|cm3|mm²|mm2|mm³|mm3|Km²|Km2|Km³|Km3|KM²|KM2|KM³|KM3|ft²|ft2|ft³|ft3|mi²|mi2|mi³|mi3|mcg|kWh|KWh|kwh|MWh|kVA|KVA|mAh|mah|kHz|KHz|MHz|Mhz|GHz|Ghz|kPa|MPa|atm|cal|Cal|fps|rpm|bpm|ppm|BTU|GWh|TWh|kWp|mol|lbs|mph|m²|m2|m³|m3|M2|M²|km|Km|KM|dm|cm|mm|nm|µm|μm|kg|Kg|KG|gr|mg|µg|μg|ha|ml|mL|ML|Ml|dl|dL|cc|kW|KW|kw|MW|mW|GW|Wh|kV|KV|mV|mA|Ah|kΩ|Hz|hz|HZ|Pa|kJ|KB|kB|MB|Mb|mb|GB|Gb|gb|TB|Tb|tb|MP|px|dB|HP|hp|Nm|kN|lm|Wp|UI|ms|ph|IU|oz|lb|ft|mi|°C|°c|ºC|°F|°K|m|g|l|L|W|w|V|v|Ω|J|s|h|p|℃|°|%|‰)(?![])|\\s?%)", "g", _comma, ",00"],
  [", 0", "(?<![.,])(?<whole>0),(?<part>\\d{3})(?![\\d,.]\\d|\\d)", "g", _comma, ",00"],
  ["/", "\\s*\\/\\/\\s*(?=[A-Z]{2}(?![]))", "g", " song song với ", "//"],
  ["√", "√\\s?(?=[\\d(])", "g", "căn bậc hai của ", "√"],
  ["^ 0", "(?<=[)])\\^\\(?(-?\\d+)\\)?", "g", (m) => m[1] === "2" && search(r("[a-zA-Z)]$"), m.input.slice(0, m.index)) ? " bình phương" : " mũ " + m[1].replaceAll("-", "trừ "), "0"],
  ["÷", "(\\d+(?:[.,]\\d+)*|\\))\\s?÷\\s?(?=\\d+(?:[.,]\\d+)*|\\()", "g", "$1 chia ", "÷"],
  ["0 YyÁÙáùỒồ", "(?<![])((?:ngày|tháng|mùng|mồng)\\s+)0(?=[1-9](?![]))", "gi", "$1", "mùn|mồn|ngà|thá"],
  ["= -–− /", "(\\d+\\/\\d+)\\s+[\\-−–]\\s+(?=\\d+(?:\\/\\d+)?(?![]))", "g", (m) => `${m[1]} trừ `, " "],
  ["/ =", "(?<![/.,])(\\d{1,2})\\/(\\d{1,2})(?=\\s?(?:π|[a-zA-Z]{1,3}[²³]|[a-z](?![])|\\())", "g", (m) => `${_fraction(parseInt(m[1], 10), parseInt(m[2], 10))} `, "/"],
  ["~∽", "(?<=[A-Z]{3})\\s?[~∽]\\s?(?=[Δ∆]?[A-Z]{3})", "g", " đồng dạng với ", "~|∽"],
  ["/", "(?<![])((?:1\\d|2[01])\\d\\d)\\/(\\d\\d(?:\\d\\d)?)(?![/\\-])", "g", _season, "000"],
  ["? -–", "(\\d{3,4})\\?\\s?[\\-–]\\s?(?=\\d{3,4}(?![]))", "g", "$1 đến ", "0"],
  ["-– ă á", "((?<![])năm \\d{3,4})\\s[\\-–]\\s(?=\\d{1,2} tháng \\d)", "g", "$1 đến ", " "],
  ["-~–—− /", "(?<![/.,\\-])((?:0?[1-9]|[12]\\d|3[01])\\/(?:0?[1-9]|1[0-2])(?:\\/(?:1\\d|2[01])\\d\\d)?)\\s*[\\-–—−~]\\s*(?=(?:0?[1-9]|[12]\\d|3[01])\\/(?:0?[1-9]|1[0-2])(?!\\d))", "g", "$1 đến ", "/"],
  ["-~–—−", "(?<![])((?:1\\d|2[01])\\d\\d)\\s*[\\-–—−~]\\s*(?=(?:(?:1\\d|2[01])\\d\\d|(?:0?[1-9]|1[0-2])\\/(?:1\\d|2[01])\\d\\d|nay|hiện nay)(?![]))", "g", "$1 đến ", "00"],
  ["-~–—−", "(?<![/.,\\-])((?:0?[1-9]|1[0-2])[/.](?:1[6-9]|20)\\d\\d)\\s*[\\-–—−~]\\s*(?=(?:(?:0?[1-9]|1[0-2])[/.])?(?:1[6-9]|20)\\d\\d(?![]))", "g", "$1 đến ", "00"],
  ["12", "(?<![/.,\\-])(?<day>\\d{1,2})\\s?(?<sign>[/.\\-])\\s?(?<month>\\d{1,2})\\s?(?:\\2)\\s?(?<year>(?:1\\d|2[01])\\d\\d)(?![]|[/.,\\-]\\d)", "g", _date, "- 0|-0|. 0|.0|/ 0|/0"],
  ["12", "(?<![/.,\\-])(?<year>(?:1\\d|2[01])\\d\\d)(?<sign>[/.\\-])(?<month>0?[1-9]|1[0-2])(?:\\2)(?<day>0?[1-9]|[12]\\d|3[01])(?![]|[/.,\\-]\\d)", "g", _date, "00-|00.|00/"],
  ["/", "(?<![/.,\\-])(?<!hẻm )(?<!ngõ )(?<!ngách )(?<!số )(?<!kiệt )(?<!nhà )(?<day>0?[1-9]|[12]\\d|3[01])\\/(?<month>0?[1-9]|1[0-2])\\/(?<year>\\d\\d)(?![]|[/.,\\-]\\d)", "g", _date, "/00"],
  ["Yy 0 Àà", "(?<=ngày )(?<day>0?[1-9]|[12]\\d|3[01])(?<sign>[.\\-])(?<month>0?[1-9]|1[0-2])(?:\\2)(?<year>\\d\\d)(?![]|[/.,\\-]\\d)", "gi", _date, "0-|0."],
  ["-~–—− /", "(?<![/.,\\-])(0?[1-9]|[12]\\d|3[01])\\s*[\\-–—−~]\\s*(0?[1-9]|[12]\\d|3[01])\\/(0?[1-9]|1[0-2])(?:\\/((?:1\\d|2[01])\\d\\d))?(?![]|[/.,\\-]\\d)", "g", _days, "/"],
  ["/ Yy", "(?<![])(ngày\\s+(?:(?:0?[1-9]|[12]\\d|3[01])\\s*(?:,|và|&|-)\\s*)+)(0?[1-9]|[12]\\d|3[01])\\/(0?[1-9]|1[0-2])(?![]|[/.,\\-]\\d)", "gi", (m) => `${m[1]}${parseInt(m[2], 10)} tháng ${_month(m[3])}`, "&|,|-|và"],
  ["-/", "(?<![/.,\\-])(?<month>0?[1-9]|1[0-2])\\s?[/\\-]\\s?(?<year>(?:1[6-9]|20)\\d\\d)(?![]|[/.,\\-]\\d)", "g", _month_year, "000"],
  ["29", "(?<![/.,\\-])(?<month>0?[1-9]|1[0-2])\\.(?<year>(?:19|20)\\d\\d)(?![]|[/.,\\-]\\d)", "g", _month_year, "0.0"],
  ["/ Áá", "(?<![])(tháng\\s+(?:0?[1-9]|1[0-2]))\\/(\\d\\d)(?![]|[/.,\\-]\\d)", "gi", "$1 năm 20$2", "hán"],
  ["0 EYeyÔôỄễ", "(?<![])((?:ngày|hôm|sale|deal|lễ)\\s+)(0?[1-9]|[12]\\d|3[01])\\.(0?[1-9]|1[0-2])(?![]|[/.,\\-]\\d)", "gi", (m) => `${m[1]}${parseInt(m[2], 10)} tháng ${_month(m[3])}`, "dea|hôm|lễ|ngà|sal"],
  ["0", "(?<![])((?:hoa|quà|tiệc|mừng|chúc mừng|ưu đãi|khuyến mãi|nghỉ|đồng giá|sự kiện|chương trình|thiệp|set|combo|siêu)\\s+)(14\\.2|8\\.3|30\\.4|2\\.9|20\\.10|20\\.11|24\\.12|25\\.12|9\\.9|10\\.10|11\\.11|12\\.12)(?![]|[.,]\\d)", "gi", (m) => `${m[1]}${split(m[2], ".")[0]} tháng ${_month(split(m[2], ".")[1])}`, "chú|chư|com|hoa|khu|mừn|ngh|quà|set|siê|sự |thi|tiệ|đồn|ưu "],
  ["0", "(?<![])((?:sáng|trưa|chiều|tối|đêm|từ|đến|tới|trước|sau|hết|dịp)\\s+)(0?[1-9]|[12]\\d|3[01])\\.(0?[1-9]|1[0-2])(?=\\s*(?:[,;!?)]|\\.?$|\\.\\s|-|–|đến|tới))", "gi", (m) => `${m[1]}${parseInt(m[2], 10)} tháng ${_month(m[3])}`, "0."],
  ["ĂăẬậỮữỶỷ 0 Ss", "(?<![])((?:thập niên|thập kỷ|những năm|năm)\\s+)(\\d(?:\\d(?:\\d0)?|0))s(?![])", "gi", "$1$2", "nhữ|năm|thậ"],
  ["s 289", "(?<![])((?:1[89]|20)\\d0)s(?![])", "g", "những năm $1", "0s"],
  ["-~–—−", "(?<![])((?:1\\d|2[01])\\d\\d)\\s*[\\-–—−~]\\s*(\\d\\d)(?![])(?![./%\\-]|\\s?(?:mmHg|mmhg|kcal|Kcal|Mbps|mbps|Gbps|Kbps|kbps|mmol|μmol|µmol|km²|km2|km³|km3|dm²|dm2|dm³|dm3|cm²|cm2|cm³|cm3|mm²|mm2|mm³|mm3|Km²|Km2|Km³|Km3|KM²|KM2|KM³|KM3|ft²|ft2|ft³|ft3|mi²|mi2|mi³|mi3|mcg|kWh|KWh|kwh|MWh|kVA|KVA|mAh|mah|kHz|KHz|MHz|Mhz|GHz|Ghz|kPa|MPa|atm|cal|Cal|fps|rpm|bpm|ppm|BTU|GWh|TWh|kWp|mol|lbs|mph|m²|m2|m³|m3|M2|M²|km|Km|KM|dm|cm|mm|nm|µm|μm|kg|Kg|KG|gr|mg|µg|μg|ha|ml|mL|ML|Ml|dl|dL|cc|kW|KW|kw|MW|mW|GW|Wh|kV|KV|mV|mA|Ah|kΩ|Hz|hz|HZ|Pa|kJ|KB|kB|MB|Mb|mb|GB|Gb|gb|TB|Tb|tb|MP|px|dB|HP|hp|Nm|kN|lm|Wp|UI|ms|ph|IU|oz|lb|ft|mi|°C|°c|ºC|°F|°K|m|g|l|L|W|w|V|v|Ω|J|s|h|p|℃|°|%|‰)(?![])|\\s+(?:ngày|tuần|tháng|năm|lần|giờ|tiếng|phút|giây|người|tuổi|cái|chiếc|con|quả|bữa|viên|trang|câu|bài|điểm|phòng|tầng|cuốn|quyển|chai|ly|cốc|thìa|muỗng|độ|nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng|học sinh|đêm|buổi|bước|khách|chỗ|ghế|màu|loại|kiểu|size|món|suất|phần|hộp|gói|thùng|bao|túi|cây|bông|trái|củ|miếng|lát|nhánh|tép|bó|giọt|ca|vụ|đợt|chuyến|xe|căn|nhà|hộ|gia đình|em|bé|bạn|anh|chị|nhân viên|công nhân|sinh viên|thành viên|đại biểu|đội|nhóm|lớp|tổ|bàn|dòng|từ(?! (?:phút|đầu|khi|lúc|tay|chấm|hiệp))|chữ|ký tự|số|km|cây số|mét|cân|ký|kí|lạng|gam|lít|tấn|tạ|yến|sào|mẫu|công|héc ta|phần trăm|inch|bậc|cấp|giai đoạn|vòng|hiệp|trận|bàn thắng|đô|chục|tá|đôi|cặp|bộ|tín chỉ|môn|tiết|cổ phiếu|sản phẩm|đơn|kiện|bình|ống|vỉ|liều|mũi|nhịp|nơi|vị trí|dặm|hải lý|vạn|k|tr)(?![]))", "g", _years, "00"],
  ["Rr 0", "(?<![])((?:mai|lúc|tầm|khoảng|đến|tới|từ|trước|sau|hẹn|sáng|trưa|chiều|tối|nay)\\s+)(\\d{1,2})r(?![])", "gi", "$1$2 rưỡi", "0r"],
  ["7 / 4", "(?<![\\d/])24h?\\/7(?![\\d/])", "g", "hai mươi bốn trên bảy", "/"],
  ["0 Mm", "(?<![.,:/\\-])(?<hour>\\d{1,2})(?:[:hg](?<minute>[0-5]\\d))?\\s?(?<half>[AaPp])\\.?[Mm](?![])\\.?(?!\\s?pe(?![]))", "g", _half_day, "A.M|A.m|AM|Am|P.M|P.m|PM|Pm|a.M|a.m|aM|am|p.M|p.m|pM|pm"],
  [": ú", "(?<![])([Pp]hút(?:\\s+thứ)?\\s+)(\\d{1,3}):([0-5]\\d)(?![:])", "g", (m) => `${m[1]}${parseInt(m[2], 10)} giây ${parseInt(m[3], 10)}`, " "],
  [":", "(?<![.,:/\\-])(\\d{1,2}):([0-5]\\d):([0-5]\\d)(?![:])", "g", (m) => `${parseInt(m[1], 10)} giờ ${parseInt(m[2], 10)} phút ${parseInt(m[3], 10)} giây`, "0"],
  ["0", "(?<![.,:/\\-])(\\d{1,2})[hg]\\s?(\\d{1,2})\\s?[mp'’:]\\s?(\\d{1,2})(?:s|''|\")?(?![])", "g", (m) => `${parseInt(m[1], 10)} giờ ${parseInt(m[2], 10)} phút ${parseInt(m[3], 10)} giây`, "0g|0h"],
  ["ú ờ 0", "(\\d\\s+giờ)\\s+00?\\s+phút(?!\\s+\\d+\\s+giây)", "g", "$1", "iờ "],
  ["ú ờ 0", "(\\d\\s+giờ\\s+)0(?=\\d\\s+phút)", "g", "$1", "iờ "],
  ["-~–—−", "(?<![.,:/\\-])(\\d{1,2}[hg:](?:[0-5]\\d)?)\\s*[\\-–—−~]\\s*(?=\\d{1,2}[hg:][0-5]\\d(?![]))", "g", "$1 đến ", "00"],
  ["0 ,vếớ", "(?<![.,/\\-])([01]?\\d|2[0-4])g(?=\\s*(?:đến|tới|và|,)\\s+\\d{1,2}(?:[gh][0-5]\\d|h|\\s?giờ)(?![]))", "g", "$1 giờ", "0g"],
  ["0 g", "(?<![])((?:[Đđ][Ếế][Nn]|[Tt][Ớớ][Ii]|[Tt][Ừừ]|[Tt][Rr][Ưư][Ớớ][Cc]|[Ss][Aa][Uu]|[Kk][Hh][Oo][Ảả][Nn][Gg]|[Tt][Ầầ][Mm])\\s+)([01]?\\d|2[0-4])g(?=\\s*(?:[,.;!?)]|$|(?:nha|nhé|ạ|nghen|là|thì|mới|sẽ|em|anh|chị|cô|hôm|ngày|mỗi|hằng|hàng|thứ)(?![])))", "g", "$1$2 giờ", "0g"],
  ["0", "(?<![.,:/\\-])(\\d{1,3})\\s?h\\s?([0-5]\\d|\\d)(?:\\s?(?:'|’|′|phút|ph|p)(?![]))?(?![:]|[.,/]\\d)", "g", _clock, "h 0|h0"],
  ["0 g", "(?<![.,:/\\-])([01]?\\d|2[0-4])g([0-5]\\d)(?:\\s?(?:'|’|′|phút|ph|p)(?![]))?(?![:]|[.,/]\\d)", "g", _clock, "0g"],
  ["ÚúỒồ 0", "(?<![])((?:lúc|hồi)\\s+)(\\d{1,2})g(?![])", "gi", "$1$2 giờ", "0g"],
  ["0 g", "(?<![.,/\\-])(\\d{1,2})g(?=\\s+(?:sáng|trưa|chiều|tối|đêm|khuya|kém|rưỡi|đúng)(?![]))", "g", "$1 giờ", "0g"],
  ["0 g", "((?<![])\\d{1,2}(?:g\\d\\d|h|\\sgiờ(?:\\s\\d+)?(?:\\sphút)?)\\s*(?:-|–|đến|tới|và|,|hoặc)\\s*)(\\d{1,2})g(?![])", "g", "$1$2 giờ", "0g"],
  ["Úú 0 Ll", "(?<![])(lúc\\s+)(\\d{1,2})\\.([0-5]\\d)(?![]|[.,]\\d)", "gi", (m) => `${m[1]}${parseInt(m[2], 10)} giờ` + (m[3] !== "00" ? ` ${parseInt(m[3], 10)} phút` : ""), ".0"],
  ["-~–—−", "(?<![.,/:\\-])(\\d{1,2})\\s*[\\-–—−~]\\s*(?=\\d{1,2}(?:h|:\\d\\d|\\s?giờ)(?![]))", "g", "$1 đến ", "0"],
  ["-~–—−", "(\\d{1,2}(?:h|\\sgiờ(?:\\s\\d{1,2}\\sphút)?))\\s*[\\-–—−~]\\s*(?=\\d{1,2}(?:h|:\\d\\d|\\s?giờ))", "g", "$1 đến ", "0 |0h"],
  ["0", "(?<![.,/\\-])(\\d{1,3}(?:[.,]\\d+)?)\\s?[hH](?![])", "g", "$1 giờ", "H|h"],
  [": -~–—−", "(?<![.,:/\\-])(?<a>\\d{1,3}):(?<b>[0-5]\\d)\\s*[\\-–—−~]\\s*(?=\\d{1,2}:[0-5]\\d)", "g", (m) => _colon(m) + " đến ", "0"],
  ["-~–—− ờ", "(giờ(?:\\s\\d{1,2}\\sphút)?\\s(?:sáng|trưa|chiều|tối|đêm))\\s*[\\-–—−~]\\s*(?=\\d{1,2}\\s?(?:giờ|h|:))", "g", "$1 đến ", "0 :|0 g|0 h|0:|0g|0h"],
  [":", "(?<![.,:/\\-])(?<a>\\d+(?:[.,]\\d+)?)(?::|\\s:\\s)(?<b>\\d+(?:[.,]\\d+)?)(?![]|[:/]\\d)", "g", _colon, "0"],
  ["'’′", "(?<!['’.,/])(\\d{1,3})['’′](?=[\\s.,;!?)/]|$)", "g", _minutes, "0"],
  ["0 m t", "(\\d{1,2})m(?=\\s+tuổi(?![]))", "g", "$1 tháng", "0m "],
  ["0 m", "(?<![])((?:[Bb]é|con|cháu|[Tt]rẻ)\\s+(?:được\\s+|mới\\s+)?)(\\d{1,2})m(?=\\s*(?:[,;!?)]|\\.?$|\\.\\s)|\\s+(?:rồi|mà|thì|bị|ăn|uống|nặng|biết|chưa|nhà)(?![]))", "g", "$1$2 tháng", "0m"],
  ["0 wW", "(?<![])((?:thai|bầu|mẹ bầu)\\s+(?:được\\s+|đến\\s+|tầm\\s+|đang\\s+)?)(\\d{1,2})w(?![])", "gi", "$1$2 tuần", " "],
  ["x× 0", "(độ(?:\\s?[CF])?|°[CF]?)\\s?[x×]\\s?(?=\\d+\\s?(?:p|ph|phút|['’′]|h|giờ|tiếng)(?![]))", "g", "$1 trong ", "°|độ"],
  ["x 0 ,", "(\\d,\\d+)x(?![]|\\s?\\d)", "g", "$1 lần", "0x"],
  ["(", "(?<![])((?:bé|con|cháu|trẻ|em|gái|trai|nam|nữ|cụ|ông|bà)(?![])[^.,;!?()]{0,20}\\()(\\d{1,2})t(?=\\))", "gi", "$1$2 tuổi", "("],
  ["+ m", "(?<![])(\\d{1,2})m\\+(?![])", "g", "$1 tháng trở lên", "+"],
  ["Ff", "(\\d)\\s?mcf(?![])", "gi", "$1 muỗng cà phê", "0"],
  ["0 ms", "(\\d)\\s?(?:tbsp|mc)(?![])", "g", "$1 muỗng canh", "mc|tbs"],
  ["s p 0", "(\\d)\\s?tsp(?![])", "g", "$1 muỗng cà phê", "sp"],
  ["x 0", "(\\d(?:[.,]\\d)?)x(?=\\s+\\d+\\s?(?:MP|mm)(?![]))", "g", "$1 ích,", "x "],
  ["A ,", "(\\d,\\d+)\\s?A(?![])", "g", "$1 am pe", ",0"],
  ["U / Ll", "(\\d)\\s?U(?=\\/(?:L|l|ml|mL)(?![]))", "g", "$1 u", "/"],
  ["/ Ldl", "(\\d)\\s?ng\\/(m[lL]|d[lL])(?![])", "g", (m) => `${m[1]} na nô gam trên ${_UNITS[m[2]]}`, "g/"],
  ["= N", "(\\d)\\s?N(?![])(?=[^]*$|\\s*[.,;)])", "g", (m) => search(r("(?<![])[FPTN][]{0,3}\\s*="), m.input) ? `${m[1]} niu tơn` : m[0], "0"],
  ["0", "(?<![.,])([1-9]\\d)t(?![])", "g", "$1 tuổi", "0t"],
  ["0", "(?<![])((?:bé|con|cháu|trẻ|em|gái|trai|nam|nữ)\\s+)(\\d)t(?![])", "gi", "$1$2 tuổi", "0t"],
  ["0", "(?<![])((?:xe|tải|tải trọng|trọng tải|trọng lượng|khối lượng|nặng|hàng|chở|chứa)\\s+(?:trên\\s+|dưới\\s+|hơn\\s+|từ\\s+)?)(\\d{1,3}(?:[.,]\\d)?)\\s?t(?![])", "gi", "$1$2 tấn", "chở|chứ|hàn|khố|nặn|trọ|tải|xe"],
  ["0 ÊÒêòỚớỦủỪừ", "(?<![])((?:dưới|trên|từ|đủ|tròn|lên)\\s+)(\\d{1,2})t(?![])", "gi", "$1$2 tuổi", "0t"],
  ["/ 5", "(?<![\\d/])50\\/50(?![\\d/])", "g", "năm mươi năm mươi", "00/"],
  ["Xx× 0", "(?<![])(viên|gói|ống|giọt|muỗng|thìa|miếng|ml|mg|g|lần|nhát|xịt|lần\\/ngày|viên\\/ngày)\\s*[x×X]\\s*(?=\\d)", "g", "$1, ", "g|giọ|gói|lần|mg|miế|ml|muỗ|nhá|thì|viê|xịt|ống"],
  ["Xx 0", "(?<![])((?:gấp|tăng|nhanh|nhân|lãi|mạnh|rẻ|cao|hơn)\\s+(?:gấp\\s+|hơn\\s+)?\\d+(?:[.,]\\d+)?)\\s?[xX](?![])(?!\\s?\\d)", "gi", "$1 lần", "cao|gấp|hơn|lãi|mạn|nha|nhâ|rẻ|tăn"],
  ["x 6789", "(?<![])([6-9])x(?![])(?!\\s?\\d)", "g", "$1 ích", "0x"],
  ["*Xx× 0", "(\\d\\s?(?:mmHg|mmhg|kcal|Kcal|Mbps|mbps|Gbps|Kbps|kbps|mmol|μmol|µmol|km²|km2|km³|km3|dm²|dm2|dm³|dm3|cm²|cm2|cm³|cm3|mm²|mm2|mm³|mm3|Km²|Km2|Km³|Km3|KM²|KM2|KM³|KM3|ft²|ft2|ft³|ft3|mi²|mi2|mi³|mi3|mcg|kWh|KWh|kwh|MWh|kVA|KVA|mAh|mah|kHz|KHz|MHz|Mhz|GHz|Ghz|kPa|MPa|atm|cal|Cal|fps|rpm|bpm|ppm|BTU|GWh|TWh|kWp|mol|lbs|mph|m²|m2|m³|m3|M2|M²|km|Km|KM|dm|cm|mm|nm|µm|μm|kg|Kg|KG|gr|mg|µg|μg|ha|ml|mL|ML|Ml|dl|dL|cc|kW|KW|kw|MW|mW|GW|Wh|kV|KV|mV|mA|Ah|kΩ|Hz|hz|HZ|Pa|kJ|KB|kB|MB|Mb|mb|GB|Gb|gb|TB|Tb|tb|MP|px|dB|HP|hp|Nm|kN|lm|Wp|UI|ms|ph|IU|oz|lb|ft|mi|°C|°c|ºC|°F|°K|m|g|l|L|W|w|V|v|Ω|J|s|h|p|℃|°|%|‰)?|[)²³])\\s?[xX×*]\\s?(?=[\\d(])", "g", "$1 nhân ", "* (|* 0|*(|*0|X (|X 0|X(|X0|x (|x 0|x(|x0|× (|× 0|×(|×0"],
  ["x 0", "(?<=[a-zà-ỹđ] )x(?!86(?![])|64(?![])|32(?![]))(\\d{1,3})(?![\\-]|[.,]\\d)", "g", (m) => !has(m.input, "=") ? `nhân ${m[1]}` : m[0], "x0"],
  ["x× 0", "(?<=[a-zà-ỹđ)]) [x×] (?=\\d)", "g", " nhân ", "x |× "],
  ["0 Kkm", "(?<![])(\\d{1,2})\\s?(km|kg|m|Km|Kg)\\s?(\\d{1,2})(?![])(?![.,]\\d|\\s?(?:cm|mm|g|m)(?![]))", "g", _measure, "0 K|0 k|0 m|0K|0k|0m"],
  ["°º", "(\\d)\\s?[°º]\\s?(\\d)(?!\\d)", "g", "$1 độ $2", "0"],
  ["0", "(?<![])((?:sốt|nhiệt độ|nóng|lạnh|nước|lên|xuống|tới|đến|còn|khoảng)\\s+-?\\d{1,3}(?:[.,]\\d)?)\\s?C(?![])", "gi", "$1 độ xê", "còn|kho|lên|lạn|nhi|nón|nướ|sốt|tới|xuố|đến"],
  ["-~–—− AVWz", "(?<![.,/\\-])(\\d+(?:[.,]\\d+)*\\s?(?:V|Hz|W|kW|A|Ah|mAh|v|w))\\s*[\\-–—−~]\\s*(?=\\d+(?:[.,]\\d+)*\\s?(?:V|Hz|W|kW|A|Ah|mAh)(?![]))", "g", "$1, ", "0"],
  ["-~–—−", "(?<![.,/\\-])(\\d+(?:[.,]\\d+)*\\s?(?:(?:nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng|mmHg|mmhg|kcal|Kcal|Mbps|mbps|Gbps|Kbps|kbps|mmol|μmol|µmol|km²|km2|km³|km3|dm²|dm2|dm³|dm3|cm²|cm2|cm³|cm3|mm²|mm2|mm³|mm3|Km²|Km2|Km³|Km3|KM²|KM2|KM³|KM3|ft²|ft2|ft³|ft3|mi²|mi2|mi³|mi3|mcg|kWh|KWh|kwh|MWh|kVA|KVA|mAh|mah|kHz|KHz|MHz|Mhz|GHz|Ghz|kPa|MPa|atm|cal|Cal|fps|rpm|bpm|ppm|BTU|GWh|TWh|kWp|mol|lbs|mph|m²|m2|m³|m3|M2|M²|km|Km|KM|dm|cm|mm|nm|µm|μm|kg|Kg|KG|gr|mg|µg|μg|ha|ml|mL|ML|Ml|dl|dL|cc|kW|KW|kw|MW|mW|GW|Wh|kV|KV|mV|mA|Ah|kΩ|Hz|hz|HZ|Pa|kJ|KB|kB|MB|Mb|mb|GB|Gb|gb|TB|Tb|tb|MP|px|dB|HP|hp|Nm|kN|lm|Wp|UI|ms|ph|IU|oz|lb|ft|mi|°C|°c|ºC|°F|°K|m|g|l|L|W|w|V|v|Ω|J|s|h|p|℃|°|%|‰)\\s?(?:đ(?:ồng|ô la))?)?)\\s*[\\-–—−~]\\s*(?=\\d+(?:[.,]\\d+)*\\s?(?:nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng|đô la|mmHg|mmhg|kcal|Kcal|Mbps|mbps|Gbps|Kbps|kbps|mmol|μmol|µmol|km²|km2|km³|km3|dm²|dm2|dm³|dm3|cm²|cm2|cm³|cm3|mm²|mm2|mm³|mm3|Km²|Km2|Km³|Km3|KM²|KM2|KM³|KM3|ft²|ft2|ft³|ft3|mi²|mi2|mi³|mi3|mcg|kWh|KWh|kwh|MWh|kVA|KVA|mAh|mah|kHz|KHz|MHz|Mhz|GHz|Ghz|kPa|MPa|atm|cal|Cal|fps|rpm|bpm|ppm|BTU|GWh|TWh|kWp|mol|lbs|mph|m²|m2|m³|m3|M2|M²|km|Km|KM|dm|cm|mm|nm|µm|μm|kg|Kg|KG|gr|mg|µg|μg|ha|ml|mL|ML|Ml|dl|dL|cc|kW|KW|kw|MW|mW|GW|Wh|kV|KV|mV|mA|Ah|kΩ|Hz|hz|HZ|Pa|kJ|KB|kB|MB|Mb|mb|GB|Gb|gb|TB|Tb|tb|MP|px|dB|HP|hp|Nm|kN|lm|Wp|UI|ms|ph|IU|oz|lb|ft|mi|°C|°c|ºC|°F|°K|m|g|l|L|W|w|V|v|Ω|J|s|h|p|℃|°|%|‰)(?![²³]))", "g", "$1 đến ", "0"],
  ["/ 0", "(\\d\\s?(?:mmHg|mmhg|kcal|Kcal|Mbps|mbps|Gbps|Kbps|kbps|mmol|μmol|µmol|km²|km2|km³|km3|dm²|dm2|dm³|dm3|cm²|cm2|cm³|cm3|mm²|mm2|mm³|mm3|Km²|Km2|Km³|Km3|KM²|KM2|KM³|KM3|ft²|ft2|ft³|ft3|mi²|mi2|mi³|mi3|mcg|kWh|KWh|kwh|MWh|kVA|KVA|mAh|mah|kHz|KHz|MHz|Mhz|GHz|Ghz|kPa|MPa|atm|cal|Cal|fps|rpm|bpm|ppm|BTU|GWh|TWh|kWp|mol|lbs|mph|m²|m2|m³|m3|M2|M²|km|Km|KM|dm|cm|mm|nm|µm|μm|kg|Kg|KG|gr|mg|µg|μg|ha|ml|mL|ML|Ml|dl|dL|cc|kW|KW|kw|MW|mW|GW|Wh|kV|KV|mV|mA|Ah|kΩ|Hz|hz|HZ|Pa|kJ|KB|kB|MB|Mb|mb|GB|Gb|gb|TB|Tb|tb|MP|px|dB|HP|hp|Nm|kN|lm|Wp|UI|ms|ph|IU|oz|lb|ft|mi|°C|°c|ºC|°F|°K|m|g|l|L|W|w|V|v|Ω|J|s|h|p|℃|°|%|‰))\\s?\\/\\s?(?=(?:100|1000|1\\.000|10|50|30|1)\\s?(?:g|ml|mL|km|kg|l|L|m2|m²|ha)(?![]))", "g", "$1 trên ", "0 L|0 g|0 h|0 k|0 l|0 m|0L|0g|0h|0k|0l|0m"],
  ["/", "(\\d+(?:[.,]\\d+)*\\s?(?:mmHg|mmhg|kcal|Kcal|Mbps|mbps|Gbps|Kbps|kbps|mmol|μmol|µmol|km²|km2|km³|km3|dm²|dm2|dm³|dm3|cm²|cm2|cm³|cm3|mm²|mm2|mm³|mm3|Km²|Km2|Km³|Km3|KM²|KM2|KM³|KM3|ft²|ft2|ft³|ft3|mi²|mi2|mi³|mi3|mcg|kWh|KWh|kwh|MWh|kVA|KVA|mAh|mah|kHz|KHz|MHz|Mhz|GHz|Ghz|kPa|MPa|atm|cal|Cal|fps|rpm|bpm|ppm|BTU|GWh|TWh|kWp|mol|lbs|mph|m²|m2|m³|m3|M2|M²|km|Km|KM|dm|cm|mm|nm|µm|μm|kg|Kg|KG|gr|mg|µg|μg|ha|ml|mL|ML|Ml|dl|dL|cc|kW|KW|kw|MW|mW|GW|Wh|kV|KV|mV|mA|Ah|kΩ|Hz|hz|HZ|Pa|kJ|KB|kB|MB|Mb|mb|GB|Gb|gb|TB|Tb|tb|MP|px|dB|HP|hp|Nm|kN|lm|Wp|UI|ms|ph|IU|oz|lb|ft|mi|°C|°c|ºC|°F|°K|m|g|l|L|W|w|V|v|Ω|J|s|h|p|℃|°|%|‰)|[A-Z])\\s?\\/\\s?(?=\\d+(?:[.,]\\d+)*\\s?(?:mmHg|mmhg|kcal|Kcal|Mbps|mbps|Gbps|Kbps|kbps|mmol|μmol|µmol|km²|km2|km³|km3|dm²|dm2|dm³|dm3|cm²|cm2|cm³|cm3|mm²|mm2|mm³|mm3|Km²|Km2|Km³|Km3|KM²|KM2|KM³|KM3|ft²|ft2|ft³|ft3|mi²|mi2|mi³|mi3|mcg|kWh|KWh|kwh|MWh|kVA|KVA|mAh|mah|kHz|KHz|MHz|Mhz|GHz|Ghz|kPa|MPa|atm|cal|Cal|fps|rpm|bpm|ppm|BTU|GWh|TWh|kWp|mol|lbs|mph|m²|m2|m³|m3|M2|M²|km|Km|KM|dm|cm|mm|nm|µm|μm|kg|Kg|KG|gr|mg|µg|μg|ha|ml|mL|ML|Ml|dl|dL|cc|kW|KW|kw|MW|mW|GW|Wh|kV|KV|mV|mA|Ah|kΩ|Hz|hz|HZ|Pa|kJ|KB|kB|MB|Mb|mb|GB|Gb|gb|TB|Tb|tb|MP|px|dB|HP|hp|Nm|kN|lm|Wp|UI|ms|ph|IU|oz|lb|ft|mi|°C|°c|ºC|°F|°K|m|g|l|L|W|w|V|v|Ω|J|s|h|p|℃|°|%|‰|am pe)(?![]))(?!\\d+\\s?h(?![]))", "g", "$1, ", "/ 0|/0"],
  ["/", "(\\d+\\/\\d+)([A-Z])(?![])", "g", "$1 $2", "0A|0B|0C|0D|0E|0F|0G|0H|0I|0J|0K|0L|0M|0N|0O|0P|0Q|0R|0S|0T|0U|0V|0W|0X|0Y|0Z"],
  ["/", "(?<![/.,\\-])\\d{1,4}[A-Z]?(?:\\/\\d{1,4}[A-Z]?){2,3}(?![/])", "g", (m) => m[0].replaceAll("/", " trên "), "/0"],
  ["/ 568", "(?<![/.,\\-])(\\d{1,2})\\s?\\/\\s?(64|128|256|512)(?=\\s?(?:[GT]B?|gb)?(?![]))", "g", "$1, $2", "/ 0|/0"],
  ["/ ABb", "(?<![/.,\\-])(\\d{1,3}(?:[.,]\\d{1,2})?)\\s?\\/\\s?(\\d{1,4})(?=\\s?(?:[GMT]B|gb|mb|mAh)(?![]))", "g", "$1 trên $2", "GB|MB|TB|gb|mAh|mb"],
  ["/", "(?<![/.,\\-])(\\d{1,2}[.,]\\d{1,2})\\s?\\/\\s?(\\d{1,3})(?![]|[/.,]\\d)", "g", "$1 trên $2", ",0|.0"],
  ["/", "(?<![/.,\\-])(?<a>\\d{1,2})\\/(?<b>\\d{1,3})\\s?(?=(?:ki lô mét|ki lô gam|ki lô|km|mét|cm|mm|m|kg|ký|cân|gam|gr|g|tấn|tạ|yến|lạng|lít|ml|l|ha|inch|độ|°C)(?![]))", "g", (m) => 0 < parseInt(m.groups.a, 10) && parseInt(m.groups.a, 10) < parseInt(m.groups.b, 10) ? _fraction(parseInt(m.groups.a, 10), parseInt(m.groups.b, 10)) + " " : m[0], "0 c|0 g|0 h|0 i|0 k|0 l|0 m|0 t|0 y|0 °|0 đ|0c|0g|0h|0i|0k|0l|0m|0t|0y|0°|0đ"],
  ["/", "(?<![/.,\\-])(?<a>\\d{1,4})\\s?\\/\\s?(?<b>\\d{1,4})(?![]|\\/\\d|[.,]\\d)", "g", _slash, "/ 0|/0"],
  ["-", "(?<![./\\-])([1-5])-([1-6])-([1-5])(?:-([1-3]))?(?![/\\-])", "g", (m) => [...[...m.slice(1)].filter((g) => g)].join(" "), "-0-"],
  ["-", "(?<![.,/\\-])(\\d{1,2})-(\\d{1,2})-(\\d{1,2})(?![]|[/.,\\-]\\d)", "g", "$1, $2, $3", "-0"],
  ["-~–—−", "(?<![.,/\\-])(?<a>\\d+(?:[.,]\\d+)*)\\s*[\\-–—−~]\\s*(?<b>\\d+(?:[.,]\\d+)*)(?!-\\d|\\/\\d)", "g", _dash, "0"],
  ["/ ÁÚáúĂăỀề", "(?<!\\d )(?<![] [])(?<![])(ngày|giờ|sáng|tháng)\\s?\\/\\s?(tháng|phút|chiều|năm)(?:\\s?\\/\\s?(năm|giây|tối))?(?![])", "gi", _list, "g /|g/|y /|y/|ờ /|ờ/"],
  ["/", "(nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng|rưỡi|đô la|\\d)\\s?\\/\\s?(h|th|ng)(?![])", "g", (m) => `${m[1]} một ${_CHAT_EACH[m[2]]}`, "/ h|/ n|/ t|/h|/n|/t"],
  ["í / k", "(?<=lít)\\s?\\/\\s?(?=\\d+\\s?km(?![]))", "g", " trên ", "km"],
  ["/", "(nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng|rưỡi|đô la|ơ rô|bảng|%|\\d|giờ|phút|ngày|tuần|tháng|năm|lần|giờ|tiếng|phút|giây|người|tuổi|cái|chiếc|con|quả|bữa|viên|trang|câu|bài|điểm|phòng|tầng|cuốn|quyển|chai|ly|cốc|thìa|muỗng|độ|nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng|học sinh|đêm|buổi|bước|khách|chỗ|ghế|màu|loại|kiểu|size|món|suất|phần|hộp|gói|thùng|bao|túi|cây|bông|trái|củ|miếng|lát|nhánh|tép|bó|giọt|ca|vụ|đợt|chuyến|xe|căn|nhà|hộ|gia đình|em|bé|bạn|anh|chị|nhân viên|công nhân|sinh viên|thành viên|đại biểu|đội|nhóm|lớp|tổ|bàn|dòng|từ(?! (?:phút|đầu|khi|lúc|tay|chấm|hiệp))|chữ|ký tự|số|km|cây số|mét|cân|ký|kí|lạng|gam|lít|tấn|tạ|yến|sào|mẫu|công|héc ta|phần trăm|inch|bậc|cấp|giai đoạn|vòng|hiệp|trận|bàn thắng|đô|chục|tá|đôi|cặp|bộ|tín chỉ|môn|tiết|cổ phiếu|sản phẩm|đơn|kiện|bình|ống|vỉ|liều|mũi|nhịp|nơi|vị trí|dặm|hải lý|vạn|k|tr)\\s?\\/\\s?(?=(?:ngày|đêm|tuần|tháng|quý|năm|giờ|phút|tiếng|buổi|ca|tiết|ngày đêm|lần|lượt|chuyến|chiều|vòng|người|khách|bé|học sinh|sinh viên|nhân viên|hộ|đầu người|cái|chiếc|con|quả|trái|củ|bó|cây|chậu|bông|cành|kg|ký|kí|cân|lạng|yến|tạ|tấn|lít|ly|cốc|chén|bát|tô|đĩa|phần|suất|dĩa|chai|lon|hộp|hũ|lọ|gói|túi|bao|thùng|bịch|vỉ|viên|ống|tuýp|cặp|đôi|bộ|set|combo|chục|tá|cuốn|quyển|tập|tờ|trang|bản|bài|câu|từ|phòng|căn|nền|lô|sào|mẫu|công|ha|mét|km|m|m2|m²|m3|m³|vé|đơn|sản phẩm|mẻ|lớp|khoá|khóa|môn|kỳ|tín chỉ|trận|hiệp|mùa|xe|máy|ổ|miếng|cuộn|kiện|cont|container|USD|đô|chỉ|lượng|cây vàng|kWh|kwh|số|SP|sp|tháng\\/người|nồi|bạn|ounce|khoá học|khóa học|ly|suất ăn|thành viên|tài khoản|thiết bị|phút gọi|hs|sv)(?![]))", "g", "$1 một ", "/ S|/ U|/ b|/ c|/ d|/ g|/ h|/ k|/ l|/ m|/ n|/ o|/ p|/ q|/ s|/ t|/ v|/ x|/ y|/ đ|/ ố|/ ổ|/S|/U|/b|/c|/d|/g|/h|/k|/l|/m|/n|/o|/p|/q|/s|/t|/v|/x|/y|/đ|/ố|/ổ"],
  [" eêỗộừ", "(?<![])(một|mỗi|trên|theo|từng)\\s(km2|km²|m2|m²|m3|m³|cm2|cm²|cm3|cm³|km|kg|ha|cm|mm|kWh|kwh|ml|mg)(?![²³])", "g", (m) => `${m[1]} ${_UNITS[m[2]]}`, "mỗi|một|the|trê|từn"],
  ["/", "(?<=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]{2})\\s?\\/\\s?(?=\\d)", "g", ", ", "/ 0|/0"],
  ["0", "(?<![.,/:\\-])(?<!số )(?<!mã )(?<!phòng )(?<!bàn )(?<!tổ )(?<!lô )(?<!mục )(?<!bài )(?<!câu )(?<!điều )(?<!thứ )(?<!lớp )(?<!tầng )(?<!khu )0([1-9])(?=\\s+(?:ngày|tuần|tháng|năm|lần|giờ|tiếng|phút|giây|người|tuổi|cái|chiếc|con|quả|bữa|viên|trang|câu|bài|điểm|phòng|tầng|cuốn|quyển|chai|ly|cốc|thìa|muỗng|độ|nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng|học sinh|đêm|buổi|bước|khách|chỗ|ghế|màu|loại|kiểu|size|món|suất|phần|hộp|gói|thùng|bao|túi|cây|bông|trái|củ|miếng|lát|nhánh|tép|bó|giọt|ca|vụ|đợt|chuyến|xe|căn|nhà|hộ|gia đình|em|bé|bạn|anh|chị|nhân viên|công nhân|sinh viên|thành viên|đại biểu|đội|nhóm|lớp|tổ|bàn|dòng|từ(?! (?:phút|đầu|khi|lúc|tay|chấm|hiệp))|chữ|ký tự|số|km|cây số|mét|cân|ký|kí|lạng|gam|lít|tấn|tạ|yến|sào|mẫu|công|héc ta|phần trăm|inch|bậc|cấp|giai đoạn|vòng|hiệp|trận|bàn thắng|đô|chục|tá|đôi|cặp|bộ|tín chỉ|môn|tiết|cổ phiếu|sản phẩm|đơn|kiện|bình|ống|vỉ|liều|mũi|nhịp|nơi|vị trí|dặm|hải lý|vạn|k|tr|bản|chiếc|laptop|máy|tập|hồ sơ|văn bản|liên|tờ|cây|khoản|trường hợp|trình dược viên|công ty|đơn vị|dự án|bị cáo|nạn nhân|đối tượng|ô tô|cán bộ|chiến sĩ|giáo viên)(?![]))", "g", "$1", "00 "],
  ["0", "((?:^|[:,;+(]|(?<![])(?:và|gồm|có|tặng|kèm|cấp|mua|nhận|tuyển))\\s*)(?<!\\d,)0([1-9])(?=\\s+[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]{2,})", "gi", "$1$2", "00 "],
  ["+", "(?<![.,/\\-])(\\d{1,4})\\+\\s?(?=(?:ngày|tuần|tháng|năm|lần|giờ|tiếng|phút|giây|người|tuổi|cái|chiếc|con|quả|bữa|viên|trang|câu|bài|điểm|phòng|tầng|cuốn|quyển|chai|ly|cốc|thìa|muỗng|độ|nghìn|ngàn|triệu|tỷ|tỉ|đồng|việt nam đồng|học sinh|đêm|buổi|bước|khách|chỗ|ghế|màu|loại|kiểu|size|món|suất|phần|hộp|gói|thùng|bao|túi|cây|bông|trái|củ|miếng|lát|nhánh|tép|bó|giọt|ca|vụ|đợt|chuyến|xe|căn|nhà|hộ|gia đình|em|bé|bạn|anh|chị|nhân viên|công nhân|sinh viên|thành viên|đại biểu|đội|nhóm|lớp|tổ|bàn|dòng|từ(?! (?:phút|đầu|khi|lúc|tay|chấm|hiệp))|chữ|ký tự|số|km|cây số|mét|cân|ký|kí|lạng|gam|lít|tấn|tạ|yến|sào|mẫu|công|héc ta|phần trăm|inch|bậc|cấp|giai đoạn|vòng|hiệp|trận|bàn thắng|đô|chục|tá|đôi|cặp|bộ|tín chỉ|môn|tiết|cổ phiếu|sản phẩm|đơn|kiện|bình|ống|vỉ|liều|mũi|nhịp|nơi|vị trí|dặm|hải lý|vạn|k|tr)(?![]))", "g", "hơn $1 ", "+"],
  [">", "(?<=[)])(?<!<en)(?<!<\\/en)\\s?>\\s?(?=[\\d(\\-])", "g", " lớn hơn ", ">"],
  ["<", "(?<=[)])\\s?<\\s?(?=[\\d(\\-])", "g", " nhỏ hơn ", "<"],
  ["14 ẠạỨứ", "(?<![])(thứ|hạng)\\s+([14])(?![])(?!\\s*[.,]\\d)", "gi", _ordinal, "hạn|thứ"],
  ["-–−", "(?:(?<=[\\s(])|^)(?<minus>[\\-–−])(?<number>\\d+(?:[.,]\\d+)*)\\s?(?<unit>mmHg|mmhg|kcal|Kcal|Mbps|mbps|Gbps|Kbps|kbps|mmol|μmol|µmol|km²|km2|km³|km3|dm²|dm2|dm³|dm3|cm²|cm2|cm³|cm3|mm²|mm2|mm³|mm3|Km²|Km2|Km³|Km3|KM²|KM2|KM³|KM3|ft²|ft2|ft³|ft3|mi²|mi2|mi³|mi3|mcg|kWh|KWh|kwh|MWh|kVA|KVA|mAh|mah|kHz|KHz|MHz|Mhz|GHz|Ghz|kPa|MPa|atm|cal|Cal|fps|rpm|bpm|ppm|BTU|GWh|TWh|kWp|mol|lbs|mph|m²|m2|m³|m3|M2|M²|km|Km|KM|dm|cm|mm|nm|µm|μm|kg|Kg|KG|gr|mg|µg|μg|ha|ml|mL|ML|Ml|dl|dL|cc|kW|KW|kw|MW|mW|GW|Wh|kV|KV|mV|mA|Ah|kΩ|Hz|hz|HZ|Pa|kJ|KB|kB|MB|Mb|mb|GB|Gb|gb|TB|Tb|tb|MP|px|dB|HP|hp|Nm|kN|lm|Wp|UI|ms|ph|IU|oz|lb|ft|mi|°C|°c|ºC|°F|°K|m|g|l|L|W|w|V|v|Ω|J|s|h|p|℃|°|%|‰)(?<per>(?:\\/(?:mét vuông|tháng|người|mmHg|mmhg|kcal|Kcal|Mbps|mbps|Gbps|Kbps|kbps|mmol|μmol|µmol|giây|phút|ngày|tuần|liều|km²|km2|km³|km3|dm²|dm2|dm³|dm3|cm²|cm2|cm³|cm3|mm²|mm2|mm³|mm3|Km²|Km2|Km³|Km3|KM²|KM2|KM³|KM3|ft²|ft2|ft³|ft3|mi²|mi2|mi³|mi3|mcg|kWh|KWh|kwh|MWh|kVA|KVA|mAh|mah|kHz|KHz|MHz|Mhz|GHz|Ghz|kPa|MPa|atm|cal|Cal|fps|rpm|bpm|ppm|BTU|GWh|TWh|kWp|mol|lbs|mph|giờ|đêm|năm|lần|lít|mét|m²|m2|m³|m3|M2|M²|km|Km|KM|dm|cm|mm|nm|µm|μm|kg|Kg|KG|gr|mg|µg|μg|ha|ml|mL|ML|Ml|dl|dL|cc|kW|KW|kw|MW|mW|GW|Wh|kV|KV|mV|mA|Ah|kΩ|Hz|hz|HZ|Pa|kJ|KB|kB|MB|Mb|mb|GB|Gb|gb|TB|Tb|tb|MP|px|dB|HP|hp|Nm|kN|lm|Wp|UI|ms|ph|IU|oz|lb|ft|mi|°C|°c|ºC|°F|°K|s2|s²|m|g|l|L|Ω|s|h|p|℃))*)(?![²³])", "g", _quantity, "-0|–0|−0"],
  ["0", "(?<![.,/\\-])(?<minus>)(?<number>\\d+(?:[.,]\\d+)*)\\s?(?<unit>mmHg|mmhg|kcal|Kcal|Mbps|mbps|Gbps|Kbps|kbps|mmol|μmol|µmol|km²|km2|km³|km3|dm²|dm2|dm³|dm3|cm²|cm2|cm³|cm3|mm²|mm2|mm³|mm3|Km²|Km2|Km³|Km3|KM²|KM2|KM³|KM3|ft²|ft2|ft³|ft3|mi²|mi2|mi³|mi3|mcg|kWh|KWh|kwh|MWh|kVA|KVA|mAh|mah|kHz|KHz|MHz|Mhz|GHz|Ghz|kPa|MPa|atm|cal|Cal|fps|rpm|bpm|ppm|BTU|GWh|TWh|kWp|mol|lbs|mph|m²|m2|m³|m3|M2|M²|km|Km|KM|dm|cm|mm|nm|µm|μm|kg|Kg|KG|gr|mg|µg|μg|ha|ml|mL|ML|Ml|dl|dL|cc|kW|KW|kw|MW|mW|GW|Wh|kV|KV|mV|mA|Ah|kΩ|Hz|hz|HZ|Pa|kJ|KB|kB|MB|Mb|mb|GB|Gb|gb|TB|Tb|tb|MP|px|dB|HP|hp|Nm|kN|lm|Wp|UI|ms|ph|IU|oz|lb|ft|mi|°C|°c|ºC|°F|°K|m|g|l|L|W|w|V|v|Ω|J|s|h|p|℃|°|%|‰)(?<per>(?:\\/(?:mét vuông|tháng|người|mmHg|mmhg|kcal|Kcal|Mbps|mbps|Gbps|Kbps|kbps|mmol|μmol|µmol|giây|phút|ngày|tuần|liều|km²|km2|km³|km3|dm²|dm2|dm³|dm3|cm²|cm2|cm³|cm3|mm²|mm2|mm³|mm3|Km²|Km2|Km³|Km3|KM²|KM2|KM³|KM3|ft²|ft2|ft³|ft3|mi²|mi2|mi³|mi3|mcg|kWh|KWh|kwh|MWh|kVA|KVA|mAh|mah|kHz|KHz|MHz|Mhz|GHz|Ghz|kPa|MPa|atm|cal|Cal|fps|rpm|bpm|ppm|BTU|GWh|TWh|kWp|mol|lbs|mph|giờ|đêm|năm|lần|lít|mét|m²|m2|m³|m3|M2|M²|km|Km|KM|dm|cm|mm|nm|µm|μm|kg|Kg|KG|gr|mg|µg|μg|ha|ml|mL|ML|Ml|dl|dL|cc|kW|KW|kw|MW|mW|GW|Wh|kV|KV|mV|mA|Ah|kΩ|Hz|hz|HZ|Pa|kJ|KB|kB|MB|Mb|mb|GB|Gb|gb|TB|Tb|tb|MP|px|dB|HP|hp|Nm|kN|lm|Wp|UI|ms|ph|IU|oz|lb|ft|mi|°C|°c|ºC|°F|°K|s2|s²|m|g|l|L|Ω|s|h|p|℃))*)(?![²³])", "g", _quantity, "0"],
  ["/", "\\s?\\/\\s?(km2|km²|m2|m²|m3|m³|cm2|cm²|cm3|cm³|km|kg|ha|cm|mm|kWh|kwh|ml|mg)(?![²³])", "g", (m) => ` trên ${_UNITS[m[1]]}`, "/ c|/ h|/ k|/ m|/c|/h|/k|/m"],
  ["(", "(?<![])((?:cao|dài|rộng|sâu|dày|nặng|lượng|thể tích|dung tích|thời gian|đường|tốc|vận tốc|tốc độ|diện tích|kính|khoảng cách|công suất|cạnh)(?:\\s[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]+)?\\s?)\\((m|g|l|s|h|km\\/h|m\\/s|km2|km²|m2|m²|m3|m³|cm2|cm²|cm3|cm³|km|kg|ha|cm|mm|kWh|kwh|ml|mg)\\)", "g", (m) => `${m[1]}(${get(_UNITS, m[2]) || _SPEEDS[m[2]]})`, "("],
  ["/", "(?<=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]{2})(?<!ngày)(?<!tháng)(?<!năm)(?<!giờ)(?<!phút)(?<!đêm)(?<!người)\\s?\\/\\s?(?=(?:ngày|đêm|tuần|tháng|năm|người|lần|khách|phòng|buổi|lượt)(?![/]))", "g", " một ", "/ b|/ k|/ l|/ n|/ p|/ t|/ đ|/b|/k|/l|/n|/p|/t|/đ"],
  ["0", "(?<![.,])(\\d+[.,]\\d+)([A-ZĐ])(?![])", "g", (m) => `${_amount(m[1].replaceAll(".", ","))} ${_LETTERS[m[2]]}`, "0A|0B|0C|0D|0E|0F|0G|0H|0I|0J|0K|0L|0M|0N|0O|0P|0Q|0R|0S|0T|0U|0V|0W|0X|0Y|0Z|0Đ"],
  ["²", "(?<=[)])²", "g", " bình phương", "²"],
  ["³", "(?<=[)])³", "g", " mũ 3", "³"],
  ["/", "(?<=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ>])\\s?\\/\\s?(?=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđA-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]|Ý(?![]))", "g", ", ", "/"],
  ["0", "(?<=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]{2})(?=\\d)", "g", " ", "0"],
  ["=", "\\s?=\\s?", "g", " bằng ", "="],
  ["≥", "\\s?≥\\s?", "g", " lớn hơn hoặc bằng ", "≥"],
  ["≤", "\\s?≤\\s?", "g", " nhỏ hơn hoặc bằng ", "≤"],
  ["≠", "\\s?≠\\s?", "g", " khác ", "≠"],
  ["≈", "\\s?≈\\s?", "g", " xấp xỉ ", "≈"],
  ["±", "\\s?±\\s?", "g", " cộng trừ ", "±"],
  [">»›", "(?<=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđA-Z]{2})(?<!<en)(?<!<\\/en)\\s*[>›»]\\s*(?=(?:(?![\\d_])[]){2})(?!<)", "g", ", ", ">|»|›"],
  ["-–−", "(?:(?<=[\\s(])|^)(?<minus>[\\-–−])(?<number>\\d+(?:[.,]\\d+)*)(?![])", "g", _number, "-0|–0|−0"],
  ["0", "(?<![.,])(?<minus>)(?<number>\\d+(?:[.,]\\d+)*)(?![])", "g", _number, "0"],
  [".", "(?<![.])([A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ])\\.(?=\\s+[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ])", "g", (m) => has(_LETTERS, m[1]) ? _initial(m) : m[0], ". "],
  ["", "(?<![/\\-])[ĐđĂăÂâẮắẰằẲẳẴẵẶặẤấẦầẨẩẪẫẬậ](?![/\\-])", "g", (m) => _ALONE[m[0].toLowerCase()], "Â|â|Ă|ă|Đ|đ|Ấ|ấ|Ầ|ầ|Ẩ|ẩ|Ẫ|ẫ|Ậ|ậ|Ắ|ắ|Ằ|ằ|Ẳ|ẳ|Ẵ|ẵ|Ặ|ặ"],
  ["'‘’", "(?<![])['’‘]|['’‘](?![])", "g", "", "'|‘|’"],
  [".…", "\\s*(?:…|\\.{3,})(?=\\s+[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])", "g", ",", "...|…"],
];
const _apply = (text) => apply(RULES, text, _signs);

function _spell(digits) {
  return [...[...digits].filter((c) => isdigit(c)).map((c) => _DIGITS[parseInt(c, 10)])].join(" ");
}

function _hundreds(n, full) {
  let [hundred, ten, one] = [Math.floor(n / 100), (Math.floor(n / 10)) % 10, n % 10];
  let out = hundred > 0 || full ? `${_DIGITS[hundred]} trăm ` : "";
  if (ten === 0) {
    if (one === 0) {
      return strip(out);
    }
    return out + (out !== "" ? "lẻ " : "") + _DIGITS[one];
  }
  out = out + (ten === 1 ? "mười" : `${_DIGITS[ten]} mươi`);
  if (one === 0) {
    return out;
  }
  return `${out} ${one === 1 && ten > 1 ? "mốt" : one === 5 ? "lăm" : _DIGITS[one]}`;
}

function _groups(n, inner) {
  let [millions, thousands, ones] = [Math.floor(n / 1000000), (Math.floor(n / 1000)) % 1000, n % 1000];
  let out = millions > 0 ? `${_hundreds(millions, inner)} triệu` : "";
  if (thousands > 0) {
    out = `${out} ${_hundreds(thousands, inner || n >= 1000000)} nghìn`;
  }
  if (ones > 0) {
    out = `${out} ${_hundreds(ones, inner || n >= 1000)}`;
  }
  return strip(out);
}

function _integer(digits) {
  let rest;
  if (digits.length > 1 && digits[0] === "0") {
    return _spell(digits);
  }
  if (digits.length > 9) {
    rest = _groups(parseInt(digits.slice(-9), 10), true);
    return strip(`${_integer(digits.slice(0, -9))} tỷ ${rest}`);
  }
  return _groups(parseInt(digits, 10), false) || "không";
}

function _decimals(digits) {
  let out = _spell(digits);
  return digits.length > 1 && digits.at(-1) === "5" && digits.at(-2) !== "0" ? out.slice(0, -3) + "lăm" : out;
}

function _amount(text) {
  let part, whole, words;
  if (fullmatch(r("\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?"), text)) {
    text = text.replaceAll(".", "");
  } else if (fullmatch(r("\\d{1,3}(?:,\\d{3}){2,}(?:\\.\\d+)?|\\d{1,3}(?:,\\d{3})+\\.\\d+"), text)) {
    text = text.replaceAll(",", "").replaceAll(".", ",");
  }
  if (fullmatch(r("\\d+,\\d+"), text)) {
    [whole, part] = split(text, ",");
    part = rstrip(part, "0");
    return part !== "" ? `${_integer(whole)} phẩy ${_decimals(part)}` : _integer(whole);
  }
  if (fullmatch(r("\\d+\\.\\d+"), text)) {
    [whole, part] = split(text, ".");
    return `${_integer(whole)} chấm ${_decimals(part)}`;
  }
  if (has(text, ".") || has(text, ",")) {
    words = has(text, ".") ? " chấm " : ", ";
    return [...[...splitAt(r("[.,]"), text)].map((p) => p.length > 2 ? _spell(p) : _integer(p))].join(words);
  }
  return _integer(text);
}

function _number(m) {
  let text = m.groups.number;
  if (text.length > 6 && isdigit(text) && !text.endsWith("000")) {
    return _spell(text);
  }
  return (m.groups.minus ? "âm " : "") + _amount(text);
}

function _quantity(m) {
  let number = m.groups.number;
  if (has(number, ".") && !fullmatch(r("\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?"), number)) {
    number = rstrip(rstrip(number, "0"), ".");
  }
  let out = `${m.groups.minus ? "âm " : ""}${_amount(number)} ${_UNITS[m.groups.unit]}`;
  for (let unit of split((m.groups.per || ""), "/")) {
    if (unit !== "") {
      out = `${out} trên ${get(_PER, unit, unit)}`;
    }
  }
  return out;
}

function _ordinal(m) {
  return `${m[1]} ${m[2] === "1" ? "nhất" : "tư"}`;
}

function _month(month) {
  return parseInt(month, 10) === 4 ? "tư" : String(parseInt(month, 10));
}

function _date(m) {
  let [day, month, year] = [parseInt(m.groups.day, 10), parseInt(m.groups.month, 10), m.groups.year];
  if (!(0 < day && day < 32 && 0 < month && month < 13)) {
    return m[0];
  }
  if (year.length === 2) {
    year = parseInt(year, 10) < 50 ? `20${year}` : `19${year}`;
  }
  let lead = search(r("(?<![])(?:ngày|hôm|mùng|mồng|rằm)\\s*:?\\s+$", "gi"), m.input.slice(0, m.index)) ? "" : "ngày ";
  return `${lead}${day} tháng ${_month(m.groups.month)} năm ${year}`;
}

function _month_year(m) {
  let lead = search(r("tháng\\s+$", "gi"), m.input.slice(0, m.index)) ? "" : "tháng ";
  return `${lead}${_month(m.groups.month)} năm ${m.groups.year}`;
}

function _fraction(a, b) {
  return `${a} phần ${b === 4 ? "tư" : a === 1 && b === 1000 ? "nghìn" : b}`;
}

function _slash(m) {
  let [a, b] = [parseInt(m.groups.a, 10), parseInt(m.groups.b, 10)];
  let [before, after] = [m.input.slice(Math.max(0, m.index - 40), m.index), m.input.slice((m.index + m[0].length), (m.index + m[0].length) + 40)];
  let day = (0 < a && a < 32) && (0 < b && b < 13);
  let [date, over] = [`${search(_DAY_NAMED, before) ? "" : "ngày "}${a} tháng ${_month(m.groups.b)}`, `${m.groups.a} trên ${m.groups.b}`];
  if (search(_SUM_BEFORE, before) || search(_SUM_AFTER, after) || (a === 1 && has([4, 8, 16, 32], b) && search(r("(?:vòng|trận)\\s+$", "gi"), before))) {
    return _fraction(a, b);
  }
  if (search(_HOUSE_BEFORE, before)) {
    return over;
  }
  if (day && search(_DAY_BEFORE, before)) {
    return date;
  }
  if (search(_STREET_AFTER, after) && !(day && has(_HOLIDAYS, `${a}/${b}`))) {
    return over;
  }
  if (a <= b && ((b >= 10 && search(_MARK_BEFORE, before)) || (b > 3 && search(r("(?:điểm|đánh giá|chấm|rating|review)\\s+$", "gi"), before)))) {
    return over;
  }
  if (0 < a && a < b && b < 1001 && (search(_SHARE_AFTER, after) || (search(_SHARE_BEFORE, before) && !(day && search(_DAY_AFTER, after))))) {
    return b < 11 || a === 1 || has([100, 1000], b) ? _fraction(a, b) : over;
  }
  if (day && (search(_DAY_MAYBE, before) || search(_DAY_AFTER, after) || a > 12 || has(_HOLIDAYS, `${a}/${b}`))) {
    return date;
  }
  if (0 < a && a < b && ((b < 11 && (search(r("^\\s+[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]"), after) || b < 6)) || (a === 1 && has([100, 1000], b)))) {
    return _fraction(a, b);
  }
  return day && a >= b ? date : over;
}

function _dash(m) {
  let [a, b] = [m.groups.a, m.groups.b];
  let [before, after] = [m.input.slice(Math.max(0, m.index - 120), m.index), m.input.slice((m.index + m[0].length), (m.index + m[0].length) + 24)];
  let [until, counted] = [`${a} đến ${b}`, search(_COUNT_AFTER, after)];
  if (search(r("^[]"), after) && !counted) {
    return m[0];
  }
  if (search(_SUM_BEFORE, before) || (search(_SUM_AFTER, after) && (has(m[0], " ") || has(after, "=")))) {
    return `${a} trừ ${b}`;
  }
  if (!(isdigit(a) && isdigit(b))) {
    return until;
  }
  if (a.length > 3 && b.length > (a.length + 1) && !b.endsWith("000")) {
    return `${_spell(a)}, ${_spell(b)}`;
  }
  let [x, y] = [parseInt(a, 10), parseInt(b, 10)];
  if (y === 0 && x < 100) {
    return `${x} ${y}`;
  }
  if (counted) {
    return x < y || !has(m[0], " ") ? until : `${a}, ${b}`;
  }
  let day = (0 < x && x < 32) && (0 < y && y < 13);
  let date = `${search(_DAY_NAMED, before) ? "" : "ngày "}${x} tháng ${_month(b)}`;
  if (day && search(_DAY_BEFORE, before)) {
    return date;
  }
  let names = search(r("[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]+\\s$"), before) && search(r("^\\s[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]"), after);
  if (x === y || (x < 200 && y < 200 && (names || search(_SPORT_BEFORE, before)))) {
    return `${x} ${y}`;
  }
  if (day && ((search(_DAY_MAYBE, before) && x >= y) || search(_DAY_AFTER, after) || x > 12 || has(["8/3", "2/9", "1/5", "1/6", "10/3"], `${x}/${y}`))) {
    return date;
  }
  return x < y || x > 999 ? until : `${x} ${y}`;
}

function _colon(m) {
  let [a, b] = [m.groups.a, m.groups.b];
  let [before, after] = [m.input.slice(Math.max(0, m.index - 40), m.index), m.input.slice((m.index + m[0].length), (m.index + m[0].length) + 12)];
  if (search(r("^\\s*="), after) || search(_SUM_BEFORE, before) || (search(r("\\d\\)?\\s+[\\-−]\\s+$"), before) && search(r("=|(?<![])tính(?![])", "gi"), m.input)) || search(r("(?<![])(?:phép chia|kết quả của)\\s+$", "gi"), before)) {
    return `${a} chia ${b}`;
  }
  if (b.length !== 2 || !isdigit(a) || parseInt(b, 10) > 59 || search(r("(?<![])(?:tỉ lệ|tỷ lệ|pha|trộn|theo)(?:\\s+(?:là|theo|khoảng))?\\s+$", "gi"), before)) {
    return search(r("(?<![])(?:tỉ số|tỷ số|thắng|thua|hoà|hòa|dẫn|chung cuộc)(?![])[^.!?;,]*$", "gi"), before) ? `${a} ${b}` : `${a} trên ${b}`;
  }
  if (parseInt(a, 10) > 24 || search(r("(?<![])(?:dài|thời lượng|clip|video|bài hát|chạy hết|trong vòng|đoạn phim|pace|thành tích|kỷ lục)(?:\\s+(?:là|khoảng|chỉ))?\\s+$", "gi"), before)) {
    return `${parseInt(a, 10)} phút ${parseInt(b, 10)} giây`;
  }
  return `${parseInt(a, 10)} giờ` + (parseInt(b, 10) > 0 ? ` ${parseInt(b, 10)} phút` : "");
}

function _clock(m) {
  return `${parseInt(m[1], 10)} giờ` + (parseInt(m[2], 10) > 0 ? ` ${parseInt(m[2], 10)} phút` : "");
}

function _half_day(m) {
  let part;
  let [hour, minute] = [parseInt(m.groups.hour, 10), parseInt(m.groups.minute || "0", 10)];
  if (m.groups.half.toLowerCase() === "a") {
    part = hour < 12 ? "sáng" : "đêm";
  } else {
    part = hour === 12 ? "trưa" : hour < 6 ? "chiều" : "tối";
  }
  return `${hour} giờ ` + (minute > 0 ? `${minute} phút ` : "") + part;
}

function _roman(m) {
  let values = [...m.groups.roman].map((c) => ({ I: 1, V: 5, X: 10 })[c]);
  return String(sum([...zip(values, [...values.slice(1), 0])].map(([v, after]) => v < after ? -v : v)));
}

function _address(m) {
  let s = sub(r("^(?:https?:\\/\\/)?(?:www\\.)?"), "", m[0]);
  let tail = s.endsWith(".") ? "." : "";
  s = rstrip(s, "./");
  for (let [sign, word] of [["@", "a còng"], [".", "chấm"], ["/", "xuyệt"], ["-", "gạch ngang"], ["_", "gạch dưới"], ["?", "hỏi"], ["=", "bằng"], ["&", "và"], [":", "hai chấm"]]) {
    s = s.replaceAll(sign, ` ${word} `);
  }
  s = sub(r("(?<![\\-])[bcdfghjklmnpqrstvwxzBCDFGHJKLMNPQRSTVWXZ]+(?![\\-])"), (d) => _formula(d[0]), s);
  return sub(r("(?<=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])(?=\\d)"), " ", s) + tail;
}

function _file(m) {
  return `${m[1]} chấm ${m[2].toUpperCase()}`;
}

function _titles(m) {
  return [...[...findall(_TITLE, m[0])].map((t) => _TITLES[t])].join(" ") + " ";
}

function _document(m) {
  let name, number;
  let codes = splitAt(r("[\\-/]"), m.groups.code.replaceAll("&", ""));
  if (!m.groups.year && !any([...codes].map((c) => has(_DOCUMENT_CODES, sub(r("\\d+$"), "", c)) || sub(r("\\d+$"), "", c) === "QH"))) {
    return m[0];
  }
  let words = [];
  for (let code of codes) {
    [name, number] = fullmatch(r("(\\D+)(\\d*)"), code).slice(1);
    words.push(has(["QH", "UBTVQH"], name) && number !== "" ? `${_ABBREVIATIONS[name]} khoá ${number}` : get(_DOCUMENT_CODES, code) || get(_ABBREVIATIONS, code, code));
  }
  let year = m.groups.year ? `, năm ${m.groups.year}` : "";
  let last = m.groups.last ? `, năm ${m.groups.last}` : "";
  return `${m.groups.number}${year}, ${[...words].join(" ")}${last}`;
}

function _comma(m) {
  let [whole, part] = [m.groups.whole, m.groups.part];
  if (whole !== "0" && (whole.length === 3 || part.endsWith("00"))) {
    return whole + part;
  }
  return `${whole} phẩy ${part[0] === "0" ? _spell(part) : part}`;
}

function _weekdays(m) {
  return sub(r("(?<![])4(?![])"), "tư", sub(r("\\s*-\\s*"), ", ", m[0]));
}

function _plate(m) {
  let series = [...[...m.groups.series].map((c) => get(_LETTERS, c) || _DIGITS[parseInt(c, 10)])].join(" ");
  return `${_integer(m.groups.town)} ${series}, ${_spell(m.groups.first)}` + (m.groups.last ? ` ${_spell(m.groups.last)}` : "");
}

function _phone(m) {
  let groups = findall(r("\\d+"), m[0]);
  if (!(8 < [...groups].join("").length && [...groups].join("").length < 13)) {
    return m[0];
  }
  return (has(m[0], "+") ? "cộng " : "") + [...[...groups].map((g) => _spell(g))].join(", ");
}

function _model(digits) {
  return digits.length < 5 && digits.endsWith("00") && digits[0] !== "0" ? _integer(digits) : _spell(digits);
}

function _service(m) {
  let groups = findall(r("\\d+"), m[2]);
  return 3 < [...groups].join("").length && [...groups].join("").length < 9 ? [...[...[m[1], ...groups]].map((g) => _spell(g))].join(", ") : m[0];
}

function _digits(m) {
  return m[1] + [...[...findall(r("\\d+"), m[2])].map((g) => _spell(g))].join(", ");
}

function _code(m) {
  let [word, digits] = [m[1].toLowerCase(), m[2]];
  if (fullmatch(r("(?:[bcdghklmnpqrstvx]|ch|gh|gi|kh|nh|ng|ph|qu|th|tr|s[ahklptw])?[aeiouy]{1,3}(?:ch|ng|nh|[cmnptlxe]|le|ve)?"), word)) {
    return `${word} ${digits}${m[3] ? " nghìn" : ""}`;
  }
  return `${m[1]} ${digits.length < 3 ? _integer(digits) : _spell(digits)}${m[3] ? " ca" : ""}`;
}

function _symbols(m) {
  let out = [];
  for (let part of findall(r("\\d+|[A-Za-zĐ]"), m[0])) {
    if (isdigit(part)) {
      out.push(part.length < 3 || m[0].length < 5 ? _integer(part) : _spell(part));
    } else {
      out.push(_LETTERS[part.toUpperCase()]);
    }
  }
  return [...out].join(" ") + (m[0].endsWith("+") ? " cộng" : m[0].endsWith("-") ? " trừ" : "");
}

function _pronouns(text) {
  text = sub(r("((?:[Ll][Hh]|[Ll][Ii][Êê][Nn] [Hh][Ệệ]|[Gg][Ặặ][Pp]|[Gg][Ọọ][Ii]|[Hh][Ỏỏ][Ii]|[Nn][Hh][Ờờ]|[Cc][Hh][Oo]|[Vv][Ớớ][Ii]|[Cc][Ủủ][Aa]|[Cc][Hh][Àà][Oo]|[Aa][Ll][Oo]|[Qq][Uu][Aa]|[Nn][Hh][Àà])\\s+)([aec])(?=\\s+[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ][a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])"), (m) => m[1] + _PRONOUNS[m[2]], text);
  let sure = Boolean(search(_CHAT_WORD, text) || search(_CHAT_ME, text));
  if (!(sure || search(_CHAT_LETTER, text)) || search(_VARIABLE, text)) {
    return text;
  }
  if (sure || search(r("(?<![.,/\\-])[eatmjz] [a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]"), text)) {
    text = sub(r("(?<=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ] )r(?=\\s*(?:[,.!?…)]|$)|\\s+[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])"), "rồi", text);
    text = sub(r("(?<=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ] )k(?=\\s+[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])"), "không", text);
    text = sub(r("(?<=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ] )s(?=\\s*(?:[,.!?…)]|$)|\\s+[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])"), "sao", text);
    text = sub(r("(?<=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ\\d] )[zv](?=\\s*(?:[,.!?…)]|$)|\\s+[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])"), "vậy", text);
    text = sub(r("(?<=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ] )i(?=\\s*(?:[^\\s]|$))"), "đi", text);
    text = sub(r("(?<=(?<![])của )[eatm](?![/\\-]|\\s*[,=+])"), (m) => _PRONOUNS[m[0]], text);
  }
  return sub(_PRONOUN, (m) => _PRONOUNS[m[1].toLowerCase()], text);
}

function _capitals(m) {
  let vowels = sum([...m[0]].map((c) => has("AEIOUY", c)));
  return !has(_ABBREVIATIONS, m[0]) && vowels >= (0.3 * m[0].length) && !fullmatch(r("[IVX]+"), m[0]) ? m[0].toLowerCase() : m[0];
}

function _minutes(m) {
  return search(r("(?:^|\\s)['’‘]"), m.input.slice(0, m.index)) ? m[0] : `${m[1]} phút`;
}

function _thousand(m) {
  let [number, before] = [m[1] || m[2], m.input.slice(Math.max(0, m.index - 24), m.index).toLowerCase()];
  if (has(["2", "4", "8"], number) && search(r("màn hình|video|ti ?vi|phim|xem|quay|phân giải|chuẩn|camera|độ nét"), before)) {
    return `${number} ca`;
  }
  return `${number.replaceAll(".", ",")} nghìn`;
}

function _formula(text) {
  let names = [...findall(r("\\d+|[A-Za-z]"), text)].map((p) => isdigit(p) ? _integer(p) : _LETTERS[p.toUpperCase()]);
  return [...names].join(" ") + (text.endsWith("+") ? " cộng" : text.endsWith("-") ? " trừ" : "");
}

function _plain(amount) {
  return fullmatch(r("\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?"), amount) ? amount.replaceAll(",", "") : amount;
}

function _days(m) {
  let lead = search(r("ngày\\s+$", "gi"), m.input.slice(0, m.index)) ? "" : "ngày ";
  return `${lead}${parseInt(m[1], 10)} đến ${parseInt(m[2], 10)} tháng ${_month(m[3])}` + (m[4] ? ` năm ${m[4]}` : "");
}

function _years(m) {
  if (0 < parseInt(m[2], 10) && parseInt(m[2], 10) < 13 && ((parseInt(m[1], 10) % 100) + 1) !== parseInt(m[2], 10)) {
    return `tháng ${_month(m[2])} năm ${m[1]}`;
  }
  return `${m[1]} đến ${m[2]}`;
}

function _measure(m) {
  let before = m.input.slice(Math.max(0, m.index - 24), m.index);
  let long = (m[1].length === 1 && search(r("(?<![])(?:dài|cao|sâu|khổ|ngang|dày|cách)\\s+(?:[]+\\s+)?$", "gi"), before)) || (m[1] === "1" && search(r("(?<![])rộng\\s+$", "gi"), before));
  if (m[2].toLowerCase() === "m" && has(["2", "3"], m[3]) && !long) {
    return m[0];
  }
  return `${m[1]} ${_UNITS[m[2]]} ${m[3]}`;
}

function _arrow(m) {
  let [before, after] = [m.input.slice(0, m.index), m.input.slice((m.index + m[0].length))];
  if (has(m.input, "+") && search(r("(?:(?:He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|Br|Ag|Cd|Sn|Ba|Pt|Au|Hg|Pb|H|B|C|N|O|F|P|S|K|I|U|W|V)\\d{0,2}|[([](?:(?:He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|Br|Ag|Cd|Sn|Ba|Pt|Au|Hg|Pb|H|B|C|N|O|F|P|S|K|I|U|W|V)\\d{0,2})+[)\\]]\\d{0,2})$"), before) && search(r("^\\d{0,2}(?:(?:He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|Br|Ag|Cd|Sn|Ba|Pt|Au|Hg|Pb|H|B|C|N|O|F|P|S|K|I|U|W|V)\\d{0,2}|[([](?:(?:He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|Br|Ag|Cd|Sn|Ba|Pt|Au|Hg|Pb|H|B|C|N|O|F|P|S|K|I|U|W|V)\\d{0,2})+[)\\]]\\d{0,2})"), after)) {
    return " tạo thành ";
  }
  if (search(r("(?<![])[a-zA-Z]$"), before) && search(r("^[\\-+]?(?:\\d|∞|[a-z](?![]))"), after)) {
    return " tiến tới ";
  }
  return search(r("\\d\\s?[]{0,2}$"), before) && search(r("^\\d"), after) ? " đến " : ", ";
}

function _list(m) {
  return [...[...m.slice(1)].filter((g) => g)].join(", ");
}

function _degrees(m) {
  if (!m.groups.minute && !m.groups.side) {
    return m[0];
  }
  let out = `${m.groups.degree} độ`;
  if (m.groups.minute && (parseInt(m.groups.minute, 10) > 0 || m.groups.second)) {
    out = `${out} ${parseInt(m.groups.minute, 10)} phút`;
  }
  if (m.groups.second) {
    out = `${out} ${sub(r("^0(?=[0-9])"), "", m.groups.second)} giây`;
  }
  let north = search(r("[°º'’′\"″”]\\s?B(?![])"), m.input) ? "nam" : "bắc";
  return out + " " + get(({ B: "bắc", "Đ": "đông", T: "tây", E: "đông", W: "tây", S: "nam", N: north }), m.groups.side || "", "");
}

function _below(small) {
  return [...[...small].map((c) => String("₀₁₂₃₄₅₆₇₈₉".indexOf(c)))].join("");
}

function _above(small) {
  return [...[...small].map((c) => c === "ⁿ" ? "n" : String("⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c)))].join("");
}

function _both(m) {
  return search(r("[=<>≥≤]"), m.input.replaceAll(m[0], " ")) ? " tương đương " : ", ";
}

function _masked(m) {
  return [...[...findall(r("\\d+|[xX*]+"), m[0])].map((g) => isdigit(g) ? _spell(g) : [...Array(g.length).fill("ích")].join(" "))].join(", ");
}

function _season(m) {
  return ((parseInt(m[1], 10) + 1) % 100) === (parseInt(m[2], 10) % 100) ? `${m[1]}, ${m[2]}` : m[0];
}

function _sizes(m) {
  let sizes = sub(r("\\s?[\\-–]\\s?"), " đến ", sub(r("\\s?[/,]\\s?"), ", ", m[2]));
  return m[1] + sub(r("[A-Z]+"), (d) => `<en>${[...[...d[0].toLowerCase()]].join(" ")}</en>`, sizes);
}

function _serial(m) {
  return fullmatch(r("\\d{0,2}(?:(?:He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|Br|Ag|Cd|Sn|Ba|Pt|Au|Hg|Pb|H|B|C|N|O|F|P|S|K|I|U|W|V)\\d{0,2}|[([](?:(?:He|Li|Be|Ne|Na|Mg|Al|Si|Cl|Ar|Ca|Ti|Cr|Mn|Fe|Co|Ni|Cu|Zn|Br|Ag|Cd|Sn|Ba|Pt|Au|Hg|Pb|H|B|C|N|O|F|P|S|K|I|U|W|V)\\d{0,2})+[)\\]]\\d{0,2})+"), m[0]) ? m[0] : [...[...m[0]].map((c) => isdigit(c) ? _DIGITS[parseInt(c, 10)] : _LETTERS[c])].join(" ");
}

function _initial(m) {
  let [before, after] = [m.input.slice(0, m.index), m.input.slice((m.index + m[0].length))];
  let name = search(r("(?:^|\\s)(?:(?!Khu |Block |Vitamin |Zone |Gate )[A-Z][a-z]+|[A-Z]\\.)\\s+$|^\\s*$"), before);
  let foreign = search(r("(?<![])(?:và|của|với|bởi|theo|là|do|cho|ông|bà|tác giả|nhà văn|giáo sư|tiến sĩ)\\s+$"), before) && search(r("^\\s+[A-Z][a-z]+(?![à-ỹđ])"), after);
  if (!search(r("^\\s+(?:Sau|Trước|Khi|Nếu|Và|Nhưng|Đây|Đó|Các|Bạn|Tôi|Em|Chị|Không|Xin|Vui|Cảm|Nên|Hãy|Những|Một|Theo|Với|Để|Do|Vì|Trong|Tại|Nhà|Người|Bé|Mẹ|Con|Cô|Thầy|Giá|Có|Hôm|Ngày|Mọi|Chúng|Hiện|Đã|Sẽ|Tuy|Ngoài|Bên|Từ|Đến|Thời|Cần|Phải|Thuốc|Mỗi|Mình|Nó|Họ|Ông|Bà|Quý (?:khách|vị|thầy|phụ|ông|bà)|Lưu ý|Chi (?:tiết|phí)|Tổng|Kết|Ai|Nhiều|Như|Còn|Riêng|Đặc|Tuyệt|Lúc|Đừng|Uống|Ăn|Vậy|Thế|Rồi|Cả|Dạ|Vâng)(?![])"), after) && (name || foreign || search(r("^\\s+[A-Z]\\."), after))) {
    return m[0];
  }
  return `${_LETTERS[m[1]]}.`;
}

function _repeated(m) {
  let words = strip(m[2]).toLowerCase();
  return has([_integer(String(parseInt(m[1], 10))), parseInt(m[1], 10) === 4 ? "tư" : ""], words) ? `${parseInt(m[1], 10)} ` : m[0];
}

function _abbreviation(m) {
  return get(_ABBREVIATIONS, m[1]) || get(_TITLES, m[1]) || _ABBREVIATIONS[m[1].toUpperCase()];
}

function _tex(m) {
  let s = m[1] || m[2] || m[3] || m[4];
  s = sub(r("\\\\[dt]?frac\\s?\\{([^{}]*)\\}\\s?\\{([^{}]*)\\}"), "$1/$2", s);
  s = sub(r("\\\\sqrt\\s?\\{([^{}]*)\\}"), "√$1", s);
  s = sub(r("\\\\([a-zA-Z]+)"), (d) => get(_TEX, d[1], d[1]), s);
  return sub(r("[{}\\\\_]"), "", sub(r("\\^\\s?\\{([^{}]*)\\}"), "^$1", s).replaceAll("^°", "°"));
}

function without_markdown(text) {
  text = sub(r("\\$\\$([^$]+)\\$\\$|\\\\\\(([\\s\\S]+?)\\\\\\)|\\\\\\[([\\s\\S]+?)\\\\\\]|(?<![$])\\$(?=[^\\s$])([^$\\n]*[A-Za-z=\\^\\\\][^$\\n]*)(?<=[^\\s$])\\$(?![$])"), _tex, text);
  text = sub(r("^[ \\t]*(```|~~~)[^\\n]*\\n[\\s\\S]*?(?:^[ \\t]*(?:\\1)[^\\n]*$|(?![\\s\\S]))", "gm"), "", text);
  text = sub(r("^[ \\t|:*_=\\-]*[\\-*_=|]{2,}[ \\t|:*_=\\-]*$", "gm"), "", text);
  text = sub(r("^([^*\\n]*(?<![.,])[1-7])\\*(?=[\\s,.;:)]|$)", "gm"), "$1 sao", text);
  text = sub(r("!?\\[([^\\]\\n]*)\\](?:\\([^)\\n]*\\)|\\[[^\\]\\n]*\\])"), "$1", text);
  text = sub(r("<(https?:\\/\\/[^\\s>]+)>"), "$1", text);
  text = sub(r("<\\/?(?!en>)[a-zA-Z][a-zA-Z0-9]*(?:\\s[^<>\\n]*)?\\/?>"), " ", text);
  text = sub(r("^[ \\t]*(?:>[ \\t]*)*(?:#{1,6}[ \\t]+|[\\-*+•‣◦–][ \\t]+)?(?:\\[[ xX]\\][ \\t]+)?", "gm"), "", text);
  text = sub(r("[ \\t]*\\|[ \\t]*(?=\\n|$)|^[ \\t]*\\|[ \\t]*", "gm"), "", text);
  text = sub(r("[ \\t]*\\|[ \\t]*"), ", ", text);
  text = sub(r("(?<=\\d) ?\\* ?(?=\\d)"), " x ", text);
  return sub(r("\\*\\*+|~~|`+|(?<![*])\\*(?=\\S)|(?<=\\S)\\*(?![*])|(?<![])_+(?=\\S)|(?<=\\S)_+(?![])"), "", text);
}

function is_english_text(text) {
  if (search(r("[À-ỹ]"), text)) {
    return false;
  }
  let words = [...findall(r("[A-Za-z][a-z'’]+"), text)].map((w) => w.toLowerCase().replaceAll("’", "'"));
  let foreign = sum([...words].map((w) => !fullmatch(_BARE_SYLLABLE, w)));
  return (any([...words].map((w) => has(_ENGLISH_WORDS, w))) && (4 * foreign) >= words.length) || (any([...words].map((w) => has(_ENGLISH_MAYBE, w))) && (2 * foreign) >= words.length);
}

function _is_shouting(text) {
  if (search(r("[A-Z][0-9₀-₉]"), text) && !search(r("[À-ỹ]"), text)) {
    return false;
  }
  let words = [...findall(r("(?:(?![\\d_])[]){2,}"), text)].filter((w) => !has(_ABBREVIATIONS, w) && search(_VOWEL, w));
  let odd = [...words].filter((w) => w === w.toUpperCase() || search(r("[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ][A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]"), w));
  let said = [...odd].filter((w) => w.length > 4 || !isascii(w) || fullmatch(r("(?:[bcdghklmnpqrstvx]|ch|gh|gi|kh|nh|ng|ph|qu|th|tr|s[ahklptw])?[aeiouy]{1,3}(?:ch|ng|nh|[cmnptlxe]|le|ve)?"), w.toLowerCase()));
  return words.length >= 3 && said.length > 1 && odd.length >= (0.75 * words.length);
}

function _quiet(m) {
  let [word, after] = [m[0], m.input.slice((m.index + m[0].length), (m.index + m[0].length) + 8)];
  if (fullmatch(r("\\d{1,2}[HG](?:[0-5]\\d)?P?"), word)) {
    return word.toLowerCase();
  }
  if (word === "AI" && search(r("^\\s+(?:ĐI|CŨNG|CÓ|LÀ|SẼ|ĐÃ|MUỐN|BIẾT|ĐƯỢC|NẤY|MÀ|KHÔNG|CHƯA|CẦN|THÍCH|NGỜ|ĐANG|HAY|BẢO)(?![])"), after)) {
    return "ai";
  }
  if (has(_ABBREVIATIONS, word) || has(_TITLES, word) || has(_CAPITAL_WORDS, word)) {
    return word;
  }
  if (has(["VI", "XI", "I", "V", "X"], word) && !search(r("(?<![])(?:thế kỷ|thế kỉ|kỷ|chương|khóa|khoá|đại hội|phần|mục|điều|khoản|kỳ|kì|lần|thứ|quý|tập|cấp|hạng|loại|giai đoạn|vùng|quân khu|quân đoàn|đời|bảng|nhóm|độ|thế chiến|chiến tranh thế giới|bậc|hồi|quyển|đợt|vòng|khu vực|học kỳ|học kì|tổ)\\s+$", "gi"), m.input.slice(0, m.index))) {
    return word.toLowerCase();
  }
  return fullmatch(r("[BCDFGHKLMNPQRSTVXZĐ]{2,}|[IVX]+|\\dK|\\d+(?!M[23]$)[A-WYZ]\\d+|[A-ZĐ]{1,3}\\d+"), word) ? word : word.toLowerCase();
}

function _signs(text) {
  let [signs, words] = [new Set(text), findall(r("(?:(?![_])[])+"), text)];
  if (!isdisjoint(signs, "123456789")) {
    signs.add(_D);
  }
  if (search(_CAPITALS, text)) {
    signs.add(_C);
  }
  if (!isdisjoint(_SHORT_FORMS, [...words].map((w) => w.toLowerCase()))) {
    signs.add(_T);
  }
  if (search(_POINT, text)) {
    signs.add(_P);
  }
  if (!isdisjoint(_ROMANS, words)) {
    signs.add(_R);
  }
  return signs;
}

function expand(text) {
  let parts;
  text = [...split(sub(r("[­​-‏⁠﻿]"), "", text).replaceAll("Ð", "Đ").replaceAll("ð", "đ"))].join(" ");
  text = sub(r("(?<![])dd(?=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])"), "đ", sub(r("(?<![])D[Dd](?=[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])"), "Đ", text));
  if (has(text, "en>")) {
    parts = splitAt(r("(<en>[^<]*<\\/en>)"), text);
    if (parts.length > 1) {
      return strip([...[...parts].map((p) => p.startsWith("<en>") && p.endsWith("</en>") ? p : `${" ".repeat(Number(p.startsWith(" ")))}${expand(p)}${" ".repeat(Number(p.endsWith(" ")))}`)].join(""));
    }
    text = [...split(sub(r("<\\/?en>"), " ", text))].join(" ");
  }
  if (is_english_text(text)) {
    return text;
  }
  text = sub(r("(?:\\d+[.,:/\\-]){12,}\\d*"), (m) => sub(r("\\D+"), ", ", m[0]), text);
  if (_is_shouting(text)) {
    text = sub(r("(?<![])(BSCKII|BSCKI|BSCK2|BSCK1|TSKH|CKII|BSNT|NSND|NSƯT|NGND|NGƯT|TTND|TTƯT|PGS|ThS|Ths|NCS|CKI|CK2|CK1|KTS|HLV|GS|TS|BS|Bs|DS|ĐD|LS|KS|NS|CN)\\.\\s*(?=[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ])"), (m) => _TITLES[m[1]] + " ", text);
    text = sub(r("(?<![])TP\\.\\s*(?!HCM)"), "thành phố ", text);
    text = sub(r("(?:(?![_])[])+"), _quiet, text);
  }
  text = _apply(_pronouns(text));
  text = sub(r("(?<![])(năm) (?=năm(?![]))", "gi"), "$1 qzq ", text);
  return [...split(text)].join(" ");
}

function repair(expanded, normalized) {
  let names, spelled;
  for (let word of [...new Set(findall(r("(?<![])[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]*P[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]*(?![])"), expanded))].sort((a, b) => b.length - a.length)) {
    names = [...word].map((c) => c !== "P" ? get(_LETTERS, c, "") : "phê");
    if (all([...names].map((n) => n !== ""))) {
      spelled = [...names].join(" ");
      normalized = sub(r("(?<![])" + spelled + "(?![])"), spelled.replaceAll("phê", "pê"), normalized);
    }
  }
  return sub(r("(?<![])tháng bốn(?![])"), "tháng tư", normalized.replaceAll(`${_KEEP} `, ""));
}

export { without_markdown, is_english_text, expand, repair };
