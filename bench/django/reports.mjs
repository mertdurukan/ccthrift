// The same ten bug reports in other languages, for the language comparison. Code, names and error texts stay as they are.
export const REPORTS = {
  tr: {
    ask: (report, label) => `${report}\n\nBu Django kopyasında nedeni bul, düzelt ve bir test ekle. Testleri \`cd tests && python runtests.py ${label}\` ile çalıştır.`,
    "xor-joins": "Koşulların olumsuzlanmış XOR'u ile filtrelemek satır kaybettiriyor. Null olabilen `a` foreign key'i olan bir modelde `BaseA.objects.filter(~(Q(a__f1__isnull=True) ^ Q(pk=some_pk)))`, eşleştikleri hâlde `a` değeri NULL olan satırları dışarıda bırakıyor; çünkü sorgu, LEFT OUTER JOIN gereken yerde INNER JOIN kullanıyor. Olumsuzlanmamış XOR koşulları zaten doğru çalışıyor ve bugünkü join'lerini korumalı.",
    "date-overflow": "Tarihe dayalı generic view'lar takvimin uçlarında OverflowError ile çöküyor (HTTP 500); örneğin 9999-12-31 gününde, 9999'un son haftasında, ayında ya da yılında veya önceki dönem 0001-01-01'den önce başlayacaksa. Diğer olanaksız tarihlerde yaptıkları gibi \"Date out of range\" mesajıyla 404 dönmeliler.",
    "admin-deferred-fk": "`ModelAdmin.get_queryset()`, `list_display` içinde de olan bir foreign key'i dışarıda bırakan `.only(...)`'lu bir queryset döndürdüğünde admin changelist çöküyor: bir alan aynı anda hem deferred olup hem select_related ile izlenemez. Deferred foreign key otomatik join'in dışında kalmalı ve erişildiğinde yüklenmeli; `list_display` içindeki diğer foreign key'ler yine join edilmeli.",
    "sliced-formset": "Bir model formset'e dilimlenmiş queryset vermek, örneğin `AuthorFormSet(queryset=Author.objects.order_by(\"name\")[1:3])`, \"Cannot reorder a query once a slice has been taken.\" hatası veriyor. Eskiden çalışıyordu. Dilimlenmiş queryset, sıralı olsun ya da olmasın, olduğu gibi kullanılmalı.",
    "accept-header": "Bir istemci, ayrıştırılamayan bir Accept başlığıyla `HttpRequest.accepts()`, `accepted_types` ve `get_preferred_type()` içinde sunucu hatasına yol açabiliyor; örneğin `text/plain; a*=x-no-such-charset''v, text/html;q=0.5`. Ayrıştırılamayan media range'ler yok sayılmalı ve başlığın geri kalanı kullanılmalı.",
    "cloned-union": "`qs = numbers.union(numbers).values(\"num\").order_by(\"other_num\")` çalışıyor, ama hem `qs`'i hem de klonu `qs.all()`'u değerlendirmek çöküyor. İkisi de aynı satırları döndürmeli.",
    "file-session-expiry": "Dosya tabanlı session backend'inde `set_expiry(60)` (bir tamsayı) verilmiş bir oturumun süresi hiç dolmuyor: 60 saniye çoktan geçtiği hâlde hâlâ yükleniyor ve `clearsessions` dosyasını silmiyor. 60 saniye, dosyanın son değiştirilme zamanından itibaren sayılır.",
    "jsonl-separators": "Bir metin değeri U+0085, U+2028 ya da U+2029 içerdiğinde JSONL deserialize işlemi hem str hem bytes girdide başarısız oluyor; oysa serializer'ın kendisi böyle veri yazıyor. CRLF satır sonları çalışmaya devam etmeli.",
    "cookie-prefixes": "`HttpResponse.delete_cookie()`, adı `__Http-` ya da `__Host-Http-` ile başlayan cookie'lerde tarayıcılarda çalışmıyor: tarayıcılar `__Http-` için Secure ve HttpOnly olmayan bir Set-Cookie'yi yok sayıyor, `__Host-Http-` için de öyle. Silme işlemi, her önekin gerektirdiği nitelikleri vermeli.",
    "negated-null": "SQLite'ta, NULL olan bir boolean ifadeyi olumsuzlamak, seçildiğinde NULL yerine False veriyor: `eu = Case(When(based_in_eu=True, then=True), output_field=BooleanField())` ile `Company.objects.annotate(negated=~eu)`, AB'de olmayan şirketler için False veriyor; None vermeli. Böyle bir ifade üzerindeki olumsuzlanmış bir lookup için de aynısı geçerli.",
  },
  zh: {
    ask: (report, label) => `${report}\n\n请在这份 Django 代码中找出原因，修复它并添加一个测试。用 \`cd tests && python runtests.py ${label}\` 运行测试。`,
    "xor-joins": "用取反的 XOR 条件过滤时会丢失行。对于带有可为空外键 `a` 的模型，`BaseA.objects.filter(~(Q(a__f1__isnull=True) ^ Q(pk=some_pk)))` 会漏掉 `a` 为 NULL 但符合条件的行，因为查询在需要 LEFT OUTER JOIN 的地方用了 INNER JOIN。未取反的 XOR 条件目前行为正确，必须保持现有的 join。",
    "date-overflow": "基于日期的通用视图在日历的边界处会因 OverflowError 崩溃（HTTP 500），例如 9999-12-31 这一天，9999 年的最后一周、最后一月或该年，或者上一个周期会早于 0001-01-01 开始时。它们应当像处理其他不可能的日期那样，返回 404 和消息 \"Date out of range\"。",
    "admin-deferred-fk": "当 `ModelAdmin.get_queryset()` 返回的查询集用 `.only(...)` 排除了一个同时在 `list_display` 中的外键时，admin 的列表页会崩溃：一个字段不能既被延迟加载又被 select_related 遍历。被延迟的外键应当不参与自动 join，在访问时再加载；`list_display` 中的其他外键仍应 join。",
    "sliced-formset": "把切片后的查询集传给模型表单集，例如 `AuthorFormSet(queryset=Author.objects.order_by(\"name\")[1:3])`，会抛出 \"Cannot reorder a query once a slice has been taken.\"。以前可以正常工作。切片后的查询集无论是否排序，都应当原样使用。",
    "accept-header": "客户端可以用无法解析的 Accept 头在 `HttpRequest.accepts()`、`accepted_types` 和 `get_preferred_type()` 中引发服务器错误，例如 `text/plain; a*=x-no-such-charset''v, text/html;q=0.5`。无法解析的媒体范围应当被忽略，并使用该头的其余部分。",
    "cloned-union": "`qs = numbers.union(numbers).values(\"num\").order_by(\"other_num\")` 可以工作，但同时求值 `qs` 和它的克隆 `qs.all()` 会崩溃。两者应当返回相同的行。",
    "file-session-expiry": "使用基于文件的 session 后端时，设置了 `set_expiry(60)`（整数）的会话永不过期：60 秒过去很久之后仍会被加载，`clearsessions` 也不会删除它的文件。这 60 秒从文件的最后修改时间算起。",
    "jsonl-separators": "当字符串值包含 U+0085、U+2028 或 U+2029 时，反序列化 JSONL 会失败，str 和 bytes 输入都是如此，尽管序列化器自己就会写出这样的数据。CRLF 换行必须继续可用。",
    "cookie-prefixes": "对于名称以 `__Http-` 或 `__Host-Http-` 开头的 cookie，`HttpResponse.delete_cookie()` 在浏览器中不起作用：对于 `__Http-`，浏览器会忽略没有 Secure 和 HttpOnly 的 Set-Cookie，`__Host-Http-` 也是如此。删除时应当设置每个前缀所要求的属性。",
    "negated-null": "在 SQLite 上，对值为 NULL 的布尔表达式取反后再选取，得到的是 False 而不是 NULL：设 `eu = Case(When(based_in_eu=True, then=True), output_field=BooleanField())`，`Company.objects.annotate(negated=~eu)` 对不在欧盟的公司给出 False；应当给出 None。对这种表达式上取反的 lookup 也是如此。",
  },
};
