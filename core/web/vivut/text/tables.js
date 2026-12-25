// What the normalizer knows by heart. "km=ki lô mét|..." is a table, <en>...</en> marks English.
// Taken from sea-g2p 0.13 (https://github.com/pnnbao97/sea-g2p), see normalizer.js.

const table = (text) => Object.assign(Object.create(null), Object.fromEntries(text.trim().split(/\|\s*/).map((row) => row.split(/(?<=.)=/s))));
const words = (text) => new Set(text.trim().split(/\s+/));

// Capitals that are spelled in English, whatever is around them.
export const ENGLISH_LETTERS = words(`
  IT US UK AI ID IP PC TV CD DVD CI USB GPS SUV CEO CFO CTO GDP FBI CIA NBA DJ IQ EQ MV EP SEO AM PM NY HP MIT UCLA NYU 
  USC RMIT NUS NTU ANU LSE UN IMF WB ADB OECD UNDP UNHCR ILO IAEA IBM BMW LG MSI AMD TSMC VW GM BBC CNN HBO MTV ESPN 
  NFL MLB UFC PSG HSBC ANZ UOB DBS KFC API SDK CPU GPU SSD HDD OS SSL HTTP HTML CSS SQL XML DNS LAN HDMI UI UX QR NFC 
  VR AR GPT LLM OCR SMS MMS CMS CRM ERP GB TB MB KB KPI OKR IPO NDA MOU SME CV MBA ROE USD EUR GBP JPY CNY MC VJ BTS 
  ASMR AFK GPA CBRE KOL PT ATM VPN CNC PCR LCD RGB IPS VGA FPS FTP MRI CT ECG EEG ICU BMI IVF HPV CPI FDI ODA FTA ETF 
  ROA EPS ASR TTS AQI CTR ROAS ML DB RTX MRSA ASQ LSTM RNN NLP TPU SLM WER CER VAE MoE LGBT PE DOP SOP OEM ODM OT`);
// Capitals that are read as a word.
export const READ_AS_WORDS = words(`
  NASA NATO ASEAN OPEC SARS FIFA UNIC RAM VRAM COVID IELTS STEM ROM ISO SEA UEFA EURO VAR ASIAD INTERPOL UNICEF TOEFL 
  TOEIC PISA STEAM SAT GMAT EBITDA AIDS MERS ECMO LASIK FED NASDAQ UPCOM FOMO YOLO ASAP RADAR LASER LIDAR SONAR SCUBA 
  GIF JPEG UNIX WIFI SIM LED VIP SPA GYM POS SWAT SEAL WASP COBOL BASIC OLED COVAX BRICS APEC VUCA PERMA DINK MENA EPIC 
  OASIS BASE DART IDEA CHAOS SMART FANG BLEU REST ERROR SOTA BERT RAG ONNX ReLU ELO CAPTCHA ELISA SCADA MOSFET NEET 
  REIT EBIT GINI NSAID PET SELECT FROM WHERE ORDER BY LIMIT OFFSET GROUP HAVING JOIN LEFT RIGHT INNER OUTER ON AS AND 
  OR NOT IN BETWEEN LIKE IS NULL TRUE FALSE CASE WHEN THEN ELSE END UNION INTERSECT EXCEPT DESC`);
// Names and terms, exactly as written.
export const TERMS = table(`
  JSON=<en>j</en> son|VRAM=<en>v</en> ram|arXiv=arxiv|SaaS=saas|ASIAD=a si át|SEA Games=sea games|
  NVIDIA=<en>n v d a</en>|VN-Index=<en>v n</en> index|VNIndex=việt nam index|MS DOS=<en>m s</en> dos|MS-DOS=<en>m s</en> dos|
  B2B=<en>b</en> two <en>b</en>|MI5=<en>m i</en> five|MI6=<en>m i</en> six|2FA=two <en>f a</en>|TX-0=<en>t x</en> zero|
  IPv6=<en>i p v</en> sáu|IPv4=<en>i p v</en> bốn|Washington D.C=washington <en>d c</en>|
  Washington DC=washington <en>d c</en>|KI=ca i`);
