import { SlashCommandBuilder, ChatInputCommandInteraction, GuildMember, MessageFlags } from 'discord.js';
import { CreoClient } from '../../bot';
import { cv2, ephemeralCV2, error, success } from '../../ui/containers';
import { GuildPlayer } from '../../managers/PlayerManager';

export default {
  data: new SlashCommandBuilder()
    .setName('join')
    .setDescription('Join your voice channel'),
  aliases: ['j'],
  category: 'music',
  async execute(interaction: ChatInputCommandInteraction, client: CreoClient) {
    const member = interaction.member as GuildMember;
    const voiceChannel = member?.voice?.channel;

    if (!voiceChannel) {
      return interaction.reply(ephemeralCV2(error('You need to be in a voice channel!')) as any);
    }

    let player = client.music.players.get(interaction.guildId!);
    if (player) {
      if (player.voiceId === voiceChannel.id) {
        return interaction.reply(ephemeralCV2(error('I am already in your voice channel.')) as any);
      }

      if (player.queue.current) {
        return interaction.reply(ephemeralCV2(error('I am already playing music in another voice channel.')) as any);
      }

      player.setVoiceChannel(voiceChannel.id);

      let guildPlayer = client.guildPlayers.get(interaction.guildId!);
      if (!guildPlayer) {
        guildPlayer = new GuildPlayer(player);
        client.guildPlayers.set(interaction.guildId!, guildPlayer);
      }

      return interaction.reply(cv2(success(`Joined **${voiceChannel.name}**.`)) as any);
    }

    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferReply({ flags: MessageFlags.IsComponentsV2 } as any);
    }

    try {
      player = await Promise.race([
        client.music.createPlayer({
          guildId: interaction.guildId!,
          textId: interaction.channelId,
          voiceId: voiceChannel.id,
          volume: 100,
        }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Voice connection timeout')), 8000))
      ]);

      let guildPlayer = client.guildPlayers.get(interaction.guildId!);
      if (!guildPlayer) {
        guildPlayer = new GuildPlayer(player);
        client.guildPlayers.set(interaction.guildId!, guildPlayer);
      }

      await interaction.editReply(cv2(success(`Joined **${voiceChannel.name}**.`)) as any);
    } catch (err: any) {
      await interaction.editReply(cv2(error(`Failed to join voice channel: ${err?.message || 'Timeout'}`)) as any).catch(() => {});
    }
  }
};
