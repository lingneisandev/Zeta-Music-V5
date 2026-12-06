import { SlashCommandBuilder, ChatInputCommandInteraction, StringSelectMenuBuilder, ActionRowBuilder, MessageFlags } from 'discord.js';
import { CreoClient } from '../../bot';
import { cv2, container } from '../../ui/containers';
import emojis from '../../utils/emojis';
import { getCustomIdPrefix } from '../premium/bnameplate';

export default {
  data: new SlashCommandBuilder()
    .setName('engine')
    .setDescription('Set your default search engine for music (Spotify, YouTube, SoundCloud, etc)'),
  category: 'music',

  async execute(interaction: ChatInputCommandInteraction, client: CreoClient) {
    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferReply({ flags: MessageFlags.IsComponentsV2 } as any);
    }

    const userId = interaction.user.id;
    const userConfig = await Promise.race([
      client.db.userConfig.findUnique({ where: { userId } }).catch(() => null),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500))
    ]);
    const currentEngine = userConfig?.searchEngine || 'ytsearch';

    const engines: Record<string, { name: string, emoji: string }> = {
      'ytsearch': { name: 'YouTube', emoji: '<:youtube:1540325795682066463>' },
      'spsearch': { name: 'Spotify', emoji: '<:spotify:1540325885431910470>' },
      'scsearch': { name: 'SoundCloud', emoji: '<:soundcloud:1576005390901186680>' },
      'dzsearch': { name: 'Deezer', emoji: '<:deezer:1576011372066504864>' },
      'jssearch': { name: 'JioSaavn', emoji: '<:jiosaavn:1576010781504573732>' }
    };

    const currentName = engines[currentEngine]?.name || currentEngine;

    const select = new StringSelectMenuBuilder()
      .setCustomId(`${getCustomIdPrefix(client)}:engine_select:${userId}`)
      .setPlaceholder(`Current: ${currentName}`);

    Object.entries(engines).forEach(([value, info]) => {
      select.addOptions({
        label: info.name,
        value: value,
        description: `Set ${info.name} as default search engine`,
        emoji: info.emoji
      });
    });

    const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select);
    const c = container(`**Select your preferred music search engine!**\nWhenever you type a song name, we'll search on this platform.\n\n${emojis.general.dot} **Current Engine:** \`${currentName}\``, { title: 'Music Engine' });
    c.addActionRowComponents(row as any);

    await interaction.editReply(cv2(c) as any);
  }
};
