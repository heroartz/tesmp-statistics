import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  MessageFlags,
  SlashCommandBuilder,
} from 'discord.js';
import type { SlashCommand } from '../types/command.js';
import {
  TesmpApiError,
  fetchTesmpPlayerProfile,
  getPlayerProfileUrl,
  searchTesmpPlayers,
} from '../services/tesmp.js';
import {
  enrichProfileWithTesmpMe,
  fetchTesmpMeMarket,
  fetchTesmpMePlayer,
  fetchTesmpMeTeam,
  getTesmpMePlayerUrl,
} from '../services/tesmpMe.js';
import {
  WRAPPED_SLIDE_COUNT,
  WRAPPED_SLIDE_LABELS,
  renderWrappedSlides,
  type WrappedSlideIndex,
} from '../services/wrappedCard.js';

const COLLECTOR_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
const LAST_SLIDE_INDEX = (WRAPPED_SLIDE_COUNT - 1) as WrappedSlideIndex;

function buildWrappedComponents(
  currentSlide: WrappedSlideIndex,
  playerName: string,
  disabled = false
): ActionRowBuilder<ButtonBuilder>[] {
  const makeTabButton = (idx: number): ButtonBuilder =>
    new ButtonBuilder()
      .setCustomId(`wrapped_tab_${idx}`)
      .setLabel(`${idx + 1}. ${WRAPPED_SLIDE_LABELS[idx]}`)
      .setStyle(
        idx === currentSlide ? ButtonStyle.Primary : ButtonStyle.Secondary
      )
      .setDisabled(disabled || idx === currentSlide);

  // 2 balanced rows of 3 tab buttons (1-3 and 4-6)
  const tabRow1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    makeTabButton(0),
    makeTabButton(1),
    makeTabButton(2)
  );

  const tabRow2 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    makeTabButton(3),
    makeTabButton(4),
    makeTabButton(5)
  );

  const navRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId('wrapped_prev')
      .setLabel('◀ Önceki')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled || currentSlide === 0),
    new ButtonBuilder()
      .setCustomId('wrapped_next')
      .setLabel(currentSlide === 0 ? 'Başla ▶' : 'Sonraki ▶')
      .setStyle(
        currentSlide === 0 ? ButtonStyle.Success : ButtonStyle.Secondary
      )
      .setDisabled(disabled || currentSlide === LAST_SLIDE_INDEX),
    new ButtonBuilder()
      .setLabel('tesmp.net')
      .setStyle(ButtonStyle.Link)
      .setURL(getPlayerProfileUrl(playerName)),
    new ButtonBuilder()
      .setLabel('tesmp.me')
      .setStyle(ButtonStyle.Link)
      .setURL(getTesmpMePlayerUrl(playerName))
  );

  return [tabRow1, tabRow2, navRow];
}

export const wrappedCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('wrapped')
    .setDescription(
      'Bir TeSMP oyuncusu için 6 slaytlık etkileşimli TeSMP Wrapped kartı oluşturur.'
    )
    .addStringOption((option) =>
      option
        .setName('isim')
        .setDescription('Minecraft oyuncu adı')
        .setRequired(true)
        .setAutocomplete(true)
    ),

  async autocomplete(interaction) {
    const focused = interaction.options.getFocused().trim();
    if (!focused) {
      await interaction.respond([]);
      return;
    }

    try {
      const matches = await searchTesmpPlayers(focused);
      await interaction.respond(
        matches.slice(0, 25).map((player) => ({
          name: player.name,
          value: player.name,
        }))
      );
    } catch {
      await interaction.respond([]);
    }
  },

  async execute(interaction) {
    const rawName = interaction.options.getString('isim', true);
    await interaction.deferReply();

    try {
      const [rawProfile, meData, market] = await Promise.all([
        fetchTesmpPlayerProfile(rawName),
        fetchTesmpMePlayer(rawName),
        fetchTesmpMeMarket().catch(() => null),
      ]);

      const teamData = rawProfile.team
        ? await fetchTesmpMeTeam(rawProfile.team).catch(() => null)
        : null;

      const profile = enrichProfileWithTesmpMe(
        rawProfile,
        meData,
        market,
        teamData
      );
      const slides = await renderWrappedSlides(profile);
      const safeName = profile.name.replace(/[^a-zA-Z0-9_-]/g, '_');

      let currentSlide: WrappedSlideIndex = 0;

      const makeAttachment = (index: WrappedSlideIndex): AttachmentBuilder =>
        new AttachmentBuilder(slides[index], {
          name: `${safeName}_wrapped_${index + 1}.png`,
        });

      const message = await interaction.editReply({
        files: [makeAttachment(currentSlide)],
        components: buildWrappedComponents(currentSlide, profile.name),
      });

      const collector = message.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: COLLECTOR_TIMEOUT_MS,
      });

      collector.on('collect', async (buttonInteraction) => {
        if (buttonInteraction.user.id !== interaction.user.id) {
          await buttonInteraction.reply({
            content:
              'Bu Wrapped slaytlarını değiştirmek için kendi `/wrapped` komutunu kullanabilirsin.',
            flags: MessageFlags.Ephemeral,
          });
          return;
        }

        const id = buttonInteraction.customId;
        if (id === 'wrapped_prev') {
          currentSlide = Math.max(0, currentSlide - 1) as WrappedSlideIndex;
        } else if (id === 'wrapped_next') {
          currentSlide = Math.min(
            LAST_SLIDE_INDEX,
            currentSlide + 1
          ) as WrappedSlideIndex;
        } else if (id.startsWith('wrapped_tab_')) {
          const parsed = Number(id.slice('wrapped_tab_'.length));
          if (parsed >= 0 && parsed <= LAST_SLIDE_INDEX) {
            currentSlide = parsed as WrappedSlideIndex;
          }
        }

        await buttonInteraction.update({
          files: [makeAttachment(currentSlide)],
          components: buildWrappedComponents(currentSlide, profile.name),
        });
      });

      collector.on('end', async () => {
        try {
          await interaction.editReply({
            components: buildWrappedComponents(currentSlide, profile.name, true),
          });
        } catch {
          // Message may have been deleted or interaction token expired.
        }
      });
    } catch (error) {
      if (error instanceof TesmpApiError) {
        if (error.status === 404) {
          await interaction.editReply(
            `❌ **${rawName}** adında bir TeSMP oyuncusu bulunamadı.`
          );
          return;
        }
        if (error.status === 400) {
          await interaction.editReply(`⚠️ ${error.message}`);
          return;
        }
      }

      console.error('[Command /wrapped] Hata:', error);
      await interaction.editReply(
        '⚠️ Wrapped kartları oluşturulurken bir hata oluştu. Lütfen biraz sonra tekrar dene.'
      );
    }
  },
};
