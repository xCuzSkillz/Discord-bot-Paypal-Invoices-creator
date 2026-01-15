# Discord PayPal Invoice Bot

A Discord bot that creates PayPal invoices, automatically tracks payments, and sends beautiful notifications when payments are received or fail. Perfect for freelancers, small businesses, and service providers who want to manage payments directly through Discord.

## Features

- **Invoice Creation** - Create PayPal invoices directly from Discord with automatic fee calculation
- **Payment Tracking** - Automatic monitoring of invoice status every 2 minutes
- **Beautiful Notifications** - Canvas-generated graphics for invoice creation and payment status updates
- **DM Delivery** - Sends payment links via DM with channel fallback
- **Multi-user Support** - Authorization system for multiple invoice creators
- **Invoice Management** - List and filter invoices by status

---

## Commands

### `/create`
Create a new PayPal invoice and send it to a Discord user.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `amount` | Number | Yes | Invoice amount in USD (before fees) |
| `user` | User | Yes | Discord user to send the invoice to |
| `service` | String | Yes | Description of the service/product |

**Example:**
```
/create amount:50 user:@john service:Logo Design
```

**What happens:**
1. Bot calculates fees (4.65% + $0.30)
2. Creates PayPal invoice with total amount
3. Generates a canvas image with invoice details
4. Sends DM to user with payment link (falls back to channel if DMs are closed)
5. Stores invoice in database for tracking

---

### `/status`
Check the current status of a specific invoice.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `invoice_id` | String | Yes | The PayPal invoice ID |

**Example:**
```
/status invoice_id:INV2-XXXX-XXXX-XXXX
```

**Returns:** Invoice status (SENT, PAID, CANCELLED, etc.) and amount details.

---

### `/invoices`
List all invoices with optional filtering.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `filter` | Choice | No | Filter invoices by status |

**Filter options:**
- `all` - Show all invoices
- `pending` - Show unpaid invoices (less than 7 days old)
- `paid` - Show paid invoices only
- `cancelled` - Show cancelled/expired invoices

**Example:**
```
/invoices filter:pending
```

---

## Setup

### Prerequisites
- Node.js 16.9.0 or higher
- A Discord Bot Token
- PayPal Developer Account (Sandbox or Live)

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/discord-paypal-bot.git
cd discord-paypal-bot
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy the example environment file and fill in your credentials:

```bash
cp .env.example .env
```

