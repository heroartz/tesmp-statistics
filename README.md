# TESMP Statistics Discord Bot

`tesmp.net` Minecraft sunucusundaki anlık oyuncu sayısını Discord bot durumunda gösteren ve temel slash komutlarını barındıran TypeScript tabanlı Discord botu.

## Özellikler

- **Canlı Oyuncu Sayısı Durumu:** `tesmp.net` sunucusundaki anlık oyuncu sayısını belirli aralıklarla çekip botun durumunda (`İzliyor: 431 oyuncu • tesmp.net`) gösterir.
- **Yedekli API Desteği:** Öncelikli olarak `api.mcstatus.io`, erişim sorunu olursa yedek olarak `api.mcsrvstat.us` kullanır.
- **`/ping` Komutu:** Bot gecikmesi (roundtrip) ve Discord WebSocket API ping değerini embed olarak gösterir.
- **Genişletilebilir Yapı:** Yeni komutlar `src/commands/` altına, yeni servisler `src/services/` altına eklenebilir.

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
   > **Not:** `DISCORD_GUILD_ID` doldurursanız slash komutları anında o sunucuda görünür. Boş bırakırsanız global olarak kaydedilir (Discord tarafında görünmesi birkaç dakika sürebilir).

3. Botu çalıştırın:
   - Geliştirme modu (dosya değişikliklerinde otomatik yeniden başlatır):
     ```bash
     npm run dev
     ```
   - Production derleme ve çalıştırma:
     ```bash
     npm run build
     npm start
     ```

## Proje Yapısı

```text
src/
├── config.ts               # .env yapılandırma ve doğrulama
├── index.ts                # Bot giriş noktası ve komut kaydı
├── types/
│   └── command.ts          # Slash komut arayüzü
├── commands/
│   ├── index.ts            # Komut kayıt listesi
│   └── ping.ts             # /ping komutu
├── services/
│   └── minecraft.ts        # Minecraft sunucu durumu servisi
└── tasks/
    └── statusUpdater.ts    # Periyodik bot durumu güncelleyici
```
