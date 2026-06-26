"use node";

import escapeHtml from "escape-html";
import { Hercules } from "@usehercules/sdk";
import { v } from "convex/values";
import { internalAction } from "./_generated/server";

const hercules = new Hercules({
  apiKey: process.env.HERCULES_API_KEY!,
  apiVersion: "2025-12-09",
});

// Shared sender — user must verify this in the Emails tab
const FROM = process.env.EMAIL_FROM ?? "noreply@afritrader.com";

function baseTemplate(content: string) {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <style>
        body { margin: 0; padding: 0; background: #f4f4f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #18181b; }
        .wrapper { max-width: 600px; margin: 32px auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e4e4e7; }
        .header { background: #c0392b; padding: 24px 32px; }
        .header h1 { margin: 0; color: #ffffff; font-size: 22px; font-weight: 700; letter-spacing: -0.3px; }
        .body { padding: 32px; }
        .body p { margin: 0 0 16px; line-height: 1.6; color: #3f3f46; font-size: 15px; }
        .body h2 { margin: 0 0 12px; font-size: 18px; color: #18181b; }
        table.items { width: 100%; border-collapse: collapse; margin: 16px 0; }
        table.items th { text-align: left; font-size: 12px; text-transform: uppercase; color: #71717a; border-bottom: 1px solid #e4e4e7; padding: 8px 4px; }
        table.items td { padding: 10px 4px; border-bottom: 1px solid #f4f4f5; font-size: 14px; }
        .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; background: #fef3c7; color: #92400e; }
        .badge.shipped { background: #ede9fe; color: #4c1d95; }
        .badge.delivered { background: #d1fae5; color: #065f46; }
        .badge.confirmed { background: #dbeafe; color: #1e40af; }
        .badge.cancelled { background: #fee2e2; color: #991b1b; }
        .badge.processing { background: #f3e8ff; color: #6b21a8; }
        .total-row td { font-weight: 700; font-size: 15px; border-top: 2px solid #e4e4e7; padding-top: 12px; }
        .footer { padding: 20px 32px; background: #fafafa; border-top: 1px solid #e4e4e7; font-size: 12px; color: #a1a1aa; text-align: center; }
        .cta { display: inline-block; margin-top: 8px; padding: 12px 24px; background: #c0392b; color: #ffffff; border-radius: 8px; font-weight: 600; text-decoration: none; font-size: 14px; }
      </style>
    </head>
    <body>
      <div class="wrapper">
        <div class="header"><h1>Afritrader</h1></div>
        <div class="body">${content}</div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} Afritrader. All rights reserved.<br/>
          Africa's B2B &amp; B2C Wholesale Marketplace
        </div>
      </div>
    </body>
    </html>
  `;
}

type OrderItem = {
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
};

function itemsTable(items: OrderItem[]) {
  const rows = items
    .map(
      (i) => `
      <tr>
        <td>${escapeHtml(i.productName)}</td>
        <td style="text-align:center">${i.quantity}</td>
        <td style="text-align:right">$${i.unitPrice.toFixed(2)}</td>
        <td style="text-align:right">$${i.subtotal.toFixed(2)}</td>
      </tr>
    `,
    )
    .join("");
  return `
    <table class="items">
      <thead>
        <tr>
          <th>Product</th>
          <th style="text-align:center">Qty</th>
          <th style="text-align:right">Unit Price</th>
          <th style="text-align:right">Subtotal</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  `;
}

// --- Order placed: email to buyer ---
export const sendOrderConfirmationToBuyer = internalAction({
  args: {
    buyerEmail: v.string(),
    buyerName: v.optional(v.string()),
    orderNumber: v.string(),
    items: v.array(
      v.object({
        productName: v.string(),
        quantity: v.number(),
        unitPrice: v.number(),
        subtotal: v.number(),
      }),
    ),
    subtotal: v.number(),
    tax: v.number(),
    total: v.number(),
    vendorName: v.string(),
    shippingAddress: v.object({
      name: v.string(),
      line1: v.string(),
      line2: v.optional(v.string()),
      city: v.string(),
      state: v.string(),
      zip: v.string(),
      country: v.string(),
    }),
  },
  handler: async (_ctx, args) => {
    const name = args.buyerName ?? "Valued Customer";
    const addr = args.shippingAddress;
    const addrLine = [addr.line1, addr.line2, addr.city, addr.state, addr.zip, addr.country]
      .filter(Boolean)
      .join(", ");

    const html = baseTemplate(`
      <h2>Order Confirmed! 🎉</h2>
      <p>Hi ${escapeHtml(name)}, thank you for your order. We've received it and the vendor will begin processing it shortly.</p>
      <p><strong>Order:</strong> #${escapeHtml(args.orderNumber)}</p>
      <p><strong>Vendor:</strong> ${escapeHtml(args.vendorName)}</p>
      ${itemsTable(args.items)}
      <table class="items">
        <tbody>
          <tr><td>Subtotal</td><td style="text-align:right">$${args.subtotal.toFixed(2)}</td></tr>
          <tr><td>Tax (10%)</td><td style="text-align:right">$${args.tax.toFixed(2)}</td></tr>
          <tr class="total-row"><td>Total</td><td style="text-align:right">$${args.total.toFixed(2)}</td></tr>
        </tbody>
      </table>
      <p><strong>Shipping to:</strong> ${escapeHtml(addrLine)}</p>
      <p>You can track your order status at any time in your account.</p>
    `);

    await hercules.email.send({
      from: FROM,
      to: args.buyerEmail,
      subject: `Order Confirmed – #${args.orderNumber}`,
      html,
    });
  },
});

// --- Order placed: email to vendor ---
export const sendNewOrderToVendor = internalAction({
  args: {
    vendorEmail: v.string(),
    vendorName: v.string(),
    orderNumber: v.string(),
    buyerName: v.optional(v.string()),
    items: v.array(
      v.object({
        productName: v.string(),
        quantity: v.number(),
        unitPrice: v.number(),
        subtotal: v.number(),
      }),
    ),
    total: v.number(),
  },
  handler: async (_ctx, args) => {
    const html = baseTemplate(`
      <h2>New Order Received</h2>
      <p>Hi ${escapeHtml(args.vendorName)}, you have a new order waiting for your attention.</p>
      <p><strong>Order:</strong> #${escapeHtml(args.orderNumber)}</p>
      <p><strong>Customer:</strong> ${escapeHtml(args.buyerName ?? "Unknown")}</p>
      ${itemsTable(args.items)}
      <p><strong>Order Total: $${args.total.toFixed(2)}</strong></p>
      <p>Please log into your vendor dashboard to confirm and process this order.</p>
    `);

    await hercules.email.send({
      from: FROM,
      to: args.vendorEmail,
      subject: `New Order #${args.orderNumber} – Action Required`,
      html,
    });
  },
});

// --- Order status changed: email to buyer ---
export const sendOrderStatusUpdateToBuyer = internalAction({
  args: {
    buyerEmail: v.string(),
    buyerName: v.optional(v.string()),
    orderNumber: v.string(),
    status: v.string(),
    trackingNumber: v.optional(v.string()),
  },
  handler: async (_ctx, args) => {
    const statusMessages: Record<string, string> = {
      confirmed: "Your order has been <strong>confirmed</strong> by the vendor and will be processed soon.",
      processing: "Your order is now being <strong>processed</strong> and prepared for shipment.",
      shipped: "Great news — your order has been <strong>shipped</strong>!",
      delivered: "Your order has been <strong>delivered</strong>. We hope you love it!",
      cancelled: "Your order has been <strong>cancelled</strong>. If you have questions, please contact us.",
    };

    const message = statusMessages[args.status] ?? `Your order status has been updated to <strong>${escapeHtml(args.status)}</strong>.`;
    const name = args.buyerName ?? "Valued Customer";
    const statusLabel = args.status.charAt(0).toUpperCase() + args.status.slice(1);

    const html = baseTemplate(`
      <h2>Order Update: <span class="badge ${escapeHtml(args.status)}">${escapeHtml(statusLabel)}</span></h2>
      <p>Hi ${escapeHtml(name)},</p>
      <p>${message}</p>
      <p><strong>Order:</strong> #${escapeHtml(args.orderNumber)}</p>
      ${
        args.trackingNumber
          ? `<p><strong>Tracking Number:</strong> ${escapeHtml(args.trackingNumber)}</p>`
          : ""
      }
      <p>Log into your account to view full order details.</p>
    `);

    await hercules.email.send({
      from: FROM,
      to: args.buyerEmail,
      subject: `Order #${args.orderNumber} – ${statusLabel}`,
      html,
    });
  },
});
