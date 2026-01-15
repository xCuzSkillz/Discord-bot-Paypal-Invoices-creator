const { REST, Routes } = require('discord.js');
const commands = require('./src/commands/index.js');
require('dotenv').config();

const rest = new REST().setToken(process.env.DISCORD_TOKEN);

async function deployCommands() {
    try {
        console.log('Started refreshing application (/) commands.');
        const clientId = process.env.CLIENT_ID;
        const guildId = process.env.GUILD_ID;
        if (!clientId) {
            throw new Error('CLIENT_ID not found in environment variables');
        }

        if (guildId) {
            await rest.put(
                Routes.applicationGuildCommands(clientId, guildId),
                { body: commands }
            );
            console.log(`Successfully reloaded ${commands.length} application (/) commands for guild ${guildId}.`);
        } else {
            await rest.put(
                Routes.applicationCommands(clientId),
                { body: commands }
            );
            console.log(`Successfully reloaded ${commands.length} application (/) commands globally.`);
        }
    } catch (error) {
        console.error('Error deploying commands:', error);
    }
}
if (require.main === module) {
    deployCommands();
}

module.exports = { deployCommands };