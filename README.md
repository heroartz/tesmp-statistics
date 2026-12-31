# TESMP Statistics Discord Bot

`tesmp.net` Minecraft sunucusundaki canlı verileri Discord'a taşıyan TypeScript tabanlı Discord botu.

## Özellikler & Komutlar

Tüm slash komutları Minecraft'ın kendi oyun içi arayüzünü (envanter, tooltip, scoreboard) referans alan tutarlı piksel sistemiyle (`Monocraft`, 16×16 piksel ikonlar, `#1D1D21` / `#2B2B30` bevel'li paneller, `tr-TR` sayı biçimi) PNG kart olarak yanıt verir:

- **Canlı Bot Durumu:** `tesmp.net/api/v1/server-status` üzerinden anlık oyuncu sayısını çekip botun durumunda (`İzliyor: 108 oyuncu • tesmp.net`) gösterir (erişim sorunu olursa `mcstatus.io` ve `mcsrvstat.us` yedeklerine düşer).
- **`/oyuncu <isim>`:** Canlı autocomplete ile oyuncunun 2 basamaklı kaide üstünde tam vücut skini, global `#sıra` etiketli PvP & dünya istatistikleri, ayrı Ekonomi & Piyasa paneli (`Para`, `Shard`, aktif ihale/siparişler) ve aktif bounty rozeti kartı.
- **`/wrapped <isim>`:** Canlı autocomplete ve Discord `Başla / Önceki / Sonraki` + 6 sekme butonuyla gezilen 6 slaytlık etkileşimli **TeSMP Wrapped** (*Giriş → Unvan → Savaş → Dünya → Ekonomi → Paylaşılabilir Özet*; `tesmp.me` para, shard, bounty, canlı piyasa ve global sıralama verileri dahil).
- **`/bounty`:** Aktif kelle ödülleri (bounty) listesi, toplam ödül havuzu ve oyuncu kafaları kartı (`tesmp.me`).
- **`/siralama <tur>`:** 11 farklı kategoride canlı liderlik sıralaması kartı (`Para`, `Shard`, `Bounty`, `Klanlar`, `Klan Parası`, `Oynama Süresi`, `Öldürme`, `Ölüm`, `Mob Öldürme`, `Kırılan Blok`, `Koyulan Blok`).
- **`/klan <isim>`:** Klan sıralaması, toplam öldürme/para ve üye kadrosu kartı (`tesmp.me`).
- **`/ekonomi`:** Sunucudaki toplam para & shard arzı, 24 saatlik ticaret hacmi ve en popüler eşyalar kartı (`tesmp.me`).
- **`/ihale [ara] [sirala]`:** Canlı açık artırma / auction house ilanları kartı (eşya veya satıcı arama ve fiyat sıralama destekli).
- **`/siparisler [ara] [sirala]`:** Canlı açık alım siparişleri (orders) kartı.
- **`/fiyat <esya>`:** 1.638 Türkçe Minecraft eşyası arasında canlı autocomplete ile `/sell` değeri, aktif ihale taban/medyan/tavan fiyatı, en yüksek alım siparişi ve son satış geçmişi kartı.
- **`/skin <isim> [gorunum]`:** Canlı autocomplete ile oyuncunun tam vücut veya kafa görseli kartı.
- **`/sunucu`:** Canlı toplam oyuncu sayısı, alt sunucu dağılımı (`Lobi`, `Nether`, `Overworld 1-4`), Java sürümü ve Discord topluluk kartı.
- **`/satinalimlar [tur] [adet]`:** Oyuncu 3D kafa ikonlarıyla mağazadaki son satın alımlar kartı (`Rütbe`, `Kasa Anahtarı`, `Shard` filtreli).
- **`/market`:** Gerçek ürün görselleriyle TeSMP mağazasındaki öne çıkan ürünler ve fiyat kartı.
- **`/guncellemeler [kategori] [adet]`:** Son güncelleme notları veya blog rehberleri kartı.
- **`/kurallar`:** 2 sütunlu Minecraft kurallar panosu kartı.
- **`/modlar`:** Yasaklı ve izin verilen Minecraft modları karşılaştırma kartı.
- **`/oyunkomutlari [kategori] [ara]`:** Tüm oyun içi komutlar genel bakış, kategori detay ve arama kartı.
- **`/ping`:** Klasik 5 çubuklu Minecraft sinyal göstergeli gecikme kartı.

## Kullanılan Public Uç Noktaları

### `tesmp.net`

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

### `tesmp.me`

| Uç Nokta | Açıklama |
| --- | --- |
| `GET /api/bounties` | Aktif kelle ödülleri (bounty) |
| `GET /api/leaders/<tur>` | 11 kategoride canlı liderlik sıralamaları |
| `GET /api/teams/<isim>` | Klan sıralaması, bütçesi ve üye listesi |
| `GET /api/players/<isim>` | Oyuncu para, shard ve aktif bounty verisi |
| `GET /api/economy` | Sunucu para/shard arzı ve işlem geçmişi |
| `GET /api/summary` | 24 saatlik piyasa hacmi ve en popüler eşyalar |
| `GET /api/market` | Canlı ihale ilanları, alım siparişleri ve son satışlar |
| `GET /api/worth` | Eşyaların `/sell` sunucu satış fiyatları |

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
