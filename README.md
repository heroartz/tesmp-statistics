# TeSMP Statistics Discord Bot

TeSMP Minecraft sunucusu (`tesmp.net`) için hazırlanmış, TypeScript tabanlı Discord istatistik botudur. Sunucunun canlı oyuncu sayısını botun durumunda otomatik olarak gösterir ve oyuncu profilleri, ekonomi, ihale evi, kelle ödülleri, klanlar, liderlik sıralamaları ve sunucu rehberleri gibi verileri Minecraft oyun içi arayüzü stilinde görsel kartlar olarak Discord'a taşır.

## Öne Çıkan Özellikler

- Bot durumunda anlık sunucu oyuncu sayısını düzenli aralıklarla günceller.
- Tüm slash komutları metin yığını yerine Minecraft envanter ve scoreboard stilinde PNG kart olarak yanıt verir.
- `tesmp.net` ve `tesmp.me` üzerindeki herkese açık verileri tek bir botta birleştirir.
- Oyuncu ve eşya aramalarında canlı otomatik tamamlama (autocomplete) desteği sunar.
- 6 slayttan oluşan ve Discord butonlarıyla gezilebilen etkileşimli TeSMP Wrapped deneyimi içerir.

## Komutlar

### Oyuncu ve Profil

| Komut | Açıklama |
| --- | --- |
| `/oyuncu <isim>` | Oyuncunun tam vücut skini, global sıralamaları, PvP ve dünya istatistikleri, para/shard bakiyesi, aktif piyasa durumu ve kelle ödülünü gösterir. |
| `/wrapped <isim>` | 6 slaytlık etkileşimli TeSMP Wrapped kartı oluşturur (Giriş, Unvan, Savaş, Dünya, Ekonomi, Özet). |
| `/skin <isim> [gorunum]` | Oyuncunun tam vücut veya kafa görselini yüksek kaliteli kart olarak gösterir. |

### Ekonomi, Piyasa ve Sıralama

| Komut | Açıklama |
| --- | --- |
| `/bounty` | Sunucudaki aktif kelle ödüllerini (bounty) ve toplam ödül havuzunu listeler. |
| `/siralama <tur>` | Para, shard, bounty, klanlar, oynama süresi, öldürme, ölüm, mob öldürme ve blok kategorilerinde canlı sıralamaları gösterir. |
| `/klan <isim>` | Belirtilen klanın sıralamasını, toplam öldürmesini, takım parasını ve üye kadrosunu gösterir. |
| `/ekonomi` | Dolaşımdaki toplam para, shard arzı, işlem hacimleri ve en çok işlem gören eşyaları gösterir. |
| `/ihale [ara] [sirala]` | Canlı ihale evi ilanlarını listeler; eşya adına veya satıcıya göre filtreleme ve sıralama yapar. |
| `/siparisler [ara] [sirala]` | Canlı açık alım siparişlerini, teslimat durumlarını ve birim teklif fiyatlarını listeler. |
| `/fiyat <esya>` | Seçilen eşyanın `/sell` birim, stack ve shulker değerleri ile canlı ihale ve sipariş fiyatlarını gösterir. |

### Sunucu ve Rehber

| Komut | Açıklama |
| --- | --- |
| `/sunucu` | Canlı oyuncu sayısı, alt sunucu dağılımı, Java sürümü ve Discord topluluk bilgilerini gösterir. |
| `/satinalimlar [tur] [adet]` | Mağazadaki son satın alımları (Rütbe, Kasa Anahtarı, Shard) gösterir. |
| `/market` | TeSMP mağazasındaki öne çıkan ürünleri ve güncel fiyatları gösterir. |
| `/guncellemeler [kategori] [adet]` | Son sunucu güncelleme notlarını veya blog yazılarını listeler. |
| `/kurallar` | Sunucu kurallarını özet pano olarak gösterir. |
| `/modlar` | Yasaklı ve izin verilen Minecraft modlarını listeler. |
| `/oyunkomutlari [kategori] [ara]` | Oyun içi komut kategorilerini ve açıklamalarını gösterir. |
| `/ping` | Botun anlık gecikme (ping) değerini gösterir. |

## Gereksinimler

Kuruluma başlamadan önce bilgisayarınızda veya sunucunuzda aşağıdaki araçların kurulu olduğundan emin olun:

