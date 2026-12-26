import { NextRequest, NextResponse } from 'next/server';

export const maxDuration = 30;

const STORE_BASE_URL = 'https://www.vaultzet.shop';
const UTM_PARAMS = 'utm_source=telegram_bot&utm_medium=bot&utm_campaign=reelbundlesbot';
const WHATSAPP_NUMBER = '917895317940';
const WHATSAPP_PREFILL = encodeURIComponent(
  'Hi VaultZet, I came from your Telegram Reels Bundle Bot and need help with Reels Bundles.'
);

const STORE_SHOP_URL = `${STORE_BASE_URL}/shop?${UTM_PARAMS}`;
const STORE_HOME_URL = `${STORE_BASE_URL}/?${UTM_PARAMS}`;
const MY_ORDER_URL = `${STORE_BASE_URL}/my-order?${UTM_PARAMS}`;
const WHATSAPP_SUPPORT_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${WHATSAPP_PREFILL}`;

// Bounded in-memory deduplication cache for Telegram webhook retries
const recentUpdateIds = new Set<number>();
const MAX_RECENT_UPDATES = 500;

function isDuplicateUpdate(updateId: unknown): boolean {
  if (typeof updateId !== 'number' || !Number.isFinite(updateId)) return false;
  if (recentUpdateIds.has(updateId)) return true;
  recentUpdateIds.add(updateId);
  if (recentUpdateIds.size > MAX_RECENT_UPDATES) {
    const oldest = recentUpdateIds.values().next().value;
    if (typeof oldest === 'number') recentUpdateIds.delete(oldest);
  }
  return false;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildWelcomeMessage(firstName?: string): string {
  const safeName = firstName ? escapeHtml(firstName.trim()) : 'Creator';
  return [
    `🎬 <b>Welcome ${safeName}! — VaultZet Official Store</b>`,
    ``,
    `India's #1 store for <b>Ready-to-Upload Viral Reels Bundles</b> 🚀`,
    ``,
    `✅ <b>Instant Delivery</b> — Direct download link right after checkout`,
    `🎥 <b>HD & 4K No Watermark</b> — Upload directly to Instagram & YouTube`,
    `🔥 <b>Best-Sellers:</b> GTA 6, Sheru Bhai, AI Reels, 10 Lakh+ Mega Pack & more`,
    `🛡️ <b>500+ Happy Creators</b> — 100% Secure UPI / Cashfree Checkout`,
    ``,
    `👇 <b>Tap the button below to open our store & buy instantly:</b>`,
  ].join('\n');
}

function buildSupportMessage(): string {
  return [
    `💬 <b>VaultZet WhatsApp Support</b>`,
    ``,
    `Need help choosing a bundle, checking your download link, or bulk orders?`,
    `Tap the WhatsApp button below to chat directly with our team:`,
    ``,
    `📱 <b>WhatsApp:</b> +91 7895317940`,
  ].join('\n');
}

function buildStoreKeyboard() {
  return {
    inline_keyboard: [
      [
        {
          text: '🛍️  BUY REELS BUNDLES NOW  ⚡',
          url: STORE_SHOP_URL,
        },
      ],
      [
        {
          text: '🏠 Visit Official Store',
          url: STORE_HOME_URL,
        },
        {
          text: '📦 Track My Order',
          url: MY_ORDER_URL,
        },
      ],
      [
        {
          text: '💬  WhatsApp Support (+91 7895317940)',
          url: WHATSAPP_SUPPORT_URL,
        },
      ],
    ],
  };
}

async function sendTelegramMessage(
  botToken: string,
  chatId: number | string,
  text: string
): Promise<void> {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      reply_markup: buildStoreKeyboard(),
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    console.error('[ReelsBot] sendMessage failed:', res.status, errText);
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    bot: 'reelbundlesbot',
    configured: Boolean(process.env.TELEGRAM_REELS_BOT_TOKEN),
  });
}

export async function POST(req: NextRequest) {
  const botToken = process.env.TELEGRAM_REELS_BOT_TOKEN;
  if (!botToken) {
    console.error('[ReelsBot] TELEGRAM_REELS_BOT_TOKEN is not set');
    return NextResponse.json({ ok: false, error: 'Bot token not configured' }, { status: 500 });
  }

  // Optional secret token verification when configured
  const expectedSecret = process.env.TELEGRAM_REELS_WEBHOOK_SECRET;
  if (expectedSecret) {
    const receivedSecret = req.headers.get('x-telegram-bot-api-secret-token');
    if (receivedSecret !== expectedSecret) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }
  }

  try {
    const update = await req.json();

    if (isDuplicateUpdate(update?.update_id)) {
      return NextResponse.json({ ok: true, duplicate: true });
    }

    const message = update?.message || update?.edited_message;
    if (message?.chat?.id) {
      const chatId = message.chat.id;
      const firstName = message.from?.first_name || '';
      const rawText = String(message.text || '').trim().toLowerCase();

      if (rawText.startsWith('/support') || rawText.startsWith('/contact') || rawText.startsWith('/help')) {
        await sendTelegramMessage(botToken, chatId, buildSupportMessage());
      } else {
        // Respond to /start, /shop, /buy, or any greeting/message with the Store & Buy buttons
        await sendTelegramMessage(botToken, chatId, buildWelcomeMessage(firstName));
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[ReelsBot] Webhook error:', error);
    return NextResponse.json({ ok: true });
  }
}
