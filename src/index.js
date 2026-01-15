const { Client, GatewayIntentBits, EmbedBuilder, AttachmentBuilder, REST, Routes } = require('discord.js');
const { PayPalService } = require('./services/paypal');
const { CanvasService } = require('./services/canvas');
const { DatabaseService } = require('./services/database');
require('dotenv').config();

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.DirectMessages
    ]
});

const paypalService = new PayPalService();
const canvasService = new CanvasService();
const db = new DatabaseService();

const authorizedUsers = process.env.AUTHORIZED_USERS?.split(',') || [];
const commands = require('./commands/index.js');

client.once('ready', async () => {
    console.log(`Logged in as ${client.user.tag}!`);
    console.log('Bot is ready! Registering slash commands...');
        if (process.env.GUILD_ID) {
        try {
            const rest = new REST().setToken(process.env.DISCORD_TOKEN);
            await rest.put(
                Routes.applicationGuildCommands(client.user.id, process.env.GUILD_ID),
                { body: commands }
            );
            console.log(`Successfully registered ${commands.length} guild commands!`);
        } catch (error) {
            console.error('Error registering guild commands:', error);
        }
    }
});

client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    if (!authorizedUsers.includes(interaction.user.id)) {
        return interaction.reply({
            content: '❌ You are not authorized to use this command.',
            ephemeral: true
        });
    }

    if (interaction.commandName === 'create') {
        const baseAmount = interaction.options.getNumber('amount');
        const targetUser = interaction.options.getUser('user');
        const service = interaction.options.getString('service');
        
        const fullUser = await client.users.fetch(targetUser.id);
        const recipientEmail = `${targetUser.username.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}@example.com`;

        const feePercentage = 4.65;
        const staticFee = 0.30;
        const percentageFee = baseAmount * (feePercentage / 100);
        const feeAmount = percentageFee + staticFee;
        const totalAmount = baseAmount + feeAmount;


        await interaction.deferReply();

        try {
            let invoiceCanvas;
            try {
                invoiceCanvas = await canvasService.createInvoiceCanvas(totalAmount, service, fullUser);
            } catch (canvasError) {
                console.warn('Canvas creation failed, continuing without image:', canvasError.message);
                invoiceCanvas = null;
            }
            
            const invoiceData = await paypalService.createInvoice({
                amount: totalAmount,
                currency: 'USD',
                description: service,
                recipientEmail: recipientEmail
            });

            if (!invoiceData || !invoiceData.id) {
                throw new Error('Invalid invoice response from PayPal');
            }

            try {
                const completeInvoiceData = {
                    id: invoiceData.id,
                    baseAmount: baseAmount,
                    percentageFee: percentageFee,
                    staticFee: staticFee,
                    feeAmount: feeAmount
                };
                invoiceCanvas = await canvasService.createInvoiceCanvas(totalAmount, service, fullUser, completeInvoiceData);
            } catch (canvasError) {
                console.warn('Canvas creation failed with complete data:', canvasError.message);
                invoiceCanvas = null;
            }

            const embed = new EmbedBuilder()
                .setTitle('📧 Invoice Created')
                .setDescription(`Invoice sent to ${targetUser.username}`)
                .addFields(
                    { name: 'Base Amount', value: `$${baseAmount.toFixed(2)}`, inline: true },
                    { name: 'Fees', value: `$${percentageFee.toFixed(2)} (4.4%) + $${staticFee.toFixed(2)} = $${feeAmount.toFixed(2)}`, inline: true },
                    { name: 'Total Amount', value: `$${totalAmount.toFixed(2)}`, inline: true },
                    { name: 'Service', value: service, inline: true },
                    { name: 'Invoice ID', value: invoiceData.id || 'Unknown', inline: true },
                    { name: 'Payment Link', value: invoiceData.paymentLink, inline: false }
                )
                .setColor('#252429')
                .setTimestamp();

            const attachment = invoiceCanvas ? new AttachmentBuilder(invoiceCanvas, { name: 'invoice.png' }) : null;
            const files = attachment ? [attachment] : [];
            try {
                await fullUser.send({
                    content: `You have received an invoice for **${service}**\n\n**Base Amount:** $${baseAmount.toFixed(2)}\n**Fees:** $${percentageFee.toFixed(2)} (4.4%) + $${staticFee.toFixed(2)} = $${feeAmount.toFixed(2)}\n**Total Amount:** $${totalAmount.toFixed(2)}\n**Payment Link:** ${invoiceData.paymentLink}`,
                    files: files
                });
                
                await interaction.editReply({
                    embeds: [embed],
                    files: files
                });
            } catch (dmError) {
                const fallbackEmbed = new EmbedBuilder()
                    .setTitle('📧 Invoice Created (DM Failed)')
                    .setDescription(`${targetUser}, you have received an invoice for **${service}**\n\n**Total Amount:** $${totalAmount.toFixed(2)}\n**Payment Link:** ${invoiceData.paymentLink}`)
                    .setColor('#252429')
                    .setTimestamp();

                await interaction.editReply({
                    embeds: [fallbackEmbed],
                    files: files
                });
            }

            db.saveInvoice({
                invoiceId: invoiceData.id,
                baseAmount: baseAmount,
                percentageFee: percentageFee,
                staticFee: staticFee,
                feeAmount: feeAmount,
                amount: totalAmount,
                service: service,
                userId: targetUser.id,
                recipientEmail: recipientEmail,
                channelId: interaction.channelId,
                status: invoiceData.status || 'pending',
                creatorId: interaction.user.id,
                creatorUsername: interaction.user.username,
                recipientUsername: targetUser.username
            });

        } catch (error) {
            console.error('Error creating invoice:', error);
            let errorMessage = '❌ Failed to create invoice. Please try again later.';
            
            if (error.response && error.response.status === 400) {
                errorMessage = '❌ Invalid invoice data. Please check the amount and try again.';
            } else if (error.response && error.response.status === 401) {
                errorMessage = '❌ PayPal authentication failed. Please check API credentials.';
            }
            
            await interaction.editReply({
                content: errorMessage,
                embeds: [],
                files: []
            });
        }

    } else if (interaction.commandName === 'status') {
        const invoiceId = interaction.options.getString('invoice_id');
        
        await interaction.deferReply();

        try {
            const status = await paypalService.getInvoiceStatus(invoiceId);
            const invoice = await db.getInvoice(invoiceId);
            
            const embed = new EmbedBuilder()
                .setTitle('📊 Invoice Status')
                .addFields(
                    { name: 'Invoice ID', value: invoiceId, inline: true },
                    { name: 'Status', value: status, inline: true },
                    { name: 'Amount', value: invoice ? `$${invoice.amount}` : 'Unknown', inline: true }
                )
                .setColor('#252429')
                .setTimestamp();
                
            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error('Error checking invoice status:', error);
            await interaction.editReply({
                content: '❌ Failed to check invoice status. Please verify the invoice ID.',
                embeds: []
            });
        }

    } else if (interaction.commandName === 'invoices') {
        const filter = interaction.options.getString('filter') || 'all';
        
        await interaction.deferReply();

        try {
            const invoices = await db.getInvoices(filter);
            
            if (invoices.length === 0) {
                return await interaction.editReply({
                    content: `No ${filter === 'all' ? '' : filter + ' '}invoices found.`,
                    ephemeral: true
                });
            }
            
            const embed = new EmbedBuilder()
                .setTitle(`📋 ${filter.charAt(0).toUpperCase() + filter.slice(1)} Invoices`)
                .setColor('#252429')
                .setTimestamp();
                
            const invoiceList = invoices.slice(0, 10).map(invoice => 
                `**${invoice.invoiceId}** - $${invoice.amount} - ${invoice.service} - ${invoice.status}`
            ).join('\n');
            
            embed.setDescription(invoiceList);
            
            if (invoices.length > 10) {
                embed.setFooter({ text: `Showing 10 of ${invoices.length} invoices` });
            }
            
            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            console.error('Error fetching invoices:', error);
            await interaction.editReply({
                content: '❌ Failed to fetch invoices.',
                embeds: []
            });
        }

    }
});

