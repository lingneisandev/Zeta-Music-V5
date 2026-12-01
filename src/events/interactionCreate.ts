import { Events, Interaction } from 'discord.js';
import { CreoClient } from '../bot';
import { error, ephemeralCV2 } from '../ui/containers';
import { Logger } from '../utils/logger';

export default {
  name: Events.InteractionCreate,
  async execute(interaction: Interaction, client: CreoClient) {
    try {
      const blacklisted = await client.db.blacklist.findUnique({ where: { userId: interaction.user.id } });
      if (blacklisted) {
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
          const ignored = await client.db.ignoredChannel.findUnique({
            where: { guildId_channelId: { guildId: interaction.guildId, channelId: interaction.channelId } }
          });
          if (ignored) {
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
        const errPayload = ephemeralCV2(error('There was an error while executing this command!')) as any;
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp(errPayload).catch(() => {});
        } else {
          await interaction.reply(errPayload).catch(() => {});
        }
      }
    } else if (interaction.isButton()) {
      await client.componentHandler.handleButton(interaction);
    } else if (interaction.isStringSelectMenu()) {
      await client.componentHandler.handleSelectMenu(interaction);
    } else if (interaction.isModalSubmit()) {
      await client.componentHandler.handleModalSubmit(interaction);
    }
  }
};