- [Node.js](https://nodejs.org/) sürüm 20 veya üzeri (`npm` ile birlikte gelir)
- [Git](https://git-scm.com/)
- Bir Discord hesabı ve yönetici iznine sahip olduğunuz bir Discord sunucusu

Kurulu sürümleri kontrol etmek için terminalde şu komutları çalıştırabilirsiniz:

```bash
node -v
npm -v
git --version
```

## Kurulum

### 1. Discord Botu Oluşturma

1. [Discord Developer Portal](https://discord.com/developers/applications) sayfasına girin ve **New Application** butonuna tıklayarak uygulamanıza bir isim verin.
2. Sol menüden **Bot** sekmesine geçin.
3. **Reset Token** butonuna tıklayarak bot tokenınızı oluşturun ve güvenli bir yere kopyalayın. Bu tokenı asla kimseyle paylaşmayın ve GitHub'a yüklemeyin.
4. Sol menüden **OAuth2 -> URL Generator** bölümüne girin:
   - **Scopes** kısmında `bot` ve `applications.commands` kutularını işaretleyin.
   - **Bot Permissions** kısmında `View Channels`, `Send Messages`, `Attach Files` ve `Embed Links` izinlerini seçin.
5. Sayfanın en altında oluşan davet bağlantısını tarayıcıda açıp botu Discord sunucunuza ekleyin.

### 2. Projeyi İndirme ve Bağımlılıkları Kurma

Terminali açıp projeyi klonlayın ve gerekli paketleri kurun:

```bash
git clone https://github.com/heroartz/tesmp-statistics.git
cd tesmp-statistics
npm install
```

### 3. Ortam Değişkenlerini (.env) Ayarlama

Proje klasöründeki `.env.example` dosyasını `.env` adıyla kopyalayın:

**Windows (CMD):**
```cmd
copy .env.example .env
```

**Windows (PowerShell):**
```powershell
Copy-Item .env.example .env
```

**Linux / macOS:**
```bash
cp .env.example .env
```

Ardından `.env` dosyasını bir metin düzenleyiciyle açıp kendi bilgilerinizi girin:

```env
DISCORD_TOKEN=buraya_bot_tokeninizi_yazin
DISCORD_GUILD_ID=
MC_SERVER_HOST=tesmp.net
STATUS_UPDATE_INTERVAL_MS=60000
```

| Değişken | Zorunlu | Açıklama |
| --- | --- | --- |
| `DISCORD_TOKEN` | Evet | Discord Developer Portal üzerinden aldığınız bot tokenı. |
| `DISCORD_GUILD_ID` | Hayır | Tek bir sunucu ID'si girerseniz slash komutları o sunucuya anında yüklenir. Boş bırakırsanız komutlar global olarak kaydedilir (Discord tarafında görünmesi birkaç dakika sürebilir). |
| `MC_SERVER_HOST` | Hayır | Takip edilecek Minecraft sunucu adresi. Varsayılan: `tesmp.net`. |
| `STATUS_UPDATE_INTERVAL_MS` | Hayır | Bot durumunun yenilenme süresi (milisaniye). Minimum `15000`, varsayılan `60000` (1 dakika). |

### 4. Botu Çalıştırma

**Normal (Production) çalıştırma:**
```bash
npm start
```
`npm start` komutu önce TypeScript kodunu otomatik olarak `dist/` klasörüne derler, ardından botu başlatır.

**Geliştirme (Development) modu:**
```bash
npm run dev
```
Kodda yaptığınız değişiklikleri algılar ve botu otomatik olarak yeniden başlatır.

**Diğer yararlı komutlar:**
```bash
npm run build      # Sadece TypeScript derlemesi yapar
npm run typecheck  # Derleme yapmadan tip kontrolü çalıştırır
```

### 5. Sunucuda 7/24 Çalıştırma (PM2)

Botu bir VDS veya sunucuda terminal kapansa bile açık tutmak için [PM2](https://pm2.keymetrics.io/) kullanabilirsiniz:

```bash
npm install -g pm2
npm run build
pm2 start dist/index.js --name tesmp-bot
pm2 save
```

Logları izlemek veya botu yeniden başlatmak için:

```bash
pm2 logs tesmp-bot
pm2 restart tesmp-bot
```

## Güncelleme

Yeni bir güncelleme geldiğinde proje klasöründe şu komutları sırayla çalıştırmanız yeterlidir:

```bash
git pull
npm install
npm start
```

PM2 kullanıyorsanız son adımda `npm run build` ve ardından `pm2 restart tesmp-bot` komutlarını çalıştırın.

## Sık Karşılaşılan Sorunlar

- **`'tsc' is not recognized` veya `Cannot find module '.../dist/index.js'` hatası:** Bağımlılıklar henüz kurulmamış demektir. Önce `npm install` komutunu çalıştırıp ardından tekrar `npm start` deneyin.
- **Windows PowerShell'de `npm.ps1 cannot be loaded` hatası:** PowerShell yerine Komut İstemi (CMD) kullanın veya PowerShell içinde `npm` yerine `npm.cmd` yazın (örneğin `npm.cmd install` ve `npm.cmd start`).
- **Slash komutları Discord'da görünmüyor:** Botu sunucuya davet ederken `applications.commands` izninin seçili olduğundan emin olun. Global komutlar hemen görünmezse `.env` dosyasına `DISCORD_GUILD_ID` değerini ekleyip botu yeniden başlatın.
- **`DISCORD_TOKEN ortam değişkeni tanımlı değil` hatası:** `.env.example` dosyasının `.env` olarak kopyalandığından ve `DISCORD_TOKEN=` karşısına geçerli token yazıldığından emin olun.

## Kullanılan Teknolojiler

- [TypeScript](https://www.typescriptlang.org/)
- [discord.js v14](https://discord.js.org/)
- [@napi-rs/canvas](https://github.com/Brooooooklyn/canvas)
- [Monocraft](https://github.com/IdreesInc/Monocraft) piksel yazı tipi