// In names such as VNDirect and HNReview. Where they stand alone, rules.js has read them.
export const SHORT_FORMS = table(`
  VN=việt nam|HN=hà nội|HCM=hồ chí minh|TP=thành phố|TW=trung ương|BS=bác sĩ|BV=bệnh viện|CP=cổ phần|GS=giáo sư|PGS=phó giáo sư|
  TS=tiến sĩ|KS=kỹ sư|GV=giáo viên|SV=sinh viên|HLV=huấn luyện viên|TBT=tổng bí thư|BCH=ban chấp hành|BTC=ban tổ chức|
  BQP=bộ quốc phòng|CLB=câu lạc bộ|CTY=công ty|HTX=hợp tác xã|KCN=khu công nghiệp|LHQ=liên hợp quốc|MST=mã số thuế|
  NXB=nhà xuất bản|VKS=viện kiểm sát`);
// Names in large or small letters.
export const BRANDS = table(`
  momo=mô mô|zalo=da lô|zalopay=da lô pay|zalo pay=da lô pay|vinmomo=vyn mô mô|bvbank=bê vê bank|tpbank=tê phê bank|
  tp bank=tê phê bank|oceanbank=ocean bank|shinhan=sin han|vietcombank=việt com bank|napas=na pát|viettel=việt theo|
  highlands=highlands|airbnb=air bi en bi|futa=phu ta|vnpay=vê en pay|misa=mi sa|gomo=gô mô|co.opmart=cô óp mart|
  coopmart=cô óp mart`);
export const UNITS = table(`
  km=ki lô mét|dm=đê xi mét|cm=xen ti mét|mm=mi li mét|nm=na nô mét|µm=mic rô mét|μm=mic rô mét|m=mét|kg=ki lô gam|
  g=gam|µg=mic rô gam|mg=mi li gam|km2=ki lô mét vuông|m2=mét vuông|cm2=xen ti mét vuông|mm2=mi li mét vuông|ha=héc ta|
  km3=ki lô mét khối|m3=mét khối|cm3=xen ti mét khối|mm3=mi li mét khối|l=lít|dl=đê xi lít|ml=mi li lít|hl=héc tô lít|
  kw=ki lô oát|mw=mê ga oát|gw=gi ga oát|kwh=ki lô oát giờ|kWh=ki lô oát giờ|mwh=mê ga oát giờ|wh=oát giờ|w=oát|hz=héc|
  khz=ki lô héc|mhz=mê ga héc|ghz=gi ga héc|pa=pascal|kpa=kilopascal|mpa=megapascal|bar=bar|mbar=millibar|
  atm=atmosphere|psi=<en>p s i</en>|j=joule|kj=kilojoule|cal=calorie|kcal=kilocalorie|h=giờ|p=phút|s=giây|sqm=mét vuông|
  cum=mét khối|gb=gigabyte|mb=megabyte|kb=kilobyte|tb=terabyte|db=decibel|oz=ounce|lb=pound|lbs=pounds|ft=feet|in=inch|
  dpi=<en>d p i</en>|ph=phê hát|gbps=gigabits per second|mbps=megabits per second|kbps=kilobits per second|
  gallon=gallon|mol=mol|mmol=mi li mol|ms=mi li giây|mah=mi li am pe giờ|ah=am pe giờ|mmhg=mi li mét thuỷ ngân|
  cmh2o=xen ti mét nước|µmol=mic rô mol|μmol=mic rô mol|meq=<en>m e q</en>|bpm=<en>b p m</en>`);
export const LETTERS = table(`
  a=a|b=bê|c=xê|d=đê|đ=đê|e=e|ê=ê|f=ép|g=gờ|h=hát|i=i|j=giây|k=ca|l=lờ|m=mờ|n=nờ|o=ô|ô=ô|ơ=ơ|p=phê|q=qui|r=rờ|s=ét|t=tê|
  u=u|ư=ư|v=vê|w=vê kép|x=ích|y=y|z=dét`);
export const DOMAINS = table(`
  com=com|vn=vê nờ|net=nét|org=o rờ gờ|edu=ê đu|gov=gờ o vê|io=i ô|biz=biz|info=info`);
