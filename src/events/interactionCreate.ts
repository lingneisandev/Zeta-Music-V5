import { Events, Interaction, MessageFlags } from 'discord.js';
import { CreoClient } from '../bot';
import { error, ephemeralCV2 } from '../ui/containers';
import { Logger } from '../utils/logger';

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

export default {
  name: Events.InteractionCreate,
  async execute(interaction: Interaction, client: CreoClient) {
    try {
      const blKey = `bl:${interaction.user.id}`;
      let isBlacklisted = client.cache.get<boolean>(blKey);

      if (isBlacklisted === undefined) {
        const blacklisted = await withTimeout(
          client.db.blacklist.findUnique({ where: { userId: interaction.user.id } }).catch(() => null),
          1200,
          null
        );
        isBlacklisted = !!blacklisted;
        client.cache.set(blKey, isBlacklisted, 120);
      }

      if (isBlacklisted) {
        if (interaction.isRepliable()) {
          await interaction.reply(ephemeralCV2(error('You are blacklisted from using Zeta Music.')) as any).catch(() => {});
        }
        return;
      }
    } catch {}

    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) return;

      if (interaction.guildId && interaction.channelId && interaction.commandName !== 'ignore') {
        try {
          const ignKey = `ign:${interaction.guildId}:${interaction.channelId}`;
          let isIgnored = client.cache.get<boolean>(ignKey);

          if (isIgnored === undefined) {
            const ignored = await withTimeout(
              client.db.ignoredChannel.findUnique({
                where: { guildId_channelId: { guildId: interaction.guildId, channelId: interaction.channelId } }
              }).catch(() => null),
              1200,
              null
            );
            isIgnored = !!ignored;
            client.cache.set(ignKey, isIgnored, 120);
          }

          if (isIgnored) {
            await interaction.reply(ephemeralCV2(error('Commands are disabled in this channel.')) as any).catch(() => {});
            return;
          }
        } catch {}
      }

      try {
        Logger.logCommand(interaction.user, interaction.guild, interaction.commandName, 'Slash');
        await command.execute(interaction, client);
      } catch (err) {
        console.error(`Error executing slash command ${interaction.commandName}:`, err);
        if (interaction.deferred) {
          await interaction.editReply({ content: '❌ There was an error while executing this command!' }).catch(() => {});
        } else if (interaction.replied) {
          await interaction.followUp(ephemeralCV2(error('There was an error while executing this command!')) as any).catch(() => {});
        } else {
          await interaction.reply(ephemeralCV2(error('There was an error while executing this command!')) as any).catch(() => {});
        }
      }
    } else if (interaction.isButton()) {
      try {
        await client.componentHandler.handleButton(interaction);
      } catch (err) {
        console.error('Error handling button interaction:', err);
      }
    } else if (interaction.isStringSelectMenu()) {
      try {
        await client.componentHandler.handleSelectMenu(interaction);
      } catch (err) {
        console.error('Error handling select menu interaction:', err);
      }
    } else if (interaction.isModalSubmit()) {
      try {
        await client.componentHandler.handleModalSubmit(interaction);
      } catch (err) {
        console.error('Error handling modal interaction:', err);
      }
    }
  }
};
