import { Events, Message, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { CreoClient } from '../bot';
import { error, ephemeralCV2, cv2, container } from '../ui/containers';
import emojis from '../utils/emojis';
import { Logger } from '../utils/logger';

export default {
  name: Events.MessageCreate,
  async execute(message: Message, client: CreoClient) {
    if (message.author.bot || !message.guild || !client.user) return;

    const botId = client.user.id;
    const mentionRegex = new RegExp(`^<@!?${botId}>\\s*`);

    // Hanya proses pesan yang diawali mention langsung ke bot
    if (!mentionRegex.test(message.content.trim())) return;

    try {
      const blacklisted = await client.db.blacklist.findUnique({ where: { userId: message.author.id } });
      if (blacklisted) return;
    } catch {}

    const matchedPrefix = message.content.trim().match(mentionRegex)![0];
    const remainingContent = message.content.trim().slice(matchedPrefix.length).trim();

    // Jika user hanya me-mention bot tanpa mengetik command
    if (!remainingContent) {
      const dot = emojis.general.dot;
      const content =
        `## ${emojis.general.home} Welcome to Zeta Music\n` +
        `I am a feature-rich music bot designed to provide the best audio experience on Discord.\n\n` +
        `### ${emojis.general.settings} Getting Started\n` +
        `${dot} **Slash Commands:** Type \`/\` to browse and use all commands directly.\n` +
        `${dot} **Mention Commands:** Tag me like \`@${client.user.username} play <song>\` anytime.\n` +
        `${dot} **Support:** Click the button below to open the interactive help menu.\n\n` +
        `### ${emojis.general.music} How to Play Music\n` +
        `1. Join a voice channel.\n` +
        `2. Use \`/play <song name/url>\` or \`@${client.user.username} play <song name/url>\`.\n` +
        `3. Use the interactive player buttons to control the music!`;

      const ui = container(content, {
        title: `${emojis.general.stats_icon} Zeta Music Introduction`,
        footer: `Zeta Music • v5.0.1`
      });

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`CreoX:help_trigger:${message.guildId}:${message.author.id}`)
          .setLabel('Open Help Menu')
          .setEmoji(emojis.general.home)
          .setStyle(ButtonStyle.Secondary)
      );

      ui.addActionRowComponents(row as any);

      await message.reply(cv2(ui) as any);
      return;
    }

    try {
      const ignored = await client.db.ignoredChannel.findUnique({
        where: { guildId_channelId: { guildId: message.guildId!, channelId: message.channelId } }
      });
      if (ignored) return;
    } catch {}

    const args = remainingContent.split(/ +/);
    const commandName = args.shift()?.toLowerCase();
    if (!commandName) return;

    const command = client.commands.get(commandName) || client.commands.get(client.aliases.get(commandName)!);
    if (!command) return;

    if (command.prefixExecute) {
      try {
        Logger.logCommand(message.author, message.guild, commandName, 'Mention');
        await command.prefixExecute(client, message, args);
      } catch (e) {
        console.error(`Error executing mention command ${commandName}:`, e);
        await message.reply(ephemeralCV2(error('An error occurred while executing this command.')) as any).catch(() => {});
      }
    } else if (command.execute) {
      // Filter agar mention bot di awal pesan tidak ikut terbaca sebagai target user
      const targetUsers = Array.from(message.mentions.users.values()).filter(u => u.id !== botId);

      const fakeInteraction: any = {
        user: message.author,
        member: message.member,
        guildId: message.guildId,
        channelId: message.channelId,
        guild: message.guild,
        channel: message.channel,
        reply: async (options: any) => message.reply(options),
        editReply: async (options: any) => message.reply(options),
        followUp: async (options: any) => message.reply(options),
        deferReply: async () => {},
        options: {
          getString: (name: string) => {
            if (['query', 'mode'].includes(name)) return args.join(' ') || null;
            return args[0] || null;
          },
          getUser: (name: string) => {
            if (targetUsers.length > 0) {
              if (name === 'user2' && targetUsers.length > 1) {
                return targetUsers[1];
              }
              return targetUsers[0];
            }
            return null;
          },
          getInteger: () => {
            const parsed = parseInt(args[0]);
            return isNaN(parsed) ? null : parsed;
          }
        }
      };

      try {
        Logger.logCommand(message.author, message.guild, commandName, 'Mention');
        await command.execute(fakeInteraction, client);
      } catch (e) {
        console.error(`Error executing hybrid mention command ${commandName}:`, e);
        await message.reply(ephemeralCV2(error('An error occurred while executing this command.')) as any).catch(() => {});
      }
    } else {
      await message.reply(ephemeralCV2(error('This command is not configured correctly.')) as any);
    }
  }
};
