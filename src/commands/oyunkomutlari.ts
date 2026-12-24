import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
} from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import {
  parseCommandSections,
  renderCommandDetailCard,
  renderCommandsOverviewCard,
} from '../services/botCards.js';
import { fetchTesmpPage } from '../services/tesmp.js';

const CATEGORY_CHOICES = [
  { name: 'Genel', value: 'GENEL' },
  { name: 'Işınlanma', value: 'IŞINLANMA' },
  { name: 'Evler', value: 'EVLER' },
  { name: 'Para ve Satış', value: 'PARA VE SATIŞ' },
  { name: 'İhale Evi ve Siparişler', value: 'İHALE EVİ VE SİPARİŞLER' },
  { name: 'Shard, Kasalar ve Bounty', value: 'SHARD, KASALAR VE BOUNTY' },
  { name: 'Takım', value: 'TAKIM' },
  { name: 'Arkadaşlar', value: 'ARKADAŞLAR' },
  { name: 'Sohbet ve Ses', value: 'SOHBET VE SES' },
  { name: 'İstatistikler', value: 'İSTATİSTİKLER' },
  { name: 'Diğer', value: 'DİĞER' },
  { name: 'Hesap', value: 'HESAP' },
] as const;

export const oyunkomutlariCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('oyunkomutlari')
    .setDescription('TeSMP oyun içi komut listesini Minecraft kartı olarak gösterir veya arar.')
    .addStringOption((option) =>
      option
        .setName('kategori')
        .setDescription('Belirli bir komut kategorisini göster')
        .setRequired(false)
        .addChoices(...CATEGORY_CHOICES)
    )
    .addStringOption((option) =>
      option
        .setName('ara')
        .setDescription('Komut veya açıklama içinde kelime ara (örn: bounty, tpa, sell)')
        .setRequired(false)
    ),

  async execute(interaction) {
    const category = interaction.options.getString('kategori');
    const query = interaction.options.getString('ara')?.trim();

    await interaction.deferReply();

    try {
      const page = await fetchTesmpPage('komutlar');
      const { sections } = parseCommandSections(page.content);

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setLabel('Tüm Komutları Sitede Aç')
          .setStyle(ButtonStyle.Link)
          .setURL('https://tesmp.net/s/komutlar')
      );

      if (query) {
        const lowerQ = query.toLocaleLowerCase('tr-TR');
        const matches: Array<{ section: string; line: string }> = [];

        for (const section of sections) {
          for (const line of section.lines) {
            if (line.toLocaleLowerCase('tr-TR').includes(lowerQ)) {
              matches.push({ section: section.title, line });
            }
          }
        }

        if (matches.length === 0) {
          await interaction.editReply(
            `🔍 \`${query}\` aramasıyla eşleşen oyun içi komut bulunamadı.`
          );
          return;
        }

        const imageBuffer = renderCommandDetailCard({
          badge: 'KOMUT ARAMASI',
          title: `Arama: "${query}"`,
          subtitle: `${matches.length} eşleşen oyun içi komut bulundu.`,
          entries: matches,
        });

        await interaction.editReply({
          files: [new AttachmentBuilder(imageBuffer, { name: 'tesmp_komut_arama.png' })],
          components: [row],
        });
        return;
      }

      if (category) {
        const matched = sections.find((s) => s.title === category);
        if (!matched) {
          await interaction.editReply('⚠️ Seçilen komut kategorisi bulunamadı.');
          return;
        }

        const imageBuffer = renderCommandDetailCard({
          badge: 'KOMUT KATEGORİSİ',
          title: matched.title,
          subtitle: 'TeSMP oyun içi komut kullanımı ve açıklamaları',
          entries: matched.lines.map((line) => ({ line })),
        });

        await interaction.editReply({
          files: [new AttachmentBuilder(imageBuffer, { name: 'tesmp_komutlar.png' })],
          components: [row],
        });
        return;
      }

      const imageBuffer = renderCommandsOverviewCard(sections);
      await interaction.editReply({
        files: [new AttachmentBuilder(imageBuffer, { name: 'tesmp_komutlar.png' })],
        components: [row],
      });
    } catch (error) {
      console.error('[Command /oyunkomutlari] Hata:', error);
      await interaction.editReply(
        '⚠️ Oyun içi komut listesi alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};
