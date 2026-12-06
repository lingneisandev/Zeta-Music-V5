import { SlashCommandBuilder, ChatInputCommandInteraction, GuildMember, MessageFlags } from 'discord.js';
import { CreoClient } from '../../bot';
import { container, cv2 } from '../../ui/containers';
import emojis from '../../utils/emojis';

export default {
  data: new SlashCommandBuilder()
    .setName('playlist')
    .setDescription('Manage your custom playlists.')
    .addSubcommand(s => s.setName('create').setDescription('Create a new playlist').addStringOption(o => o.setName('name').setDescription('Playlist name').setRequired(true)))
    .addSubcommand(s => s.setName('delete').setDescription('Delete a playlist').addStringOption(o => o.setName('name').setDescription('Playlist name').setRequired(true)))
    .addSubcommand(s => s.setName('add').setDescription('Add the currently playing track to a playlist').addStringOption(o => o.setName('name').setDescription('Playlist name').setRequired(true)))
    .addSubcommand(s => s.setName('list').setDescription('List your playlists or tracks in a playlist').addStringOption(o => o.setName('name').setDescription('Playlist name (optional)').setRequired(false)))
    .addSubcommand(s => s.setName('play').setDescription('Play a playlist').addStringOption(o => o.setName('name').setDescription('Playlist name').setRequired(true)))
    .addSubcommand(s => s.setName('addqueue').setDescription('Add the entire queue to a playlist').addStringOption(o => o.setName('name').setDescription('Playlist name').setRequired(true)))
    .addSubcommand(s => s.setName('info').setDescription('Get a list of all songs in a playlist').addStringOption(o => o.setName('name').setDescription('Playlist name').setRequired(true))),
  category: 'music',
  aliases: ['pl', 'playlist', 'save'],

  async execute(interaction: ChatInputCommandInteraction, client: CreoClient) {
    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferReply({ flags: MessageFlags.IsComponentsV2 } as any);
    }

    const sub = interaction.options.getSubcommand();
    const name = interaction.options.getString('name');

    if (sub === 'create') {
      await this.create(client, interaction, name!);
    } else if (sub === 'delete') {
      await this.delete(client, interaction, name!);
    } else if (sub === 'add') {
      await this.addTrack(client, interaction, name!);
    } else if (sub === 'list') {
      await this.list(client, interaction, name);
    } else if (sub === 'play') {
      await this.play(client, interaction, name!);
    } else if (sub === 'addqueue') {
      await this.addQueue(client, interaction, name!);
    } else if (sub === 'info') {
      await this.info(client, interaction, name!);
    }
  },

  async create(client: CreoClient, interaction: ChatInputCommandInteraction, name: string) {
    const authorId = interaction.user.id;
    if (!name) return interaction.editReply(cv2(container('Please provide a playlist name.', { title: 'Zeta Music Playlists', color: 'error' })) as any);

    try {
      const existing = await client.db.playlist.findFirst({ where: { userId: authorId, name } });
      if (existing) {
        return interaction.editReply(cv2(container(`You already have a playlist named \`${name}\`.`, { title: 'Zeta Music Playlists', color: 'error' })) as any);
      }

      await client.db.playlist.create({ data: { userId: authorId, name } });
      await interaction.editReply(cv2(container(`Successfully created playlist \`${name}\`.`, { title: 'Zeta Music Playlists', color: 'success' })) as any);
    } catch (e: any) {
      await interaction.editReply(cv2(container(`Error creating playlist: ${e.message}`, { title: 'Zeta Music Playlists', color: 'error' })) as any).catch(() => {});
    }
  },

  async delete(client: CreoClient, interaction: ChatInputCommandInteraction, name: string) {
    const authorId = interaction.user.id;
    if (!name) return interaction.editReply(cv2(container('Please provide a playlist name.', { title: 'Zeta Music Playlists', color: 'error' })) as any);

    try {
      const existing = await client.db.playlist.findFirst({ where: { userId: authorId, name } });
      if (!existing) {
        return interaction.editReply(cv2(container(`You do not have a playlist named \`${name}\`.`, { title: 'Zeta Music Playlists', color: 'error' })) as any);
      }

      await client.db.playlist.delete({ where: { id: existing.id } });
      await interaction.editReply(cv2(container(`Successfully deleted playlist \`${name}\`.`, { title: 'Zeta Music Playlists', color: 'success' })) as any);
    } catch (e: any) {
      await interaction.editReply(cv2(container(`Error deleting playlist: ${e.message}`, { title: 'Zeta Music Playlists', color: 'error' })) as any).catch(() => {});
    }
  },

  async addTrack(client: CreoClient, interaction: ChatInputCommandInteraction, name: string) {
    const authorId = interaction.user.id;
    if (!name) return interaction.editReply(cv2(container('Please provide a playlist name.', { title: 'Zeta Music Playlists', color: 'error' })) as any);

    const player = client.music.players.get(interaction.guildId!);
    if (!player || !player.queue.current) {
      return interaction.editReply(cv2(container('No track currently playing.', { title: 'Zeta Music Playlists', color: 'error' })) as any);
    }

    const track = player.queue.current;

    try {
      const playlist = await client.db.playlist.findFirst({ where: { userId: authorId, name } });
      if (!playlist) {
        return interaction.editReply(cv2(container(`You do not have a playlist named \`${name}\`. Use \`/playlist create\` first.`, { title: 'Zeta Music Playlists', color: 'error' })) as any);
      }

      const existingTrack = await client.db.playlistTrack.findFirst({ where: { playlistId: playlist.id, uri: track.uri! } });
      if (existingTrack) {
        return interaction.editReply(cv2(container(`The track \`${track.title}\` is already in playlist \`${name}\`.`, { title: 'Zeta Music Playlists', color: 'error' })) as any);
      }

      await client.db.playlistTrack.create({
        data: {
          playlistId: playlist.id,
          title: track.title,
          uri: track.uri!,
          author: track.author || 'Unknown',
          duration: track.length || 0,
          source: track.sourceName || 'unknown',
          position: 0
        }
      });

      await interaction.editReply(cv2(container(`Added \`${track.title}\` to playlist \`${name}\`.`, { title: 'Zeta Music Playlists', color: 'success' })) as any);
    } catch (e: any) {
      await interaction.editReply(cv2(container(`Error adding to playlist: ${e.message}`, { title: 'Zeta Music Playlists', color: 'error' })) as any).catch(() => {});
    }
  },

  async list(client: CreoClient, interaction: ChatInputCommandInteraction, name: string | null) {
    const authorId = interaction.user.id;

    try {
      if (!name) {
        const playlists = await client.db.playlist.findMany({ where: { userId: authorId }, include: { _count: { select: { tracks: true } } } });
        if (playlists.length === 0) {
          return interaction.editReply(cv2(container('You have no playlists.', { title: 'Zeta Music Playlists', color: 'default' })) as any);
        }
        const content = playlists.map(p => `${emojis.general.dot} **${p.name}** - ${p._count.tracks} tracks`).join('\n');
        await interaction.editReply(cv2(container(content, { title: 'Your Playlists', color: 'default' })) as any);
      } else {
        const playlist = await client.db.playlist.findFirst({ where: { userId: authorId, name }, include: { tracks: true } });
        if (!playlist) {
          return interaction.editReply(cv2(container(`You do not have a playlist named \`${name}\`.`, { title: 'Zeta Music Playlists', color: 'error' })) as any);
        }
        if (playlist.tracks.length === 0) {
          return interaction.editReply(cv2(container(`Playlist \`${name}\` is empty.`, { title: `Playlist: ${name}`, color: 'default' })) as any);
        }
        const content = playlist.tracks.slice(0, 15).map((t, i) => `**${i + 1}.** [${t.title}](${t.uri})`).join('\n');
        const footer = playlist.tracks.length > 15 ? `\n\n*...and ${playlist.tracks.length - 15} more tracks*` : '';
        await interaction.editReply(cv2(container(content + footer, { title: `Playlist: ${name}`, color: 'default' })) as any);
      }
    } catch (e: any) {
      await interaction.editReply(cv2(container(`Error listing playlists: ${e.message}`, { title: 'Zeta Music Playlists', color: 'error' })) as any).catch(() => {});
    }
  },

  async play(client: CreoClient, interaction: ChatInputCommandInteraction, name: string) {
    const authorId = interaction.user.id;
    if (!name) return interaction.editReply(cv2(container('Please provide a playlist name.', { title: 'Zeta Music Playlists', color: 'error' })) as any);

    const member = (interaction.member as GuildMember) || await interaction.guild?.members.fetch(authorId).catch(() => null);
    if (!member || !member.voice.channel) {
      return interaction.editReply(cv2(container('You must be in a voice channel to play music.', { title: 'Zeta Music Playlists', color: 'error' })) as any);
    }

    try {
      const playlist = await client.db.playlist.findFirst({ where: { userId: authorId, name }, include: { tracks: true } });
      if (!playlist) {
        return interaction.editReply(cv2(container(`You do not have a playlist named \`${name}\`.`, { title: 'Zeta Music Playlists', color: 'error' })) as any);
      }
      if (playlist.tracks.length === 0) {
        return interaction.editReply(cv2(container(`Playlist \`${name}\` is empty.`, { title: 'Zeta Music Playlists', color: 'error' })) as any);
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

      let loaded = 0;
      for (const track of playlist.tracks) {
        const res = await client.music.search(track.uri, { requester: interaction.user });
        if (res.tracks.length > 0) {
          player.queue.add(res.tracks[0]);
          loaded++;
        }
      }

      if (!player.playing && !player.paused) {
        player.play();
      }

      await interaction.editReply(cv2(container(`Added **${loaded}** tracks from \`${name}\` to the queue!`, { title: 'Zeta Music Playlists', color: 'success' })) as any);
    } catch (e: any) {
      await interaction.editReply(cv2(container(`Error playing playlist: ${e.message}`, { title: 'Zeta Music Playlists', color: 'error' })) as any).catch(() => {});
    }
  },

  async addQueue(client: CreoClient, interaction: ChatInputCommandInteraction, name: string) {
    const authorId = interaction.user.id;
    if (!name) return interaction.editReply(cv2(container('Please provide a playlist name.', { title: 'Zeta Music Playlists', color: 'error' })) as any);

    const player = client.music.players.get(interaction.guildId!);
    if (!player || (!player.queue.current && player.queue.length === 0)) {
      return interaction.editReply(cv2(container('The queue is empty.', { title: 'Zeta Music Playlists', color: 'error' })) as any);
    }

    try {
      const playlist = await client.db.playlist.findFirst({ where: { userId: authorId, name } });
      if (!playlist) {
        return interaction.editReply(cv2(container(`You do not have a playlist named \`${name}\`.`, { title: 'Zeta Music Playlists', color: 'error' })) as any);
      }

      const tracksToAdd = [];
      if (player.queue.current) tracksToAdd.push(player.queue.current);
      tracksToAdd.push(...player.queue);

      const existingTracks = await client.db.playlistTrack.findMany({ where: { playlistId: playlist.id } });
      const existingUris = new Set(existingTracks.map((t: any) => t.uri));
      let added = 0;
      let skipped = 0;

      for (const track of tracksToAdd) {
        if (!track.uri || existingUris.has(track.uri)) {
          skipped++;
          continue;
        }
        await client.db.playlistTrack.create({
          data: {
            playlistId: playlist.id,
            title: track.title,
            uri: track.uri,
            author: track.author || 'Unknown',
            duration: track.length || 0,
            source: track.sourceName || 'unknown',
            position: existingTracks.length + added
          }
        });
        existingUris.add(track.uri);
        added++;
      }

      const skippedMsg = skipped > 0 ? `\n(Skipped ${skipped} duplicate songs)` : '';
      await interaction.editReply(cv2(container(`Added \`${added}\` new tracks from the queue to playlist \`${name}\`.${skippedMsg}`, { title: 'Zeta Music Playlists', color: 'success' })) as any);
    } catch (e: any) {
      await interaction.editReply(cv2(container(`Error: ${e.message}`, { title: 'Zeta Music Playlists', color: 'error' })) as any).catch(() => {});
    }
  },

  async info(client: CreoClient, interaction: ChatInputCommandInteraction, name: string) {
    const authorId = interaction.user.id;
    if (!name) return interaction.editReply(cv2(container('Please provide a playlist name.', { title: 'Zeta Music Playlists', color: 'error' })) as any);

    try {
      const playlist = await client.db.playlist.findFirst({ where: { userId: authorId, name }, include: { tracks: true } });
      if (!playlist) {
        return interaction.editReply(cv2(container(`You do not have a playlist named \`${name}\`.`, { title: 'Zeta Music Playlists', color: 'error' })) as any);
      }
      if (playlist.tracks.length === 0) return interaction.editReply(cv2(container(`Playlist \`${name}\` is empty.`, { title: `Playlist: ${name}`, color: 'default' })) as any);

      const content = playlist.tracks.slice(0, 50).map((t, i) => `**${i + 1}.** [${t.title}](${t.uri})`).join('\n');
      const footer = playlist.tracks.length > 50 ? `\n\n*...and ${playlist.tracks.length - 50} more tracks*` : '';
      await interaction.editReply(cv2(container(content + footer, { title: `Playlist: ${name}`, color: 'default' })) as any);
    } catch (e: any) {
      await interaction.editReply(cv2(container(`Error: ${e.message}`, { title: 'Zeta Music Playlists', color: 'error' })) as any).catch(() => {});
    }
  }
};