setInterval(async () => {
    const pendingInvoices = await db.getPendingInvoices();
    
    for (const invoice of pendingInvoices) {
        try {
            const status = await paypalService.getInvoiceStatus(invoice.invoiceId);
            
            if (status !== invoice.status) {
                await db.updateInvoiceStatus(invoice.invoiceId, status);
                
                const channel = await client.channels.fetch(invoice.channelId);
                
                if (!invoice.userId || invoice.userId.includes('email-user') || invoice.userId.includes('manual-user') || invoice.userId.length < 15) {
                    continue;
                }
                
                const user = await client.users.fetch(invoice.userId);
                
                let canvas;
                let embed;
                
                if (status === 'PAID') {
                    const completeInvoiceData = {
                        id: invoice.invoiceId,
                        baseAmount: invoice.baseAmount,
                        percentageFee: invoice.percentageFee,
                        staticFee: invoice.staticFee,
                        feeAmount: invoice.feeAmount
                    };
                    canvas = await canvasService.createSuccessCanvas(invoice.amount, invoice.service, user, completeInvoiceData);
                    embed = new EmbedBuilder()
                        .setTitle('✅ Payment Successful')
                        .setDescription(`Payment received from ${invoice.recipientUsername || user.username}`)
                        .addFields(
                            { name: 'Amount', value: `$${invoice.amount}`, inline: true },
                            { name: 'Service', value: invoice.service, inline: true },
                            { name: 'Status', value: 'Paid', inline: true },
                            { name: 'Invoice ID', value: invoice.invoiceId, inline: true }
                        )
                        .setColor('#252429')
                        .setTimestamp();
                    
                    try {
                        const payerUser = await client.users.fetch(invoice.userId);
                        let thankYouMessage;
                        
                        if (invoice.baseAmount && invoice.percentageFee !== undefined && invoice.staticFee !== undefined) {
                            thankYouMessage = `🎉 **Thank you for your payment!**\n\nYour payment for **${invoice.service}** has been successfully received.\n\n**Base Amount:** $${invoice.baseAmount.toFixed(2)}\n**Fees:** $${invoice.percentageFee.toFixed(2)} (4.4%) + $${invoice.staticFee.toFixed(2)} = $${invoice.feeAmount.toFixed(2)}\n**Total Paid:** $${invoice.amount.toFixed(2)}\n\nInvoice ID: ${invoice.invoiceId}\n\nWe appreciate your business! 💖`;
                        } else if (invoice.baseAmount) {
                            thankYouMessage = `🎉 **Thank you for your payment!**\n\nYour payment for **${invoice.service}** has been successfully received.\n\n**Base Amount:** $${invoice.baseAmount.toFixed(2)}\n**Fee:** $${(invoice.feeAmount || 0).toFixed(2)}\n**Total Paid:** $${invoice.amount.toFixed(2)}\n\nInvoice ID: ${invoice.invoiceId}\n\nWe appreciate your business! 💖`;
                        } else {
                            thankYouMessage = `🎉 **Thank you for your payment!**\n\nYour payment of **$${invoice.amount}** for **${invoice.service}** has been successfully received.\n\nInvoice ID: ${invoice.invoiceId}\n\nWe appreciate your business! 💖`;
                        }
                        
                        await payerUser.send({
                            content: thankYouMessage
                        });
                    } catch (dmError) {
                        console.error('Failed to send thank you DM:', dmError);
                    }
                    
                    for (const authorizedUserId of authorizedUsers) {
                        try {
                            const authUser = await client.users.fetch(authorizedUserId);
                            const notificationFields = [
                                { name: 'Service', value: invoice.service, inline: true },
                                { name: 'Invoice ID', value: invoice.invoiceId, inline: true },
                                { name: 'Created By', value: invoice.creatorUsername || 'Unknown', inline: true }
                            ];

                            if (invoice.baseAmount && invoice.percentageFee !== undefined && invoice.staticFee !== undefined) {
                                notificationFields.unshift(
                                    { name: 'Base Amount', value: `$${invoice.baseAmount.toFixed(2)}`, inline: true },
                                    { name: 'Fees', value: `$${invoice.percentageFee.toFixed(2)} (4.4%) + $${invoice.staticFee.toFixed(2)} = $${invoice.feeAmount.toFixed(2)}`, inline: true },
                                    { name: 'Total Paid', value: `$${invoice.amount.toFixed(2)}`, inline: true }
                                );
                            } else if (invoice.baseAmount) {
                                notificationFields.unshift(
                                    { name: 'Base Amount', value: `$${invoice.baseAmount.toFixed(2)}`, inline: true },
                                    { name: 'Fee', value: `$${(invoice.feeAmount || 0).toFixed(2)}`, inline: true },
                                    { name: 'Total Paid', value: `$${invoice.amount.toFixed(2)}`, inline: true }
                                );
                            } else {
                                notificationFields.unshift(
                                    { name: 'Amount', value: `$${invoice.amount}`, inline: true }
                                );
                            }

                            const notificationEmbed = new EmbedBuilder()
                                .setTitle('💰 New Payment Received')
                                .setDescription(`Invoice paid by ${invoice.recipientUsername || 'Customer'}`)
                                .addFields(notificationFields)
                                .setColor('#252429')
                                .setTimestamp();
                            
                            await authUser.send({ embeds: [notificationEmbed] });
                        } catch (dmError) {
                            console.error(`Failed to notify authorized user ${authorizedUserId}:`, dmError);
                        }
                    }
                } else if (status === 'CANCELLED' || status === 'EXPIRED') {
                    const completeInvoiceData = {
                        id: invoice.invoiceId,
                        baseAmount: invoice.baseAmount,
                        percentageFee: invoice.percentageFee,
                        staticFee: invoice.staticFee,
                        feeAmount: invoice.feeAmount
                    };
                    canvas = await canvasService.createFailedCanvas(invoice.amount, invoice.service, user, completeInvoiceData);
                    embed = new EmbedBuilder()
                        .setTitle('❌ Payment Failed')
                        .setDescription(`Payment failed from ${user.username}`)
                        .addFields(
                            { name: 'Amount', value: `$${invoice.amount}`, inline: true },
                            { name: 'Service', value: invoice.service, inline: true },
                            { name: 'Status', value: status, inline: true }
                        )
                        .setColor('#252429')
                        .setTimestamp();
                }
                
                if (canvas && embed) {
                    const attachment = new AttachmentBuilder(canvas, { name: 'payment-status.png' });
                    await channel.send({
                        embeds: [embed],
                        files: [attachment]
                    });
                }
            }
        } catch (error) {
            if (!error.message.includes('403') && !error.message.includes('NOT_AUTHORIZED')) {
                console.error('Error checking invoice status:', error.message);
            }
        }
    }
}, 120000);

client.login(process.env.DISCORD_TOKEN);