import { ActivityType } from 'discord.js';
import { CreoClient } from '../bot';

export function updateBotPresence(client: CreoClient) {
  const activePlayers = Array.from(client.music.players.values()).filter(p => p.playing && p.queue.current).length;
  const latency = Math.round(client.ws.ping) || 0;
  const botName = client.user?.username || 'Zeta Music';

  client.user?.setPresence({
    activities: [{
      name: `Latency: ${latency}ms`,
      type: ActivityType.Watching,
      state: `Playing on ${activePlayers} server(s) • /help or @${botName}`
    }],
    status: 'idle',
    afk: false
  });
}
