# TESMP Statistics Discord Bot

`tesmp.net` Minecraft sunucusundaki canlı verileri Discord'a taşıyan TypeScript tabanlı Discord botu.

## Özellikler & Komutlar

Tüm slash komutları modern Mojang / Minecraft OreUI estetiğiyle (0px keskin köşeler, `#141418` / `#1C1C22` / `#25252D` deepslate yüzeyler, 2px piksel bevel derinliği, oyun içi piksel ikonlar, başlıklarda `Pixelify Sans`, sayı ve etiketlerde `JetBrains Mono` ve 3D taş podyum ile) özel PNG kart olarak yanıt verir:

- **Canlı Bot Durumu:** `tesmp.net/api/v1/server-status` üzerinden anlık oyuncu sayısını çekip botun durumunda (`İzliyor: 108 oyuncu • tesmp.net`) gösterir (erişim sorunu olursa `mcstatus.io` ve `mcsrvstat.us` yedeklerine düşer).
- **`/oyuncu <isim>`:** Canlı autocomplete ile oyuncunun 3D tam vücut skinini podyum üzerinde gösteren, Minecraft stilinde profil ve istatistik kartı.
- **`/skin <isim> [gorunum]`:** Canlı autocomplete ile oyuncunun rütbe renkli 3D podyum üzerinde tam vücut veya 3D kafa kartı.
- **`/sunucu`:** Canlı toplam oyuncu sayısı, alt sunucu dağılımı (`Lobi`, `Nether`, `Overworld 1-4`), Java sürümü ve Discord topluluk kartı.
- **`/satinalimlar [tur] [adet]`:** Oyuncu 3D kafa ikonlarıyla mağazadaki son satın alımlar kartı (`Rütbe`, `Kasa Anahtarı`, `Shard` filtreli).
- **`/market`:** Gerçek ürün görselleriyle TeSMP mağazasındaki öne çıkan ürünler ve fiyat kartı.
- **`/guncellemeler [kategori] [adet]`:** Son güncelleme notları veya blog rehberleri kartı.
- **`/kurallar`:** 2 sütunlu Minecraft kurallar panosu kartı.
- **`/modlar`:** Yasaklı ve izin verilen Minecraft modları karşılaştırma kartı.
- **`/oyunkomutlari [kategori] [ara]`:** Tüm oyun içi komutlar genel bakış, kategori detay ve arama kartı.
- **`/ping`:** Klasik 5 çubuklu Minecraft sinyal göstergeli gecikme kartı.

## Kullanılan `tesmp.net` Public Uç Noktaları

| Uç Nokta | Açıklama |
| --- | --- |
| `GET /api/v1/server-status` | Canlı oyuncu sayısı, Java sürümü ve alt sunucu dağılımı |
| `GET /api/v1/players?q=<isim>` | Oyuncu arama / otomatik tamamlama |
| `GET /api/v1/players/<isim>` | Oyuncu profili ve oyun içi istatistikler |
| `GET /kafa/<isim>/<boyut>?view=head\|body` | Oyuncu 3D kafa / tam vücut görseli (`image/png`) |
| `GET /__data.json` | Discord topluluk sayıları ve son mağaza satın alımları |
| `GET /kesfet/__data.json` | Mağazada öne çıkan ürünler ve fiyatlar |
| `GET /api/v1/posts?category=guncelleme\|blog` | Güncelleme notları ve blog yazıları |
| `GET /api/v1/posts/yasakli-modlar` | Yasaklı ve izin verilen mod rehberi |
| `GET /api/v1/pages/oyun-kurallari` | Sunucu kuralları |
| `GET /api/v1/pages/komutlar` | Oyun içi komut listesi |

## Kurulum

1. Bağımlılıkları kurun:
   ```bash
   npm install
   ```

2. `.env.example` dosyasını `.env` olarak kopyalayıp bot tokenınızı girin:
   ```env
   DISCORD_TOKEN=buraya_bot_tokeninizi_yazin
   DISCORD_GUILD_ID=
   MC_SERVER_HOST=tesmp.net
   STATUS_UPDATE_INTERVAL_MS=60000
   ```

3. Botu çalıştırın:
   - Production (otomatik derler ve başlatır):
     ```bash
     npm start
     ```
   - Geliştirme modu:
     ```bash
     npm run dev
     ```
