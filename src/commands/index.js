const { SlashCommandBuilder } = require('discord.js');

const commands = [
    new SlashCommandBuilder()
        .setName('create')
        .setDescription('Create a PayPal invoice')
        .addNumberOption(option =>
            option.setName('amount')
                .setDescription('Invoice amount in USD')
                .setRequired(true)
                .setMinValue(0.01))
        .addUserOption(option =>
            option.setName('user')
                .setDescription('Discord user to send invoice to')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('service')
                .setDescription('Service or product description')
                .setRequired(true))
        .toJSON(),

    new SlashCommandBuilder()
        .setName('status')
        .setDescription('Check invoice status')
        .addStringOption(option =>
            option.setName('invoice_id')
                .setDescription('Invoice ID to check')
                .setRequired(true))
        .toJSON(),

    new SlashCommandBuilder()
        .setName('invoices')
        .setDescription('List all invoices')
        .addStringOption(option =>
            option.setName('filter')
                .setDescription('Filter by status')
                .addChoices(
                    { name: 'All', value: 'all' },
                    { name: 'Pending', value: 'pending' },
                    { name: 'Paid', value: 'paid' },
                    { name: 'Cancelled', value: 'cancelled' }
                ))
        .toJSON()
];

module.exports = commands;