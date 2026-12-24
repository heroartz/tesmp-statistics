import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import { fetchTesmpPage } from '../services/tesmp.js';

interface CommandSection {
  title: string;
  lines: string[];
}

function parseCommandSections(content: string): {
  intro: string;
  sections: CommandSection[];
} {
  const blocks = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const sections: CommandSection[] = [];
  let intro = '';
  let current: CommandSection | null = null;

  for (const line of blocks) {
    const isHeader =
      !line.startsWith('/') &&
      line.length <= 40 &&
      line === line.toLocaleUpperCase('tr-TR') &&
      /[A-ZÇĞİÖŞÜ]/.test(line);

    if (isHeader) {
      current = { title: line, lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    } else {
      intro = intro ? `${intro}\n${line}` : line;
    }
  }

  return { intro, sections };
}

function formatLine(line: string): string {
  const colonIdx = line.indexOf(':');
  if (line.startsWith('/') && colonIdx > 0) {
    const cmd = line.slice(0, colonIdx).trim();
    const desc = line.slice(colonIdx + 1).trim();
    return `\`${cmd}\` — ${desc}`;
  }
  return line;
}

function truncateField(text: string, max = 1024): string {
  return text.length > max ? `${text.slice(0, max - 3)}...` : text;
}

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
    .setDescription('TeSMP oyun içi komut listesini gösterir veya arar.')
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
      const { intro, sections } = parseCommandSections(page.content);

      if (query) {
        const lowerQ = query.toLocaleLowerCase('tr-TR');
        const matches: string[] = [];

        for (const section of sections) {
          for (const line of section.lines) {
            if (line.toLocaleLowerCase('tr-TR').includes(lowerQ)) {
              matches.push(`**[${section.title}]** ${formatLine(line)}`);
            }
          }
        }

        if (matches.length === 0) {
          await interaction.editReply(
            `🔍 \`${query}\` aramasıyla eşleşen oyun içi komut bulunamadı.`
          );
          return;
        }

        const description = truncateField(matches.join('\n'), 4000);
        const embed = new EmbedBuilder()
          .setColor(0x5865f2)
          .setTitle(`🔎 Oyun İçi Komut Araması: "${query}"`)
          .setURL('https://tesmp.net/s/komutlar')
          .setDescription(description)
          .setFooter({ text: `${matches.length} sonuç • tesmp.net/s/komutlar` })
          .setTimestamp();

        await interaction.editReply({ embeds: [embed] });
        return;
      }

      if (category) {
        const matched = sections.find((s) => s.title === category);
        if (!matched) {
          await interaction.editReply('⚠️ Seçilen komut kategorisi bulunamadı.');
          return;
        }

        const body = matched.lines.map(formatLine).join('\n');
        const embed = new EmbedBuilder()
          .setColor(0x5865f2)
          .setTitle(`📖 TeSMP Komutları — ${matched.title}`)
          .setURL('https://tesmp.net/s/komutlar')
          .setDescription(truncateField(body, 4000))
          .setFooter({ text: 'tesmp.net/s/komutlar' })
          .setTimestamp();

        await interaction.editReply({ embeds: [embed] });
        return;
      }

      // Split all sections safely into 2 embeds to stay well under Discord's 6000-char embed limit
      const midpoint = Math.ceil(sections.length / 2);
      const groups = [sections.slice(0, midpoint), sections.slice(midpoint)];
      const embeds: EmbedBuilder[] = [];

      groups.forEach((group, idx) => {
        if (group.length === 0) return;
        const embed = new EmbedBuilder().setColor(0x5865f2);

        if (idx === 0) {
          embed
            .setTitle('📖 TeSMP Oyun İçi Komutlar')
            .setURL('https://tesmp.net/s/komutlar');
          if (intro) {
            embed.setDescription(
              `${intro}\n\n*İpucu: Belirli bir başlık için \`kategori\`, arama için \`ara\` seçeneğini kullanabilirsin.*`
            );
          }
        } else {
          embed.setFooter({ text: 'tesmp.net/s/komutlar' }).setTimestamp();
        }

        for (const section of group) {
          const text = section.lines.map(formatLine).join('\n');
          embed.addFields({
            name: section.title,
            value: truncateField(text, 1024),
            inline: false,
          });
        }

        embeds.push(embed);
      });

      await interaction.editReply({ embeds });
    } catch (error) {
      console.error('[Command /oyunkomutlari] Hata:', error);
      await interaction.editReply(
        '⚠️ Oyun içi komut listesi alınırken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};
