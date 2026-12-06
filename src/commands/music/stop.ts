import { SlashCommandBuilder, ChatInputCommandInteraction, GuildMember, MessageFlags } from 'discord.js';
import { CreoClient } from '../../bot';
import { container, cv2 } from '../../ui/containers';

export default {
  data: new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Stop the current track and clear the queue.'),
  category: 'music',
  aliases: ['stop', 'leave'],

  async execute(interaction: ChatInputCommandInteraction, client: CreoClient) {
    const player = client.music.players.get(interaction.guildId!);
    if (!player) {
      return interaction.reply(cv2(container('Not connected to a voice channel.', { title: 'Zeta Music', color: 'error' })) as any);
    }

    const member = (interaction.member as GuildMember) || await interaction.guild?.members.fetch(interaction.user.id).catch(() => null);
    if (!member || !member.voice.channel || member.voice.channel.id !== player.voiceId) {
      return interaction.reply(cv2(container('You must be in the same voice channel as the bot.', { title: 'Zeta Music', color: 'error' })) as any);
    }

    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferReply({ flags: MessageFlags.IsComponentsV2 } as any);
    }

    try {
      const is247 = await Promise.race([
        client.db.vc247.findUnique({ where: { guildId: interaction.guildId! } }).catch(() => null),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500))
      ]);

      const guildPlayer = client.guildPlayers.get(interaction.guildId!);
      if (guildPlayer) guildPlayer.isStopped = true;

      if (is247) {
        player.queue.clear();
        player.shoukaku.stopTrack();
        await interaction.editReply(cv2(container('Stopped the music and cleared the queue. (24/7 Mode Active)', { title: 'Zeta Music', color: 'success' })) as any);
      } else {
        player.destroy();
        await interaction.editReply(cv2(container('Stopped the music and left the voice channel.', { title: 'Zeta Music', color: 'success' })) as any);
      }
    } catch (e: any) {
      await interaction.editReply(cv2(container(`Failed to stop player: ${e?.message || 'Unknown error'}`, { title: 'Zeta Music', color: 'error' })) as any).catch(() => {});
    }
  }
};