export const SIGNS = table(`
  &=và|+=cộng|==bằng|#=thăng|>=lớn hơn|<=nhỏ hơn|≥=lớn hơn hoặc bằng|≤=nhỏ hơn hoặc bằng|±=cộng trừ|≈=xấp xỉ|/=trên|
  √=căn bậc hai|∛=căn bậc ba|∜=căn bậc bốn|→=đến|÷=chia|*=sao|×=nhân|^=mũ|~=khoảng|%=phần trăm|$=đô la|€=ê rô|£=bảng|
  ¥=yên|₩=won|₭=kíp|₱=bê xô|฿=bạc|Ω=ôm|@=a còng|≠=khác|∀=với mọi|∏=tích|∈=thuộc|∃=tồn tại|←=ngược lại|↔=tương đương|
  ⇒=suy ra|⇐=ngược lại|⇔=tương đương|∑=xích ma|∩=giao|∪=hội|¬=phủ định|∞=vô cùng|α=an pha|β=bê ta|γ=ga ma|δ=đen ta|
  ε=ép si lon|ϵ=thuộc|ζ=de ta|η=ê ta|θ=thê ta|ι=i ô ta|κ=cáp ba|λ=lam đa|ᴧ=và|μ=muy|Δ=đen ta|ν=nu|∆=đen ta|ξ=xi xi|
  ο=o mi ron|π=pi|ρ=ro|σ=xích ma|τ=tao|υ=úp si lon|φ=phi|χ=chi|ψ=si|ω=ô me ga|©=bản quyền|∫=tích phân|∮=tích phân đường|
  ∂=đạo hàm riêng|∇=nabla|∝=tỉ lệ với|∠=góc|⊥=vuông góc với|∥=song song với|⊂=là tập con của|⊆=là tập con của|⊃=chứa|
  ⊇=chứa|∅=tập rỗng|∉=không thuộc|≡=tương đương|≅=đồng dạng|∼=tương đương|∴=suy ra|∵=bởi vì|Σ=xích ma|⋅=nhân|·=nhân|
  ∓=trừ cộng|ℝ=tập số thực|ℕ=tập số tự nhiên|ℤ=tập số nguyên|ℚ=tập số hữu tỉ|ℂ=tập số phức|½=một phần hai|¼=một phần tư|
  ¾=ba phần tư|⅓=một phần ba|⅔=hai phần ba|⅕=một phần năm|⅖=hai phần năm|⅗=ba phần năm|⅘=bốn phần năm|⅙=một phần sáu|
  ⅚=năm phần sáu|⅛=một phần tám|⅜=ba phần tám|⅝=năm phần tám|⅞=bảy phần tám`);
export const ABOVE = table(`
  ⁰=không|¹=một|²=bình phương|³=lập phương|⁴=mũ bốn|⁵=mũ năm|⁶=mũ sáu|⁷=mũ bảy|⁸=mũ tám|⁹=mũ chín|ⁿ=mũ n|ⁱ=mũ i|⁻=trừ|
  ⁺=cộng|ˣ=mũ x|ʸ=mũ y|ᵏ=mũ k|ᵗ=mũ t`);
export const BELOW = table(`
  ₀=không|₁=một|₂=hai|₃=ba|₄=bốn|₅=năm|₆=sáu|₇=bảy|₈=tám|₉=chín|ᵢ=i|ⱼ=j|ₐ=a|ₑ=e|ₒ=o|ₓ=x|ₕ=h|ₖ=k|ₗ=l|ₘ=m|ₙ=n|ₚ=p|ₛ=s|ₜ=t|
  ᵣ=r|ᵤ=u|ᵥ=v|₊=cộng|₋=trừ`);
// Foreign letters that have no accent to take off.
export const PLAIN = table(`
  ß=ss|ẞ=SS|ø=o|Ø=O|ǿ=o|Ǿ=O|æ=ae|Æ=AE|œ=oe|Œ=OE|ł=l|Ł=L|þ=th|Þ=TH|ð=d|Ð=D|ħ=h|Ħ=H|ŧ=t|Ŧ=T|ı=i|ĸ=k|ŋ=ng|Ŋ=NG|ĳ=ij|Ĳ=IJ|
  ŀ=l|Ŀ=L|ŉ=n|ſ=s`);
// "R&D", "Q&A"
export const ENGLISH_PAIRS = words(`
  RD MA SP PG ATT HM FB QA RB TC JJ PL MM BW GT AE BQ DG SM BB PC`);
// Endings of file names.
export const FILES = words(`
  txt log tar gz zip rar sh py js ts cpp c h rs go java php json xml yaml yml md csv pdf doc docx xls xlsx ppt pptx exe 
  dll so config ini bat jpg jpeg png gif bmp svg webp wav mp3 mp4 avi mkv html css sql db iso apk`);
// After these a Roman numeral is a number.
export const ROMAN_LEADS = words(`
  kỉ chương phần hồi quyển tập kỳ kì khoản điều mục đời vua chiến hội khóa khoá đệ triều quý lần vòng thứ louis 
  napoléon napoleon henry george charles elizabeth edward william james richard john philip philippe frederick 
  ferdinand peter pierre catherine pius benedict leo gregory otto kỷ`);
export const ELEMENTS = words(`
  H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc 
  Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi 
  Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm`);
