import { SlashCommandBuilder, ChatInputCommandInteraction, GuildMember, MessageFlags } from 'discord.js';
import { CreoClient } from '../../bot';
import { container, cv2 } from '../../ui/containers';
import { GuildPlayer } from '../../managers/PlayerManager';
import emojis from '../../utils/emojis';

export default {
  data: new SlashCommandBuilder()
    .setName('liked')
    .setDescription('View and play your liked songs.')
    .addSubcommand(s => s.setName('list').setDescription('List your liked songs'))
    .addSubcommand(s => s.setName('play').setDescription('Play all your liked songs')),
  category: 'music',
  aliases: ['likedsongs', 'liked'],

  async execute(interaction: ChatInputCommandInteraction, client: CreoClient) {
    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferReply({ flags: MessageFlags.IsComponentsV2 } as any);
    }

    const sub = interaction.options.getSubcommand() || 'list';
    if (sub === 'play') {
      await this.play(client, interaction);
    } else {
      await this.list(client, interaction);
    }
  },

  async list(client: CreoClient, interaction: ChatInputCommandInteraction) {
    const authorId = interaction.user.id;

    try {
      const liked = await client.db.likedTrack.findMany({ where: { userId: authorId }, orderBy: { addedAt: 'desc' } });
      if (liked.length === 0) {
        return interaction.editReply(cv2(container('You have no liked songs yet.', { title: 'Zeta Music Liked Songs', color: 'default' })) as any);
      }

      const content = liked.slice(0, 15).map((t: any, i: number) => `**${i + 1}.** [${t.title}](${t.uri})`).join('\n');
      const footer = liked.length > 15 ? `\n\n*...and ${liked.length - 15} more tracks*` : '';
      await interaction.editReply(cv2(container(content + footer, { title: `# ${emojis.general.music} Your Liked Songs`, color: 'default', footer: 'Zeta Music - The Beyond in Hololive Development' })) as any);
    } catch (e: any) {
      await interaction.editReply(cv2(container(`Error: ${e.message}`, { title: 'Zeta Music Liked Songs', color: 'error' })) as any).catch(() => {});
    }
  },

  async play(client: CreoClient, interaction: ChatInputCommandInteraction) {
    const authorId = interaction.user.id;
    const member = (interaction.member as GuildMember) || await interaction.guild?.members.fetch(authorId).catch(() => null);
    if (!member || !member.voice.channel) {
      return interaction.editReply(cv2(container('You must be in a voice channel to play music.', { title: 'Zeta Music Liked Songs', color: 'error' })) as any);
    }

    try {
      const liked = await client.db.likedTrack.findMany({ where: { userId: authorId }, orderBy: { addedAt: 'asc' } });
      if (liked.length === 0) {
        return interaction.editReply(cv2(container('You have no liked songs to play.', { title: 'Zeta Music Liked Songs', color: 'error' })) as any);
      }

      let player = client.music.players.get(interaction.guildId!);
      if (!player) {
        player = await client.music.createPlayer({
          guildId: interaction.guildId!,
          textId: interaction.channelId!,
          voiceId: member.voice.channel.id,
          deaf: true,
          shardId: interaction.guild!.shardId
        });
      }

      let guildPlayer = client.guildPlayers.get(interaction.guildId!);
      if (!guildPlayer) {
        guildPlayer = new GuildPlayer(player);
        client.guildPlayers.set(interaction.guildId!, guildPlayer as any);
      }

      let loaded = 0;
      for (const track of liked) {
        const res = await client.music.search(track.uri, { requester: interaction.user });
        if (res.tracks.length > 0) {
          player.queue.add(res.tracks[0]);
          loaded++;
        }
      }

      if (!player.playing && !player.paused) {
        player.play();
      }

      await interaction.editReply(cv2(container(`Added **${loaded}** liked songs to the queue!`, { title: 'Zeta Music Liked Songs', color: 'success' })) as any);
    } catch (e: any) {
      await interaction.editReply(cv2(container(`Error playing liked songs: ${e.message}`, { title: 'Zeta Music Liked Songs', color: 'error' })) as any).catch(() => {});
    }
  }
};
