import { SlashCommandBuilder, ChatInputCommandInteraction, PermissionsBitField } from 'discord.js';
import { CreoClient } from '../../bot';
import { container, ephemeralCV2, cv2 } from '../../ui/containers';

export default {
  data: new SlashCommandBuilder()
    .setName('bprefix')
    .setDescription('Custom server prefix has been disabled (Use / or @mention).')
    .addStringOption(o => o.setName('prefix').setDescription('New prefix (Disabled)').setRequired(false))
    .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator),
  category: 'premium',
  aliases: ['bprefix', 'prefix', 'setprefix'],

  async prefixExecute(client: CreoClient, message: any, args: string[]) {
    await this.handleAction(client, message);
  },

  async execute(interaction: ChatInputCommandInteraction, client: CreoClient) {
    await this.handleAction(client, interaction);
  },

  async handleAction(client: CreoClient, context: any) {
    const isInteraction = !!context.isCommand;
    const msg = 'Custom server prefixes have been **disabled** in compliance with Discord Verified Bot policies (Message Content Intent).\n\nPlease use **Slash Commands (`/`)** or mention **`@Zeta Music`** to run commands.';
    const payload = container(msg, { title: 'Custom Prefix Disabled', color: 'error' });

    if (isInteraction) {
      return context.reply(ephemeralCV2(payload) as any);
    }
    return context.reply(cv2(payload) as any);
  }
};

