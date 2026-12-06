import { SlashCommandBuilder, ChatInputCommandInteraction, GuildMember, MessageFlags } from 'discord.js';
import { CreoClient } from '../../bot';
import { success, error, ephemeralCV2, cv2 } from '../../ui/containers';
import { GuildPlayer } from '../../managers/PlayerManager';

const withTimeout = <T>(promise: Promise<T>, ms: number, fallback?: T): Promise<T> => {
  return Promise.race([
    promise,
    new Promise<T>((resolve, reject) =>
      setTimeout(() => {
        if (fallback !== undefined) resolve(fallback);
        else reject(new Error(`Operation timed out after ${ms}ms`));
      }, ms)
    ),
  ]);
};

export default {
  data: new SlashCommandBuilder()
    .setName('play')
    .setDescription('Plays a song or playlist')
    .addStringOption(o => o.setName('query').setDescription('The song title or URL').setRequired(true)),
  aliases: ['p'],
  category: 'music',

  async execute(interaction: ChatInputCommandInteraction, client: CreoClient) {
    const query = interaction.options.getString('query', true);
    if (!query) {
      return interaction.reply(ephemeralCV2(error('Please provide a query or URL!')) as any);
    }

    const member = interaction.member as GuildMember;
    const voiceChannel = member?.voice?.channel;

    if (!voiceChannel) {
      return interaction.reply(ephemeralCV2(error('You need to be in a voice channel to play music!')) as any);
    }

    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferReply({ flags: MessageFlags.IsComponentsV2 } as any);
    }

    try {
      let player = client.music.players.get(interaction.guildId!);
      if (!player) {
        player = await withTimeout(
          client.music.createPlayer({
            guildId: interaction.guildId!,
            textId: interaction.channelId,
            voiceId: voiceChannel.id,
            volume: 100,
          }),
          8000
        );
      }

      let guildPlayer = client.guildPlayers.get(interaction.guildId!);
      if (!guildPlayer) {
        guildPlayer = new GuildPlayer(player);
        client.guildPlayers.set(interaction.guildId!, guildPlayer);
      }
      guildPlayer.textChannelId = interaction.channelId;
      guildPlayer.isStopped = false;

      const userConfig = await withTimeout(
        client.db.userConfig.findUnique({ where: { userId: interaction.user.id } }).catch(() => null),
        1500,
        null
      );
      const dbEngine = userConfig?.searchEngine || 'ytsearch';

      const engineMap: Record<string, string> = {
        'ytsearch': 'youtube',
        'scsearch': 'soundcloud',
        'spsearch': 'spotify',
        'dzsearch': 'deezer',
        'jssearch': 'jiosaavn'
      };
      const engine = engineMap[dbEngine] || 'youtube';

      const res = await withTimeout(
        client.music.search(query, { requester: interaction.user, engine }),
        10000
      );

      if (!res.tracks.length) {
        return interaction.editReply(cv2(error('No results found.')) as any);
      }

      if (res.type === 'PLAYLIST') {
        for (const track of res.tracks) player.queue.add(track);
        await interaction.editReply(cv2(success(`Added ${res.tracks.length} tracks from playlist **${res.playlistName || 'Unknown'}** to the queue.`)) as any);
      } else {
        player.queue.add(res.tracks[0]);
        await interaction.editReply(cv2(success(`Added **${res.tracks[0].title}** to the queue.`)) as any);
      }

      if (!player.playing && !player.paused) {
        player.play();
      } else {
        await guildPlayer.resendPanel(client);
      }
    } catch (err: any) {
      await interaction.editReply(cv2(error(`Failed to play track: ${err?.message || 'Node connection timeout'}`)) as any).catch(() => {});
    }
  }
};
