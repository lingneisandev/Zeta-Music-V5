import { SlashCommandBuilder, ChatInputCommandInteraction, User } from 'discord.js';
import { CreoClient } from '../../bot';
import { container, error, ephemeralCV2, cv2 } from '../../ui/containers';

export default {
  data: new SlashCommandBuilder()
    .setName('noprefix')
    .setDescription('Manage No-Prefix access for users (Disabled)')
    .addSubcommand(s => s.setName('add').setDescription('Grant no-prefix access (Disabled)').addUserOption(o => o.setName('user').setDescription('The user').setRequired(true)))
    .addSubcommand(s => s.setName('remove').setDescription('Remove no-prefix access (Disabled)').addUserOption(o => o.setName('user').setDescription('The user').setRequired(true)))
    .addSubcommand(s => s.setName('status').setDescription('Check legacy no-prefix access status').addUserOption(o => o.setName('user').setDescription('The user').setRequired(true))),
  category: 'owner',
  aliases: ['np', 'npmanage'],

  async prefixExecute(client: CreoClient, message: any, args: string[]) {
    const ownerIds = process.env.OWNER_ID?.split(',').map(id => id.trim()) || [];
    if (!ownerIds.includes(message.author.id)) {
      return message.reply(cv2(error(`You are not authorized!`)) as any);
    }

    const action = args[0]?.toLowerCase();
    const targetMatch = args[1]?.match(/<@!?(\d+)>/) || [null, args[1]];
    const targetId = targetMatch[1];

    if (!action || !targetId) {
      const prefix = process.env.PREFIX || '/';
      return message.reply(cv2(error(`Usage: \`${prefix}np <add|remove|status> <@user>\``)) as any);
    }

    const user = await client.users.fetch(targetId).catch(() => null);
    if (!user) {
      return message.reply(cv2(error('Invalid user!')) as any);
    }

    await this.handleAction(client, message, action, user);
  },

  async execute(interaction: ChatInputCommandInteraction, client: CreoClient) {
    const ownerIds = process.env.OWNER_ID?.split(',').map(id => id.trim()) || [];
    if (!ownerIds.includes(interaction.user.id)) {
      return interaction.reply(ephemeralCV2(error('This command is restricted to the bot owner.')) as any);
    }

    const action = interaction.options.getSubcommand();
    const user = interaction.options.getUser('user', true);

    await this.handleAction(client, interaction, action, user);
  },

  async handleAction(client: CreoClient, context: any, action: string, user: User) {
    const isInteraction = !!context.isCommand;
    const reply = (content: any) => isInteraction ? context.reply(content) : context.reply(content);

    if (action === 'add' || action === 'remove') {
      const msg = 'The **No-Prefix** system has been permanently disabled in compliance with Discord Verified Bot policies (Message Content Intent).\n\nAll users can now use **Slash Commands (`/`)** or **`@mention`**, and exclusive perks have been consolidated into **Zeta Premium**.';
      const payload = container(msg, { title: 'No-Prefix Disabled', color: 'error' });
      return reply(isInteraction ? ephemeralCV2(payload) as any : cv2(payload) as any);
    } else if (action === 'status') {
      const data = await client.db.noPrefixUser.findUnique({ where: { userId: user.id } });
      if (data) {
        const expiry = data.expiresAt ? `<t:${Math.floor(data.expiresAt.getTime() / 1000)}:R>` : 'Lifetime';
        await reply(cv2(container(`**User:** <@${user.id}>\n**Status:** Active (Legacy)\n**Expiry:** ${expiry}`, { title: 'Zeta Music No-Prefix Status', color: 'success' })) as any);
      } else {
        await reply(cv2(container(`**${user.tag}** does not have no-prefix access.`, { title: 'Zeta Music No-Prefix Status', color: 'error' })) as any);
      }
    } else {
      await reply(cv2(container('Invalid action.', { title: 'Zeta Music Owner', color: 'error' })) as any);
    }
  }
};