Edit `.env` with your values (see [Environment Variables](#environment-variables) section below).

### 4. Add Template Images

Place your template images in the `Images/` folder:
- `inv.png` - Background for invoice creation canvas
- `payment.png` - Background for payment status canvas

### 5. Start the Bot

**Production:**
```bash
npm start
```

**Development (with auto-restart):**
```bash
npm run dev
```

---

## Environment Variables

Create a `.env` file in the root directory with the following variables:

### Discord Configuration

| Variable | Description | Required |
|----------|-------------|----------|
| `DISCORD_TOKEN` | Your Discord bot token from the Developer Portal | Yes |
| `CLIENT_ID` | Your Discord application's Client ID | Yes |
| `GUILD_ID` | Discord server ID for faster command deployment (guild-specific commands) | No |

### PayPal Configuration

| Variable | Description | Required |
|----------|-------------|----------|
| `PAYPAL_CLIENT_ID` | PayPal API Client ID from Developer Dashboard | Yes |
| `PAYPAL_CLIENT_SECRET` | PayPal API Client Secret | Yes |
| `PAYPAL_BASE_URL` | PayPal API endpoint | Yes |
| `PAYPAL_MODE` | `sandbox` or `live` | Yes |

**PayPal Base URLs:**
- Sandbox: `https://api-m.sandbox.paypal.com`
- Production: `https://api-m.paypal.com`

### Authorization

| Variable | Description | Required |
|----------|-------------|----------|
| `AUTHORIZED_USERS` | Comma-separated Discord user IDs allowed to create invoices | Yes |

### Example `.env` File

```env
# Discord Configuration
DISCORD_TOKEN=your_discord_bot_token_here
CLIENT_ID=123456789012345678
GUILD_ID=987654321098765432

# PayPal Configuration
PAYPAL_CLIENT_ID=AaBbCcDdEeFfGgHhIiJjKkLlMmNnOoPp
PAYPAL_CLIENT_SECRET=EeFfGgHhIiJjKkLlMmNnOoPpQqRrSsTt
PAYPAL_BASE_URL=https://api-m.sandbox.paypal.com
PAYPAL_MODE=sandbox

# Authorization
AUTHORIZED_USERS=123456789012345678,987654321098765432
```

---

## Discord Bot Setup

1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Click **New Application** and give it a name
3. Navigate to **Bot** section and click **Add Bot**
4. Copy the **Token** and add it to your `.env` as `DISCORD_TOKEN`
5. Copy the **Application ID** from General Information and add it as `CLIENT_ID`
6. Enable the following **Privileged Gateway Intents**:
   - Server Members Intent
   - Message Content Intent
7. Go to **OAuth2 > URL Generator**
8. Select scopes: `bot`, `applications.commands`
9. Select permissions:
   - Send Messages
   - Embed Links
   - Attach Files
   - Use Slash Commands
10. Use the generated URL to invite the bot to your server

---

## PayPal API Setup

1. Go to [PayPal Developer Dashboard](https://developer.paypal.com/dashboard/)
2. Navigate to **Apps & Credentials**
3. Click **Create App**
4. Give your app a name and select **Merchant** as the app type
5. Copy the **Client ID** and **Secret** to your `.env` file
6. For testing, use **Sandbox** credentials
7. For production, switch to **Live** credentials and update `PAYPAL_BASE_URL`

---

## How It Works

### Fee Calculation
The bot automatically calculates PayPal processing fees:
- **Percentage Fee:** 4.65% of the base amount
- **Static Fee:** $0.30

**Formula:** `Total = Base Amount + (Base Amount × 0.0465) + $0.30`

### Payment Monitoring
- The bot checks pending invoices every **2 minutes**
- Invoices older than **7 days** are excluded from monitoring
- When payment is received:
  - Payer receives a thank-you DM
  - All authorized users receive a notification
  - A success message with canvas graphic is posted in the original channel

### Canvas Graphics
The bot generates custom images for:
- Invoice creation (shows amount, fees, total, service description)
- Payment success notifications
- Payment failure notifications

---

## Project Structure

```
discord-paypal-bot/
├── src/
│   ├── index.js           # Main bot entry point
│   ├── commands/
│   │   └── index.js       # Slash command definitions
│   └── services/
│       ├── paypal.js      # PayPal API integration
│       ├── canvas.js      # Canvas image generation
│       └── database.js    # Local JSON database
├── Images/
│   ├── inv.png            # Invoice template background
│   └── payment.png        # Payment status template background
├── data/
│   └── invoices.json      # Invoice storage (auto-created)
├── .env.example           # Environment variables template
├── package.json           # Dependencies and scripts
└── README.md              # This file
```

---

## Troubleshooting

### Commands not appearing
- Wait a few seconds after bot startup for guild commands
- Global commands can take up to an hour to propagate
- Ensure the bot has `applications.commands` scope

### PayPal authentication errors
- Verify `PAYPAL_CLIENT_ID` and `PAYPAL_CLIENT_SECRET` are correct
- Check that `PAYPAL_BASE_URL` matches your mode (sandbox/live)
- Ensure your PayPal app has Invoicing permissions

### DMs not being received
- This is normal if the user has DMs disabled
- The bot automatically falls back to posting in the command channel

### Canvas/image errors
- Ensure `canvas` package is properly installed
- Verify template images exist in `Images/` folder
- Check that image paths are correct

### Authorization denied
- Add your Discord user ID to `AUTHORIZED_USERS` in `.env`
- User IDs should be comma-separated with no spaces
- Enable Developer Mode in Discord to copy user IDs

---

## Production Checklist

Before going live:

- [ ] Switch PayPal credentials from Sandbox to Live
- [ ] Update `PAYPAL_BASE_URL` to `https://api-m.paypal.com`
- [ ] Set `PAYPAL_MODE` to `live`
- [ ] Test with a real payment
- [ ] Consider using PM2 or similar for process management
- [ ] Set up proper logging and monitoring
- [ ] Consider migrating from JSON database to a proper database

---

## License

MIT License - Feel free to modify and use as needed.
