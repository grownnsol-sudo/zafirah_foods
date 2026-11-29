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
  formatRs,
  isValidPackWeight,
  isValidProductId,
  validateCustomerDetails,
} from './src/utils/order.ts';

const PORT = Number(process.env.PORT) || 3000;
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
  const resendApiKey = process.env.RESEND_API_KEY?.trim() || '';
  const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const portRaw = Number(process.env.SMTP_PORT || '465');
  const port = Number.isFinite(portRaw) && portRaw > 0 ? portRaw : 465;
  const user = process.env.SMTP_USER?.trim() || notifyTo;
  const rawPass = process.env.SMTP_PASS?.trim() || '';
  const pass = host.includes('gmail.com') ? rawPass.replace(/\s+/g, '') : rawPass;
  return {
    notifyTo,
    resendApiKey,
    host,
    port,
    user,
    pass,
    smtpConfigured: Boolean(user && pass),
  };
}

async function sendViaResend(
  apiKey: string,
  to: string,
  payload: ReturnType<typeof buildOrderEmailPayload>
): Promise<boolean> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'ZAFIRAH FOODS <onboarding@resend.dev>',
        to: [to],
        subject: payload.subject,
        text: payload.text,
        html: payload.html,
      }),
    });
    return res.ok;
  } catch (err) {
    console.error(
      'Resend delivery failed:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    return false;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function sendViaSmtp(
  config: ReturnType<typeof getEmailConfig>,
  payload: ReturnType<typeof buildOrderEmailPayload>
): Promise<boolean> {
  const portsToTry = config.port === 465 ? [465, 587] : [config.port];

  for (const port of portsToTry) {
    try {
      const transporter = nodemailer.createTransport({
        host: config.host,
        port,
        secure: port === 465,
        connectionTimeout: 4500,
        greetingTimeout: 4500,
        socketTimeout: 5000,
        auth: {
          user: config.user,
          pass: config.pass,
        },
      });

      await transporter.sendMail({
        from: `"ZAFIRAH FOODS Orders" <${config.user}>`,
        to: config.notifyTo,
        subject: payload.subject,
        text: payload.text,
        html: payload.html,
      });
      return true;
    } catch (err) {
      console.error(
        `SMTP port ${port} failed:`,
        err instanceof Error ? err.message : 'Unknown error'
      );
    }
  }
  return false;
}

async function sendViaFormSubmitFallback(
  notifyTo: string,
  summary: ReturnType<typeof createOrderSummary>,
  originHeader?: string
): Promise<{ sent: boolean; activationPending: boolean }> {
  const origin =
    originHeader ||
    process.env.APP_URL?.trim() ||
    'https://ais-dev-yfagyejmtdoq6b5b5wrzxi-107958569236.asia-southeast1.run.app';

  const itemsText = summary.items
    .map((item) => `${item.name} (${item.weight}) x ${item.quantity} = ${formatRs(item.lineTotalRs)}`)
    .join(' | ');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(
      `https://formsubmit.co/ajax/${encodeURIComponent(notifyTo)}`,
      {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Origin: origin,
          Referer: `${origin}/`,
        },
        body: JSON.stringify({
          _subject: `New Order ${summary.orderNumber} — ZAFIRAH FOODS (${formatRs(summary.totalRs)})`,
          _template: 'table',
          _captcha: 'false',
          OrderNumber: summary.orderNumber,
          Items: itemsText,
          Subtotal: formatRs(summary.subtotalRs),
          DeliveryCharge: formatRs(summary.deliveryChargeRs),
          TotalPayable: formatRs(summary.totalRs),
          CustomerName: summary.customer.name,
          CustomerPhone: summary.customer.phone,
          DeliveryAddress: summary.customer.address,
        }),
      }
    );

    if (!response.ok) {
      return { sent: false, activationPending: false };
    }

    const result = (await response.json()) as {
      success?: boolean | string;
      message?: string;
    };
    const isSuccess = result.success === true || result.success === 'true';
    const messageText = String(result.message || '').toLowerCase();
    const activationPending = !isSuccess && messageText.includes('activat');
    return { sent: isSuccess, activationPending };
  } catch (err) {
    console.error(
      'Fallback email service unavailable:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    return { sent: false, activationPending: false };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function sendOrderEmail(
  summary: ReturnType<typeof createOrderSummary>,
  originHeader?: string
): Promise<{
  emailSent: boolean;
  emailConfigured: boolean;
  activationPending: boolean;
}> {
  const config = getEmailConfig();
  const payload = buildOrderEmailPayload(summary);

  if (config.resendApiKey) {
    const sent = await sendViaResend(config.resendApiKey, config.notifyTo, payload);
    return { emailSent: sent, emailConfigured: true, activationPending: false };
  }

  if (config.smtpConfigured) {
    const sent = await sendViaSmtp(config, payload);
    return { emailSent: sent, emailConfigured: true, activationPending: false };
  }

  const fallback = await sendViaFormSubmitFallback(
    config.notifyTo,
    summary,
    originHeader
  );
  return {
    emailSent: fallback.sent,
    emailConfigured: fallback.sent,
    activationPending: fallback.activationPending,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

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
    let activationPending = false;
    try {
      const originHeader =
        typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
      const result = await sendOrderEmail(summary, originHeader);
      emailSent = result.emailSent;
      emailConfigured = result.emailConfigured;
      activationPending = result.activationPending;
    } catch (err) {
      console.error(
        'Order email delivery failed:',
        err instanceof Error ? err.message : 'Unknown error'
      );
    }

    res.status(201).json({
      order: {
        ...summary,
        emailSent,
        activationPending,
      },
      emailConfigured,
    });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (res.headersSent) {
        next(err);
        return;
      }
      if (req.path.startsWith('/api/')) {
        const status =
          typeof (err as { status?: unknown })?.status === 'number'
            ? (err as { status: number }).status
            : 400;
        res.status(status >= 400 && status < 600 ? status : 500).json({
          error: 'Invalid request payload. Please check your order details and try again.',
        });
        return;
      }
      next(err);
    }
  );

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
      app.get('*', (_req, res) => {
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
