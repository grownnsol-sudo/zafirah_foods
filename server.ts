import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import {
  type CartItem,
  type CustomerDetails,
  ORDER_EMAIL_ADDRESS,
  buildOrderEmailPayload,
  createOrderSummary,
  isValidPackWeight,
  isValidProductId,
  validateCustomerDetails,
} from './src/utils/order.ts';

const PORT = 3000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ORDERS = 20;

const ipOrderTimestamps = new Map<string, number[]>();

function isRateLimited(clientIp: string): boolean {
  const now = Date.now();
  const existing = ipOrderTimestamps.get(clientIp) ?? [];
  const recent = existing.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_ORDERS) {
    ipOrderTimestamps.set(clientIp, recent);
    return true;
  }
  recent.push(now);
  ipOrderTimestamps.set(clientIp, recent);
  return false;
}

function getEmailConfig() {
  const notifyTo = process.env.ORDER_NOTIFY_EMAIL?.trim() || ORDER_EMAIL_ADDRESS;
  const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const portRaw = Number(process.env.SMTP_PORT || '465');
  const port = Number.isFinite(portRaw) && portRaw > 0 ? portRaw : 465;
  const user = process.env.SMTP_USER?.trim() || notifyTo;
  const rawPass = process.env.SMTP_PASS?.trim() || '';
  const pass = host.includes('gmail.com') ? rawPass.replace(/\s+/g, '') : rawPass;
  return { notifyTo, host, port, user, pass, configured: Boolean(user && pass) };
}

async function sendOrderEmail(summary: ReturnType<typeof createOrderSummary>): Promise<{
  emailSent: boolean;
  emailConfigured: boolean;
}> {
  const config = getEmailConfig();
  if (!config.configured) {
    return { emailSent: false, emailConfigured: false };
  }

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: {
      user: config.user,
      pass: config.pass,
    },
  });

  const payload = buildOrderEmailPayload(summary);
  await transporter.sendMail({
    from: `"ZAFIRAH FOODS Orders" <${config.user}>`,
    to: config.notifyTo,
    subject: payload.subject,
    text: payload.text,
    html: payload.html,
  });

  return { emailSent: true, emailConfigured: true };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/orders', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many order submissions. Please wait a few minutes and try again.',
      });
      return;
    }

    const body = req.body as {
      items?: unknown;
      customer?: unknown;
    };

    if (!Array.isArray(body?.items) || body.items.length === 0 || body.items.length > 10) {
      res.status(400).json({ error: 'Please include at least one item in your order.' });
      return;
    }

    const validatedItems: CartItem[] = [];
    for (const rawItem of body.items) {
      if (!rawItem || typeof rawItem !== 'object') {
        res.status(400).json({ error: 'Invalid order item format.' });
        return;
      }
      const itemRecord = rawItem as Record<string, unknown>;
      if (!isValidProductId(itemRecord.productId) || !isValidPackWeight(itemRecord.weight)) {
        res.status(400).json({ error: 'Invalid product or pack weight selected.' });
        return;
      }
      const qty = Number(itemRecord.quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
        res.status(400).json({ error: 'Quantity must be between 1 and 20.' });
        return;
      }
      validatedItems.push({
        productId: itemRecord.productId,
        weight: itemRecord.weight,
        quantity: qty,
      });
    }

    const rawCustomer = body.customer as Record<string, unknown> | undefined;
    const customer: CustomerDetails = {
      name: typeof rawCustomer?.name === 'string' ? rawCustomer.name : '',
      phone: typeof rawCustomer?.phone === 'string' ? rawCustomer.phone : '',
      address: typeof rawCustomer?.address === 'string' ? rawCustomer.address : '',
    };

    const customerErrors = validateCustomerDetails(customer);
    if (Object.keys(customerErrors).length > 0) {
      res.status(400).json({
        error: 'Please check your name, phone number, and delivery address.',
        fieldErrors: customerErrors,
      });
      return;
    }

    const summary = createOrderSummary(validatedItems, customer);

    let emailSent = false;
    let emailConfigured = false;
    try {
      const result = await sendOrderEmail(summary);
      emailSent = result.emailSent;
      emailConfigured = result.emailConfigured;
    } catch (err) {
      console.error('Order email delivery failed:', err instanceof Error ? err.message : 'Unknown error');
    }

    res.status(201).json({
      order: {
        ...summary,
        emailSent,
      },
      emailConfigured,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('/{*splat}', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ZAFIRAH FOODS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
