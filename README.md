# TESMP Statistics Discord Bot

`tesmp.net` Minecraft sunucusundaki canlı verileri Discord'a taşıyan TypeScript tabanlı Discord botu.

## Özellikler & Komutlar

- **Canlı Bot Durumu:** `tesmp.net/api/v1/server-status` üzerinden anlık oyuncu sayısını çekip botun durumunda (`İzliyor: 108 oyuncu • tesmp.net`) gösterir (erişim sorunu olursa `mcstatus.io` ve `mcsrvstat.us` yedeklerine düşer).
- **`/oyuncu <isim>`:** Canlı otomatik tamamlama (autocomplete) ile oyuncu profili, rütbe, takım, oyun süresi, PvP istatistikleri (öldürme, ölüm, KDR), mob/blok istatistikleri, 3D kafa görseli ve (site ayarında açıksa) bakiye/shard bilgisi.
- **`/skin <isim> [gorunum]`:** Canlı autocomplete ile oyuncunun 3D tam vücut veya 3D kafa skin görseli.
- **`/sunucu`:** Canlı toplam oyuncu sayısı, alt sunucu dağılımı (`Lobi`, `Nether`, `Overworld 1-4`), Java sürümü ve Discord topluluk istatistikleri.
- **`/satinalimlar [tur] [adet]`:** Mağazadaki son satın alımlar (Rütbe, Kasa Anahtarı, Shard filtreli).
- **`/market`:** TeSMP mağazasındaki öne çıkan ürünler ve güncel fiyatlar.
- **`/guncellemeler [kategori] [adet]`:** Son güncelleme notları veya blog rehberleri.
- **`/kurallar`:** Sunucu kuralları.
- **`/modlar`:** Yasaklı ve izin verilen Minecraft modları.
- **`/oyunkomutlari [kategori] [ara]`:** Tüm oyun içi komutlar (kategori filtreli ve aramalı).
- **`/ping`:** Bot ve Discord API WebSocket gecikmesi.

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
