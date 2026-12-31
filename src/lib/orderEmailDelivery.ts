/**
 * Automated Customer Order Delivery Email Service for VaultZet.
 * Dispatches an ultra-premium, responsive email with direct Google Drive
 * download buttons and a secure Order Success Page receipt link
 * immediately upon verified payment.
 */

import nodemailer from 'nodemailer';
import { generateOrderToken } from '@/lib/orderToken';
import { is3dTechExplainerIdentifier } from '@/data/bundles';
import {
  buildSignedSkillDownloadUrl,
  classifyOrderItemFiles,
  extractSkillFileId,
  isDirectSkillDownloadUrl,
  pickPrimaryDeliveryUrl,
  sortFilesDirectSkillFirst,
} from '@/lib/skillFileUrl';

export interface OrderEmailDeliveryItem {
  id?: string;
  slug?: string;
  title: string;
  price?: number;
  license?: string;
  format?: string;
  googleDriveLink?: string;
  isDirectDownload?: boolean;
  files?: Array<{ name: string; file_url: string }>;
}

export interface OrderEmailDeliveryParams {
  orderId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  totalAmount: number;
  items: OrderEmailDeliveryItem[];
  orderSuccessUrl?: string;
  forceResend?: boolean;
  templateOverrides?: {
    deliverySubject?: string;
    deliveryHeadline?: string;
    deliveryIntro?: string;
    deliveryFooter?: string;
  };
}

export interface EmailDeliveryResult {
  success: boolean;
  provider?: string;
  messageId?: string;
  error?: string;
  skipped?: boolean;
}

/**
 * Builds an ultra-sleek, creator-grade HTML email with buttons for both
 * Google Drive download and the live Order Success receipt page.
 */
export function generateOrderEmailHtml(params: OrderEmailDeliveryParams): string {
  const { orderId, customerName, customerEmail, totalAmount } = params;
  const firstName = customerName?.trim().split(/\s+/)[0] || 'Creator';
  const formattedAmount = `₹${Number(totalAmount || 0).toFixed(2)}`;

  // Construct secure order success URL with token
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');
  const orderToken = generateOrderToken(orderId);
  const orderSuccessUrl =
    params.orderSuccessUrl ||
    `${siteUrl}/order-success?orderId=${encodeURIComponent(orderId)}&token=${encodeURIComponent(orderToken)}`;

  const signDirectUrl = (url?: string): string => {
    const clean = String(url || '').trim();
    const fid = extractSkillFileId(clean);
    if (!fid) return clean;
    return buildSignedSkillDownloadUrl({ fileId: fid, orderId, token: orderToken, siteUrl });
  };

  const items = (params.items || []).map((it) => {
    const signedFilesRaw = Array.isArray(it.files)
      ? it.files.map((f) => ({ ...f, file_url: signDirectUrl(f.file_url) }))
      : [];
    const signedFiles = sortFilesDirectSkillFirst(signedFilesRaw);
    const signedPrimaryFallback = signDirectUrl(it.googleDriveLink);
    const signedPrimary = pickPrimaryDeliveryUrl(signedFiles, signedPrimaryFallback);
    const directFlag =
      Boolean(it.isDirectDownload) ||
      isDirectSkillDownloadUrl(signedPrimary) ||
      signedFiles.some((f) => isDirectSkillDownloadUrl(f.file_url));
    const classified = classifyOrderItemFiles({
      title: it.title,
      googleDriveLink: signedPrimary,
      files: signedFiles,
    });
    return {
      ...it,
      googleDriveLink:
        classified.primarySkillFile?.file_url ||
        classified.otherFiles[0]?.file_url ||
        signedPrimary,
      files: signedFiles,
      isDirectDownload: directFlag,
      classified,
    };
  });

  const isSkillOrder = items.some(
    (it) =>
      it.isDirectDownload ||
      it.classified.hasDirectSkillFile ||
      is3dTechExplainerIdentifier(it.id) ||
      is3dTechExplainerIdentifier(it.slug) ||
      /3d tech explainer|skill file|explainer video skill/i.test(`${it.title || ''} ${it.format || ''}`)
  );

  // Determine top primary download/drive link (strictly skill file first, NEVER tutorial link)
  const primarySkillItem = items.find((it) => Boolean(it.classified.primarySkillFile));
  const primaryTutorialItem = items.find((it) => Boolean(it.classified.primaryTutorialFile));
  const primaryDriveUrl =
    primarySkillItem?.classified.primarySkillFile?.file_url ||
    items[0]?.classified.otherFiles[0]?.file_url ||
    items[0]?.googleDriveLink ||
    items[0]?.files?.[0]?.file_url ||
    orderSuccessUrl;
  const primaryTutorialUrl = primaryTutorialItem?.classified.primaryTutorialFile?.file_url || '';

  const itemsHtml = items
    .map((item, idx) => {
      const classified = item.classified;
      const itemSkillUrl =
        classified.primarySkillFile?.file_url ||
        classified.otherFiles[0]?.file_url ||
        item.googleDriveLink ||
        primaryDriveUrl;
      const itemTutorialUrl = classified.primaryTutorialFile?.file_url || '';
      const itemIsSkill =
        Boolean(item.isDirectDownload) ||
        classified.hasDirectSkillFile ||
        is3dTechExplainerIdentifier(item.id) ||
        is3dTechExplainerIdentifier(item.slug) ||
        /3d tech explainer|skill file|explainer video skill/i.test(`${item.title || ''} ${item.format || ''}`);

      const extraSkillFiles = classified.skillFiles.slice(1);
      const extraTutorialFiles = classified.tutorialFiles.slice(1);
      const nonSkillMultiFiles = !itemIsSkill && classified.otherFiles.length > 1 ? classified.otherFiles : [];
      const extraFilesToRender: Array<{ label: string; url: string; kind: 'skill' | 'tutorial' | 'drive' }> = [
        ...extraSkillFiles.map((f) => ({ label: f.name, url: f.file_url, kind: 'skill' as const })),
        ...extraTutorialFiles.map((f) => ({ label: f.name, url: f.file_url, kind: 'tutorial' as const })),
        ...nonSkillMultiFiles.map((f) => ({ label: f.name, url: f.file_url, kind: 'drive' as const })),
      ];

      let bonusHtml = '';
      if (extraFilesToRender.length > 0) {
        bonusHtml = `
          <div style="margin-top: 16px; padding: 14px 16px; background-color: #0b1120; border: 1px dashed #334155; border-radius: 8px;">
            <p style="margin: 0 0 10px 0; font-size: 12px; font-weight: 700; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.5px;">
              ${itemIsSkill ? `📦 Additional Included Links (${extraFilesToRender.length}):` : `🎁 Included Bonuses & Sub-Folders (${extraFilesToRender.length} Folders):`}
            </p>
            ${extraFilesToRender
              .map(
                (f, fIdx) => `
              <div style="margin-bottom: 8px; padding-bottom: 6px; ${fIdx < extraFilesToRender.length - 1 ? 'border-bottom: 1px solid #1e293b;' : ''}">
                <a href="${f.url}" target="_blank" style="color: #f1f5f9; text-decoration: none; font-size: 13px; font-weight: 600; display: inline-block;">
                  ${f.kind === 'skill' ? '⬇️' : f.kind === 'tutorial' ? '📖' : '📁'} ${f.label} &rarr;
                </a>
                <div style="font-size: 11px; color: #64748b; margin-top: 2px;">
                  <a href="${f.url}" target="_blank" style="color: #38bdf8; text-decoration: underline;">${f.kind === 'skill' ? 'Direct Skill Download' : f.kind === 'tutorial' ? 'Open Setup Guide (PDF)' : 'Open Drive Link'}</a>
                </div>
              </div>`
              )
              .join('')}
          </div>`;
      }

      const tutorialBtnHtml = itemTutorialUrl
        ? `
                <tr>
                  <td align="center" style="padding-bottom: 10px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td align="center" style="border-radius: 8px; background: linear-gradient(135deg, #4f46e5 0%, #4338ca 100%); box-shadow: 0 4px 12px rgba(79, 70, 229, 0.35);">
                          <a href="${itemTutorialUrl}" target="_blank" style="display: block; width: 100%; box-sizing: border-box; font-size: 14px; font-weight: 700; color: #ffffff; text-decoration: none; padding: 13px 20px; border-radius: 8px; text-align: center;">
                            📖 Open Setup Guide (PDF) &rarr;
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>`
        : '';

      return `
        <!-- Product Item Card ${idx + 1} -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #131c31; border: 1px solid #1e293b; border-radius: 14px; margin-bottom: 20px; overflow: hidden;">
          <tr>
            <td style="padding: 22px 20px;">
              <div style="display: inline-block; background-color: #1e293b; color: #f43f5e; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; padding: 4px 10px; border-radius: 6px; margin-bottom: 10px;">
                ${itemIsSkill ? `AI SKILL FILE #${idx + 1}` : `BUNDLE #${idx + 1}`}
              </div>
              <h3 style="margin: 0 0 8px 0; font-size: 17px; font-weight: 700; color: #ffffff; line-height: 1.4;">
                ${item.title}
              </h3>
              <p style="margin: 0 0 16px 0; font-size: 12px; color: #94a3b8; line-height: 1.5;">
                ${
                  itemIsSkill
                    ? '<span style="color: #10b981; font-weight: 600;">✓ Claude, ChatGPT &amp; Antigravity</span> &bull; <span style="color: #38bdf8; font-weight: 600;">✓ Full HD 60 FPS Output</span> &bull; <span style="color: #fbbf24; font-weight: 700;">⚠️ Do NOT Extract After Download</span>'
                    : '<span style="color: #10b981; font-weight: 600;">✓ Full HD 1080p</span> &bull; <span style="color: #38bdf8; font-weight: 600;">✓ No Watermark</span> &bull; <span style="color: #fbbf24; font-weight: 600;">✓ Lifetime Access</span> &bull; <span style="color: #cbd5e1;">Personal & Commercial Rights</span>'
                }
              </p>

              <!-- Separate Action Buttons for This Product -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top: 14px;">
                <tr>
                  <td align="center" style="padding-bottom: 10px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td align="center" style="border-radius: 8px; background: linear-gradient(135deg, #e11d48 0%, #be123c 100%); box-shadow: 0 4px 12px rgba(225, 29, 72, 0.35);">
                          <a href="${itemSkillUrl}" target="_blank" style="display: block; width: 100%; box-sizing: border-box; font-size: 14px; font-weight: 700; color: #ffffff; text-decoration: none; padding: 13px 20px; border-radius: 8px; text-align: center;">
                            ${itemIsSkill ? '⬇️ Download Skill File Now (Do Not Extract) &rarr;' : '⚡ Open Google Drive Folder &rarr;'}
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                ${tutorialBtnHtml}
                <tr>
                  <td align="center">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td align="center" style="border-radius: 8px; background-color: #0f172a; border: 1px solid #38bdf8;">
                          <a href="${orderSuccessUrl}" target="_blank" style="display: block; width: 100%; box-sizing: border-box; font-size: 13px; font-weight: 600; color: #38bdf8; text-decoration: none; padding: 11px 20px; border-radius: 8px; text-align: center;">
                            🌐 View on VaultZet Success Page &rarr;
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Fallback Direct URL -->
              <p style="margin: 12px 0 0 0; font-size: 11px; color: #64748b; word-break: break-all; text-align: center;">
                ${itemIsSkill ? 'Direct Skill Download Link:' : 'Direct Drive URL:'} <a href="${itemSkillUrl}" target="_blank" style="color: #64748b; text-decoration: underline;">${itemSkillUrl}</a>
              </p>
              ${
                itemTutorialUrl
                  ? `<p style="margin: 6px 0 0 0; font-size: 11px; color: #818cf8; word-break: break-all; text-align: center;">
                Setup Guide (PDF) Link: <a href="${itemTutorialUrl}" target="_blank" style="color: #818cf8; text-decoration: underline;">${itemTutorialUrl}</a>
              </p>`
                  : ''
              }

              ${bonusHtml}
            </td>
          </tr>
        </table>
      `;
    })
    .join('');

  const topHeadline = isSkillOrder
    ? 'Download Ready! ⚠️ Do NOT Extract File After Download'
    : params.templateOverrides?.deliveryHeadline || 'Payment Confirmed! 🎉';

  const topSubline = isSkillOrder
    ? 'IMPORTANT: Download ke baad skill file ko EXTRACT / UNZIP mat karein — seedha Claude, ChatGPT ya Antigravity mein use karein.'
    : 'Your lifetime Google Drive download links and receipt are ready.';

  const skillWarningBannerHtml = isSkillOrder
    ? `
              <!-- CRITICAL DO NOT EXTRACT WARNING BANNER -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #451a03; border: 2px solid #f59e0b; border-radius: 14px; margin-bottom: 22px; overflow: hidden;">
                <tr>
                  <td style="padding: 16px 18px; text-align: left;">
                    <div style="font-size: 13px; font-weight: 900; color: #fde047; text-transform: uppercase; letter-spacing: 0.4px; margin-bottom: 6px;">
                      ⚠️ IMPORTANT: DOWNLOAD KE BAAD FILE KO EXTRACT NA KAREIN!
                    </div>
                    <p style="margin: 0; font-size: 13px; line-height: 1.55; color: #fef3c7;">
                      <strong>DO NOT extract or unzip</strong> the downloaded skill file. Keep the file exactly as downloaded and upload/import it directly into <strong>Claude, ChatGPT, or Antigravity</strong>.
                    </p>
                  </td>
                </tr>
              </table>`
    : '';

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your VaultZet Order #${orderId} - Downloads & Receipt</title>
</head>
<body style="margin: 0; padding: 0; background-color: #060913; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f8fafc; -webkit-font-smoothing: antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #060913; padding: 25px 12px;">
    <tr>
      <td align="center">
        <!-- Main Email Container -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 620px; background-color: #0c1222; border: 1px solid #1e293b; border-radius: 18px; overflow: hidden; box-shadow: 0 15px 40px rgba(0, 0, 0, 0.65);">
          
          <!-- Top Cyber Brand Banner -->
          <tr>
            <td style="background: linear-gradient(135deg, #1e1b4b 0%, #0f172a 50%, #1e1b4b 100%); padding: 36px 24px; text-align: center; border-bottom: 1px solid #1e293b; position: relative;">
              <div style="display: inline-block; background-color: rgba(225, 29, 72, 0.15); border: 1px solid rgba(225, 29, 72, 0.4); padding: 5px 14px; border-radius: 999px; margin-bottom: 12px;">
                <span style="font-size: 12px; font-weight: 800; color: #fb7185; letter-spacing: 1px;">
                  ⚡ VAULTZET STORE
                </span>
              </div>
              <h1 style="margin: 0; font-size: 25px; font-weight: 900; color: #ffffff; letter-spacing: -0.5px; line-height: 1.25;">
                ${topHeadline}
              </h1>
              <p style="margin: 8px 0 0 0; font-size: 14px; color: ${isSkillOrder ? '#fde68a' : '#94a3b8'}; font-weight: ${isSkillOrder ? '700' : '500'};">
                ${topSubline}
              </p>
            </td>
          </tr>

          <!-- Main Body Padding -->
          <tr>
            <td style="padding: 28px 22px;">
              ${skillWarningBannerHtml}

              <!-- Greeting -->
              <p style="margin: 0 0 16px 0; font-size: 16px; font-weight: 600; color: #f8fafc;">
                Hi ${firstName},
              </p>
              <p style="margin: 0 0 22px 0; font-size: 14px; line-height: 1.6; color: #cbd5e1;">
                ${
                  isSkillOrder
                    ? 'Thank you for your purchase from <strong>VaultZet</strong>! Your payment is verified and your <strong>3D Tech Explainer Skill</strong> is ready for direct download below. <strong>Remember: DO NOT extract or unzip the downloaded file</strong> — upload it directly into Claude, ChatGPT, or Antigravity.'
                    : params.templateOverrides?.deliveryIntro || 'Thank you for your purchase from <strong>VaultZet</strong>! Your transaction was completed successfully via Cashfree. You now have unlimited lifetime access to all reels and bonus files in your order.'
                }
              </p>

              <!-- Order Summary & Live Status Box -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background: linear-gradient(145deg, #131c31 0%, #0f172a 100%); border: 1px solid #1e293b; border-radius: 14px; margin-bottom: 24px; overflow: hidden;">
                <tr>
                  <td style="padding: 18px 20px;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td align="left">
                          <span style="font-size: 12px; color: #94a3b8; text-transform: uppercase; font-weight: 600; letter-spacing: 0.5px;">Order ID</span>
                          <div style="font-size: 15px; font-weight: 800; color: #ffffff; font-family: monospace; margin-top: 2px;">
                            #${orderId}
                          </div>
                        </td>
                        <td align="right">
                          <span style="display: inline-block; background-color: #052e16; border: 1px solid #15803d; color: #4ade80; font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 6px;">
                            PAID (${formattedAmount}) ✅
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td colspan="2" style="padding-top: 12px; margin-top: 12px; border-top: 1px solid #1e293b;">
                          <div style="font-size: 12px; color: #94a3b8;">
                            Customer: <strong style="color: #cbd5e1;">${customerName}</strong> (${customerEmail})
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- MASTER QUICK ACCESS BUTTONS (Top of Email) -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #111a2e; border: 1px solid #223554; border-radius: 14px; padding: 18px; margin-bottom: 28px;">
                <tr>
                  <td>
                    <p style="margin: 0 0 12px 0; font-size: 13px; font-weight: 700; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.5px; text-align: center;">
                      ⚡ Quick 1-Click Access Buttons:
                    </p>

                    <!-- Button 1: Primary Download / Google Drive Link -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 10px;">
                      <tr>
                        <td align="center" style="border-radius: 10px; background: linear-gradient(135deg, #e11d48 0%, #be123c 100%); box-shadow: 0 6px 18px rgba(225, 29, 72, 0.45);">
                          <a href="${primaryDriveUrl}" target="_blank" style="display: block; width: 100%; box-sizing: border-box; font-size: 15px; font-weight: 800; color: #ffffff; text-decoration: none; padding: 14px 22px; border-radius: 10px; text-align: center; letter-spacing: 0.2px;">
                            ${isSkillOrder ? '⬇️ DOWNLOAD SKILL FILE NOW (DO NOT EXTRACT) &rarr;' : '⚡ ACCESS GOOGLE DRIVE DOWNLOADS &rarr;'}
                          </a>
                        </td>
                      </tr>
                    </table>

                    ${
                      primaryTutorialUrl
                        ? `<!-- Separate Button: Setup Guide (PDF) -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 10px;">
                      <tr>
                        <td align="center" style="border-radius: 10px; background: linear-gradient(135deg, #4f46e5 0%, #4338ca 100%); box-shadow: 0 6px 18px rgba(79, 70, 229, 0.4);">
                          <a href="${primaryTutorialUrl}" target="_blank" style="display: block; width: 100%; box-sizing: border-box; font-size: 14px; font-weight: 800; color: #ffffff; text-decoration: none; padding: 13px 22px; border-radius: 10px; text-align: center; letter-spacing: 0.2px;">
                            📖 OPEN SETUP GUIDE (PDF) &rarr;
                          </a>
                        </td>
                      </tr>
                    </table>`
                        : ''
                    }

                    <!-- Button 2: Order Success Page Link -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td align="center" style="border-radius: 10px; background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); border: 1px solid #38bdf8;">
                          <a href="${orderSuccessUrl}" target="_blank" style="display: block; width: 100%; box-sizing: border-box; font-size: 14px; font-weight: 700; color: #38bdf8; text-decoration: none; padding: 12px 22px; border-radius: 10px; text-align: center;">
                            🌐 VIEW ORDER SUCCESS PAGE & RECEIPT &rarr;
                          </a>
                        </td>
                      </tr>
                    </table>

                    <p style="margin: 10px 0 0 0; font-size: 11px; color: #64748b; text-align: center;">
                      Keep this email bookmarked for lifetime re-downloads anytime.
                    </p>
                  </td>
                </tr>
              </table>

              <!-- Purchased Items Section -->
              <h2 style="margin: 0 0 16px 0; font-size: 16px; font-weight: 800; color: #ffffff; text-transform: uppercase; letter-spacing: 0.5px;">
                ${isSkillOrder ? `📦 Your Purchased AI Skill (${items.length}):` : `📦 Your Purchased Bundles (${items.length}):`}
              </h2>
              ${itemsHtml}

              <!-- Quick Start Instructions -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0b1120; border: 1px solid #1e3a8a; border-radius: 12px; margin-top: 10px; margin-bottom: 24px; overflow: hidden;">
                <tr>
                  <td style="padding: 20px;">
                    <h4 style="margin: 0 0 12px 0; font-size: 14px; font-weight: 800; color: #60a5fa; text-transform: uppercase; letter-spacing: 0.5px;">
                      ${isSkillOrder ? '💡 How to Use Your Skill File (Read Carefully):' : '💡 Quick Start Guide for Creators:'}
                    </h4>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      ${
                        isSkillOrder
                          ? `
                      <tr>
                        <td style="padding-bottom: 8px; font-size: 13px; line-height: 1.5; color: #cbd5e1;">
                          <strong style="color: #ffffff;">1. Download Your Skill File:</strong> Click the <em>"Download Skill File Now"</em> button above to save the file directly to your PC or mobile.
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-bottom: 8px; font-size: 13px; line-height: 1.5; color: #fde68a;">
                          <strong style="color: #fde047;">2. ⚠️ DO NOT Extract / Unzip:</strong> Download ke baad is file ko <strong>extract/unzip bilkul mat karein</strong>. Keep the downloaded file intact as-is.
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-bottom: 8px; font-size: 13px; line-height: 1.5; color: #cbd5e1;">
                          <strong style="color: #ffffff;">3. Upload to Claude, ChatGPT or Antigravity:</strong> Import the downloaded file directly into Claude, ChatGPT, or Antigravity.
                        </td>
                      </tr>
                      <tr>
                        <td style="font-size: 13px; line-height: 1.5; color: #cbd5e1;">
                          <strong style="color: #ffffff;">4. Type a Topic &amp; Create:</strong> Type any topic and get your Full HD 60 FPS 3D explainer Short ready to post &amp; monetize!
                        </td>
                      </tr>`
                          : `
                      <tr>
                        <td style="padding-bottom: 8px; font-size: 13px; line-height: 1.5; color: #cbd5e1;">
                          <strong style="color: #ffffff;">1. Open the Drive Folder:</strong> Click the <em>"Open Google Drive Folder"</em> button above.
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-bottom: 8px; font-size: 13px; line-height: 1.5; color: #cbd5e1;">
                          <strong style="color: #ffffff;">2. Save Shortcut:</strong> In Google Drive, click the 3 dots &bull;&bull;&bull; and select <em>"Add shortcut to Drive"</em> so you never lose the files.
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-bottom: 8px; font-size: 13px; line-height: 1.5; color: #cbd5e1;">
                          <strong style="color: #ffffff;">3. Edit & Customize:</strong> Import into CapCut, Premiere Pro, InShot, or VN Editor. Add your own captions, logo, or voiceover if desired.
                        </td>
                      </tr>
                      <tr>
                        <td style="font-size: 13px; line-height: 1.5; color: #cbd5e1;">
                          <strong style="color: #ffffff;">4. Post & Grow:</strong> Upload directly to Instagram Reels, YouTube Shorts, and Facebook Reels for viral reach!
                        </td>
                      </tr>`
                      }
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Support & Guarantee Section -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top: 1px solid #1e293b; padding-top: 24px; text-align: center;">
                <tr>
                  <td>
                    <p style="margin: 0 0 6px 0; font-size: 13px; font-weight: 700; color: #f1f5f9;">
                      Need any assistance with your bundle?
                    </p>
                    <p style="margin: 0 0 16px 0; font-size: 13px; color: #94a3b8; line-height: 1.5;">
                      Our team is here 24/7 to ensure you get full value from your purchase.
                    </p>
                    <table role="presentation" cellspacing="0" cellpadding="0" align="center">
                      <tr>
                        <td style="background-color: #1e293b; border-radius: 8px; padding: 8px 16px;">
                          <a href="mailto:support@vaultzet.shop" style="color: #38bdf8; text-decoration: none; font-size: 13px; font-weight: 600;">
                            ✉️ support@vaultzet.shop
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #070b14; padding: 22px 20px; text-align: center; border-top: 1px solid #1e293b;">
              <p style="margin: 0 0 6px 0; font-size: 12px; color: #64748b;">
                &copy; ${new Date().getFullYear()} VaultZet Store (<a href="${siteUrl}" target="_blank" style="color: #64748b; text-decoration: underline;">vaultzet.shop</a>). All rights reserved.
              </p>
              <p style="margin: 0; font-size: 11px; color: #475569;">
                🔒 256-Bit SSL Encrypted & Verified Digital Delivery &bull; Authorized License
              </p>
            </td>
          </tr>

        </table>
        <!-- /Main Container -->
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

export async function cancelScheduledResendEmail(emailId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  const cleanId = String(emailId || '').trim();
  if (!cleanId) return { success: false, error: 'Missing Resend email ID' };

  const resendApiKey = (
    process.env.RESEND_API_KEY ||
    process.env.EMAIL_API_KEY ||
    ''
  ).trim();
  if (!resendApiKey) {
    return { success: false, error: 'RESEND_API_KEY missing' };
  }

  try {
    const res = await fetch(`https://api.resend.com/emails/${encodeURIComponent(cleanId)}/cancel`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
    });
    if (res.ok) {
      console.log(`[Resend Cancel] Canceled scheduled email: ${cleanId}`);
      return { success: true };
    }
    const errData = await res.json().catch(() => ({}));
    return {
      success: false,
      error: errData?.message || errData?.error?.message || `HTTP ${res.status}`,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Cancel request failed' };
  }
}

export interface HostingerSmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  backupUsers: string[];
  pass: string;
  from: string;
  replyTo: string;
}

const RATE_LIMIT_COOLDOWN_MS = 60 * 60 * 1000;
const rateLimitedSenders = new Map<string, number>();

export function getHostingerSmtpConfig(): HostingerSmtpConfig | null {
  const pass = (
    process.env.SMTP_PASS ||
    process.env.HOSTINGER_SMTP_PASS ||
    process.env.EMAIL_SMTP_PASS ||
    process.env.HOSTINGER_MAIL_PASSWORD ||
    ''
  ).trim();
  if (!pass) return null;

  const user = (
    process.env.SMTP_USER ||
    process.env.HOSTINGER_SMTP_USER ||
    process.env.EMAIL_SMTP_USER ||
    'orders@vaultzet.shop'
  ).trim();

  const rawBackups = (
    process.env.SMTP_BACKUP_USERS ||
    process.env.SMTP_FALLBACK_USERS ||
    ''
  ).trim();

  const backupUsers = rawBackups
    .split(',')
    .map((u) => u.trim())
    .filter((u) => u.includes('@') && u.toLowerCase() !== user.toLowerCase());

  const host = (
    process.env.SMTP_HOST ||
    process.env.HOSTINGER_SMTP_HOST ||
    process.env.EMAIL_SMTP_HOST ||
    'smtp.hostinger.com'
  ).trim();
  const rawPort = Number(process.env.SMTP_PORT || process.env.HOSTINGER_SMTP_PORT || 465);
  const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 465;

  const configuredFrom = (
    process.env.SMTP_FROM_EMAIL ||
    process.env.EMAIL_FROM ||
    process.env.RESEND_FROM_EMAIL ||
    ''
  ).trim();
  // Hostinger SMTP rejects From addresses that don't match the authenticated mailbox
  const from =
    configuredFrom && configuredFrom.toLowerCase().includes(user.toLowerCase())
      ? configuredFrom
      : `VaultZet <${user}>`;
  const replyTo = (process.env.SMTP_REPLY_TO || user).trim();

  return {
    host,
    port,
    secure: port === 465,
    user,
    backupUsers,
    pass,
    from,
    replyTo,
  };
}

export function isSmtpPrimaryEmail(): boolean {
  return (
    Boolean(getHostingerSmtpConfig()) &&
    (process.env.EMAIL_PROVIDER || '').trim().toLowerCase() !== 'resend'
  );
}

export function getConfiguredEmailSummary(): {
  ready: boolean;
  smtpConfigured: boolean;
  resendConfigured: boolean;
  provider: 'hostinger_smtp' | 'resend' | 'brevo' | 'none';
  fromEmail: string;
} {
  const smtp = getHostingerSmtpConfig();
  const resendConfigured = Boolean(
    (process.env.RESEND_API_KEY || process.env.EMAIL_API_KEY || '').trim()
  );
  const brevoConfigured = Boolean((process.env.BREVO_API_KEY || '').trim());
  const preferSmtp = isSmtpPrimaryEmail();

  if (preferSmtp && smtp) {
    return {
      ready: true,
      smtpConfigured: true,
      resendConfigured,
      provider: 'hostinger_smtp',
      fromEmail: smtp.from,
    };
  }
  if (resendConfigured) {
    return {
      ready: true,
      smtpConfigured: Boolean(smtp),
      resendConfigured: true,
      provider: 'resend',
      fromEmail: (
        process.env.RESEND_FROM_EMAIL ||
        process.env.EMAIL_FROM ||
        'VaultZet <orders@vaultzet.shop>'
      ).trim(),
    };
  }
  if (smtp) {
    return {
      ready: true,
      smtpConfigured: true,
      resendConfigured: false,
      provider: 'hostinger_smtp',
      fromEmail: smtp.from,
    };
  }
  if (brevoConfigured) {
    return {
      ready: true,
      smtpConfigured: false,
      resendConfigured: false,
      provider: 'brevo',
      fromEmail: (process.env.BREVO_SENDER_EMAIL || 'support@vaultzet.shop').trim(),
    };
  }
  return {
    ready: false,
    smtpConfigured: false,
    resendConfigured: false,
    provider: 'none',
    fromEmail: 'VaultZet <orders@vaultzet.shop>',
  };
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, '$2 ($1)')
    .replace(/<(br|\/p|\/div|\/tr|\/li|\/h[1-6])[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&rarr;/gi, '->')
    .replace(/&bull;/gi, '•')
    .replace(/&copy;/gi, '(c)')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function isRateLimitOrQuotaSmtpError(errMsg: string): boolean {
  const lower = errMsg.toLowerCase();
  if (
    lower.includes('5.1.1') ||
    lower.includes('unknown user') ||
    lower.includes('no such user') ||
    lower.includes('does not exist') ||
    lower.includes('invalid recipient') ||
    lower.includes('recipient address rejected')
  ) {
    return false;
  }
  return (
    lower.includes('limit') ||
    lower.includes('quota') ||
    lower.includes('too many') ||
    lower.includes('exceeded') ||
    lower.includes('ratelimit') ||
    /\b(421|450|451|452)\b/.test(lower)
  );
}

async function sendViaHostingerSmtp(options: {
  smtp: HostingerSmtpConfig;
  to: string;
  recipientName?: string;
  subject: string;
  html: string;
  contextLabel: string;
}): Promise<EmailDeliveryResult> {
  const { smtp } = options;
  const formattedTo = options.recipientName
    ? `${options.recipientName.replace(/[<>"]/g, '').trim()} <${options.to}>`
    : options.to;
  const plainText = htmlToPlainText(options.html);

  const attemptPorts: Array<{ port: number; secure: boolean }> = [
    { port: smtp.port, secure: smtp.secure },
  ];
  // Auto-fallback between 465 SSL and 587 STARTTLS if primary port hits socket/firewall error
  if (smtp.port === 465) {
    attemptPorts.push({ port: 587, secure: false });
  } else if (smtp.port === 587) {
    attemptPorts.push({ port: 465, secure: true });
  }

  const now = Date.now();
  const allSenders = [smtp.user, ...smtp.backupUsers];
  const readySenders = allSenders.filter((u) => (rateLimitedSenders.get(u.toLowerCase()) || 0) <= now);
  const senderQueue = readySenders.length > 0 ? readySenders : allSenders;

  let lastError = 'Hostinger SMTP send failed';

  for (const senderEmail of senderQueue) {
    const senderFrom =
      senderEmail.toLowerCase() === smtp.user.toLowerCase()
        ? smtp.from
        : `VaultZet <${senderEmail}>`;

    for (let i = 0; i < attemptPorts.length; i++) {
      const { port, secure } = attemptPorts[i];
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port,
        secure,
        auth: {
          user: senderEmail,
          pass: smtp.pass,
        },
        connectionTimeout: 12000,
        greetingTimeout: 10000,
        socketTimeout: 20000,
      });

      try {
        const info = await transporter.sendMail({
          from: senderFrom,
          to: formattedTo,
          replyTo: smtp.replyTo,
          subject: options.subject,
          text: plainText,
          html: options.html,
        });

        const messageId = String(info?.messageId || '').trim() || undefined;
        console.log(
          `[${options.contextLabel}] Successfully sent via Hostinger SMTP (${senderEmail}:${port}): ${
            messageId || 'ok'
          }`
        );
        return {
          success: true,
          provider: 'hostinger_smtp',
          messageId,
        };
      } catch (err: any) {
        lastError = err?.response || err?.message || 'Hostinger SMTP dispatch error';
        const code = String(err?.code || '').toUpperCase();
        const isRetryableConn =
          code === 'ETIMEDOUT' ||
          code === 'ECONNREFUSED' ||
          code === 'ECONNRESET' ||
          code === 'ESOCKET';
        console.warn(
          `[${options.contextLabel}] Hostinger SMTP (${senderEmail} @ ${smtp.host}:${port}) error:`,
          lastError
        );

        if (isRateLimitOrQuotaSmtpError(lastError) && senderQueue.length > 1) {
          rateLimitedSenders.set(senderEmail.toLowerCase(), Date.now() + RATE_LIMIT_COOLDOWN_MS);
          break; // Switch immediately to next backup mailbox
        }
        if (!isRetryableConn) {
          break;
        }
      }
    }
  }

  return {
    success: false,
    error: lastError,
  };
}

export async function sendTransactionalEmail(options: {
  to: string;
  recipientName?: string;
  subject: string;
  html: string;
  contextLabel: string;
  forceResend?: boolean;
  scheduledAt?: string;
}): Promise<EmailDeliveryResult> {
  const targetEmail = options.to?.trim().toLowerCase();

  if (!targetEmail || !targetEmail.includes('@') || targetEmail.endsWith('@example.com')) {
    console.warn(`[${options.contextLabel}] Skipping email: invalid email "${targetEmail}"`);
    return { success: false, skipped: true, error: 'Invalid customer email address' };
  }

  const smtpConfig = getHostingerSmtpConfig();
  const preferSmtp = isSmtpPrimaryEmail();

  if (options.scheduledAt && preferSmtp) {
    return {
      success: false,
      skipped: true,
      error: 'Hostinger SMTP active — using queue_sweep scheduler',
    };
  }

  // 1. Primary Hostinger SMTP (when SMTP_PASS is configured unless EMAIL_PROVIDER=resend)
  let lastSmtpError = '';
  if (preferSmtp && smtpConfig) {
    const smtpRes = await sendViaHostingerSmtp({
      smtp: smtpConfig,
      to: targetEmail,
      recipientName: options.recipientName,
      subject: options.subject,
      html: options.html,
      contextLabel: options.contextLabel,
    });
    if (smtpRes.success) {
      return smtpRes;
    }
    lastSmtpError = smtpRes.error || 'Hostinger SMTP send failed';
    if (options.forceResend) {
      return {
        success: false,
        error: lastSmtpError,
      };
    }
  }

  // 2. Try Resend API
  const resendApiKey = (
    process.env.RESEND_API_KEY ||
    process.env.EMAIL_API_KEY ||
    ''
  ).trim();
  let lastResendError = '';

  if (resendApiKey) {
    try {
      const fromEmail = (process.env.RESEND_FROM_EMAIL || process.env.EMAIL_FROM || 'VaultZet <orders@vaultzet.shop>').trim();
      const payload: Record<string, any> = {
        from: fromEmail,
        to: [targetEmail],
        subject: options.subject,
        html: options.html,
      };
      if (options.scheduledAt) {
        payload.scheduled_at = options.scheduledAt;
      }
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.id) {
        console.log(
          `[${options.contextLabel}] Successfully ${
            options.scheduledAt ? `scheduled for ${options.scheduledAt}` : 'sent'
          } via Resend: ID ${data.id}`
        );
        return {
          success: true,
          provider: 'resend',
          messageId: data.id,
        };
      } else {
        lastResendError =
          data?.message ||
          data?.error?.message ||
          data?.error ||
          `Resend API returned HTTP ${res.status}`;
        console.warn(`[${options.contextLabel}] Resend API error:`, data);
      }
    } catch (err: any) {
      lastResendError = err?.message || 'Resend request exception';
      console.error(`[${options.contextLabel}] Resend dispatch exception:`, err);
    }
  } else if ((options.forceResend || options.scheduledAt) && !smtpConfig) {
    return {
      success: false,
      skipped: true,
      error: 'Email provider is not configured (Set SMTP_PASS or RESEND_API_KEY in server environment variables)',
    };
  }

  // Fallback to Hostinger SMTP if EMAIL_PROVIDER=resend was set or Resend failed (e.g. unverified domain 403)
  if (!preferSmtp && smtpConfig && !options.scheduledAt) {
    const smtpRes = await sendViaHostingerSmtp({
      smtp: smtpConfig,
      to: targetEmail,
      recipientName: options.recipientName,
      subject: options.subject,
      html: options.html,
      contextLabel: options.contextLabel,
    });
    if (smtpRes.success) {
      return smtpRes;
    }
    lastSmtpError = smtpRes.error || 'Hostinger SMTP send failed';
  }

  if (options.forceResend || options.scheduledAt) {
    return {
      success: false,
      error: lastSmtpError || lastResendError || 'Email delivery failed',
    };
  }

  // 3. Try Brevo API
  const brevoApiKey = (process.env.BREVO_API_KEY || '').trim();
  if (brevoApiKey) {
    try {
      const senderEmail = (process.env.BREVO_SENDER_EMAIL || 'support@vaultzet.shop').trim();
      const senderName = (process.env.BREVO_SENDER_NAME || 'VaultZet Store').trim();
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { name: senderName, email: senderEmail },
          to: [{ email: targetEmail, name: options.recipientName || 'Customer' }],
          subject: options.subject,
          htmlContent: options.html,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && (data.messageId || data.messageIds)) {
        console.log(`[${options.contextLabel}] Successfully sent via Brevo`);
        return {
          success: true,
          provider: 'brevo',
          messageId: data.messageId || data.messageIds?.[0],
        };
      } else {
        console.warn(`[${options.contextLabel}] Brevo API error:`, data);
      }
    } catch (err: any) {
      console.error(`[${options.contextLabel}] Brevo dispatch exception:`, err);
    }
  }

  const combinedErr = lastSmtpError || lastResendError;
  return {
    success: false,
    skipped: !combinedErr,
    error:
      combinedErr ||
      'No active email provider configured (Set SMTP_PASS for Hostinger SMTP or RESEND_API_KEY in environment variables)',
  };
}

/**
 * Sends a 6-digit OTP verification code email for /my-order access.
 */
export async function sendMyOrderOtpEmail(params: {
  email: string;
  code: string;
}): Promise<EmailDeliveryResult> {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.vaultzet.shop').replace(/\/+$/, '');
  const html = `
<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background-color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f8fafc;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;margin:0 auto;background:#131c31;border:1px solid #1e293b;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="padding:28px 24px;text-align:center;">
        <div style="display:inline-block;padding:6px 12px;border-radius:999px;background:#7f1d1d;color:#fecaca;font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:14px;">
          VaultZet Security Code
        </div>
        <h1 style="margin:0 0 8px 0;font-size:20px;font-weight:800;color:#ffffff;">
          Access Your Purchased Bundles
        </h1>
        <p style="margin:0 0 22px 0;font-size:13px;line-height:1.5;color:#cbd5e1;">
          Enter the 6-digit verification code below on VaultZet My Orders to unlock your lifetime Google Drive links. Valid for 10 minutes.
        </p>
        <div style="margin:0 auto 22px auto;padding:16px 20px;background:#090d16;border:1px dashed #ef4444;border-radius:12px;font-size:32px;font-weight:900;letter-spacing:0.28em;color:#ffffff;font-family:monospace;">
          ${params.code}
        </div>
        <p style="margin:0;font-size:11px;color:#64748b;">
          If you did not request this code on <a href="${siteUrl}/my-order" style="color:#94a3b8;">vaultzet.shop</a>, you can safely ignore this email.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();

  return sendTransactionalEmail({
    to: params.email,
    subject: `${params.code} is your VaultZet My Orders verification code`,
    html,
    contextLabel: 'My Orders OTP',
  });
}

const DEFAULT_ADMIN_OTP_SENDER = 'support@vaultzet.shop';

function getAdminOtpSmtpConfig(): HostingerSmtpConfig | null {
  const pass = (
    process.env.ADMIN_OTP_SMTP_PASS ||
    process.env.SMTP_PASS ||
    process.env.HOSTINGER_SMTP_PASS ||
    process.env.EMAIL_SMTP_PASS ||
    process.env.HOSTINGER_MAIL_PASSWORD ||
    ''
  ).trim();
  if (!pass) return null;

  const user = (
    process.env.ADMIN_OTP_SMTP_USER ||
    process.env.SMTP_SUPPORT_USER ||
    DEFAULT_ADMIN_OTP_SENDER
  ).trim();

  const host = (
    process.env.SMTP_HOST ||
    process.env.HOSTINGER_SMTP_HOST ||
    process.env.EMAIL_SMTP_HOST ||
    'smtp.hostinger.com'
  ).trim();
  const rawPort = Number(process.env.SMTP_PORT || process.env.HOSTINGER_SMTP_PORT || 465);
  const port = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 465;

  return {
    host,
    port,
    secure: port === 465,
    user,
    backupUsers: [], // Strictly send admin OTP only from support@vaultzet.shop
    pass,
    from: `VaultZet Security <${user}>`,
    replyTo: user,
  };
}

/**
 * Sends a 6-digit Admin Panel login OTP strictly from support@vaultzet.shop
 * to the owner's private recovery email (never exposed on the login UI).
 */
export async function sendAdminLoginOtpEmail(params: {
  otp: string;
  recipientEmail?: string;
  expiresInMinutes?: number;
  ipAddress?: string;
  userAgent?: string;
  portalOrigin?: string;
}): Promise<EmailDeliveryResult> {
  const smtpConfig = getAdminOtpSmtpConfig();
  if (!smtpConfig) {
    return {
      success: false,
      skipped: true,
      error: 'Hostinger SMTP credentials not configured on server (SMTP_PASS missing).',
    };
  }

  const recipientEmail = (
    params.recipientEmail ||
    process.env.ADMIN_OTP_RECIPIENT_EMAIL ||
    ''
  )
    .trim()
    .toLowerCase();

  if (!recipientEmail || !recipientEmail.includes('@')) {
    return {
      success: false,
      error:
        'Admin OTP recipient Gmail is not configured. Add it in Admin Settings -> Security or disable 2-Step OTP.',
    };
  }

  const ttlMins = Math.max(1, Math.round(params.expiresInMinutes ?? 10));
  const requestIp = (params.ipAddress || 'Unknown').slice(0, 64);
  const requestOrigin = (params.portalOrigin || 'Admin Portal').slice(0, 100);
  const deviceHint = (params.userAgent || 'Browser').replace(/[<>]/g, '').slice(0, 120);
  const requestedAtIst = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
    hour12: true,
  });

  const html = `
<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background-color:#090d16;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f8fafc;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:500px;margin:0 auto;background:#111827;border:1px solid #1f2937;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="padding:28px 24px;text-align:center;">
        <div style="display:inline-block;padding:6px 12px;border-radius:999px;background:#7f1d1d;color:#fecaca;font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:14px;">
          VaultZet Admin Login Alert
        </div>
        <h1 style="margin:0 0 8px 0;font-size:21px;font-weight:800;color:#ffffff;">
          Admin Portal Verification Code
        </h1>
        <p style="margin:0 0 20px 0;font-size:13px;line-height:1.55;color:#cbd5e1;">
          Use this one-time 6-digit code to finish unlocking VaultZet Admin. Valid for <strong>${ttlMins} minutes</strong>.
        </p>
        <div style="margin:0 auto 20px auto;padding:18px 20px;background:#030712;border:1px dashed #ef4444;border-radius:12px;font-size:34px;font-weight:900;letter-spacing:0.3em;color:#ffffff;font-family:monospace;">
          ${params.otp}
        </div>
        <div style="text-align:left;padding:14px 16px;background:#0f172a;border:1px solid #1e293b;border-radius:10px;font-size:12px;line-height:1.65;color:#94a3b8;margin-bottom:16px;">
          <div><strong style="color:#e2e8f0;">Time (IST):</strong> ${requestedAtIst}</div>
          <div><strong style="color:#e2e8f0;">Portal:</strong> ${requestOrigin}</div>
          <div><strong style="color:#e2e8f0;">IP Address:</strong> ${requestIp}</div>
          <div><strong style="color:#e2e8f0;">Device:</strong> ${deviceHint}</div>
        </div>
        <p style="margin:0;font-size:11px;line-height:1.5;color:#fca5a5;">
          If you did not click <strong>Send OTP</strong>, someone already knows your admin password — change <code>ADMIN_PASSWORD</code> immediately and do not share this code.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();

  const res = await sendViaHostingerSmtp({
    smtp: smtpConfig,
    to: recipientEmail,
    subject: `${params.otp} — VaultZet Admin Login OTP`,
    html,
    contextLabel: 'Admin Login OTP',
  });

  if (!res.success && res.error) {
    // Scrub private recipient address if echoed by SMTP error response
    const sanitizedError = res.error
      .split(recipientEmail)
      .join('[recovery-inbox]');
    return { ...res, error: sanitizedError };
  }

  return res;
}

/**
 * Sends the automated order delivery email using Resend, Brevo, or configured SMTP.
 */
export async function sendOrderDeliveryEmail(
  params: OrderEmailDeliveryParams
): Promise<EmailDeliveryResult> {
  let overrides = params.templateOverrides;
  if (!overrides && typeof window === 'undefined') {
    try {
      const { getEmailTemplateConfig } = await import('@/lib/growthSuiteStore');
      const tpl = await getEmailTemplateConfig();
      if (tpl) {
        overrides = {
          deliverySubject: tpl.deliverySubject,
          deliveryHeadline: tpl.deliveryHeadline,
          deliveryIntro: tpl.deliveryIntro,
          deliveryFooter: tpl.deliveryFooter,
        };
      }
    } catch {}
  }

  const isSkillOrder = (params.items || []).some(
    (it) =>
      Boolean(it.isDirectDownload) ||
      isDirectSkillDownloadUrl(it.googleDriveLink) ||
      (Array.isArray(it.files) && it.files.some((f) => isDirectSkillDownloadUrl(f.file_url))) ||
      is3dTechExplainerIdentifier(it.id) ||
      is3dTechExplainerIdentifier(it.slug) ||
      /3d tech explainer|skill file|explainer video skill/i.test(`${it.title || ''} ${it.format || ''}`)
  );

  const htmlContent = generateOrderEmailHtml({ ...params, templateOverrides: overrides });
  const rawSubject = isSkillOrder
    ? `🎉 Order #{{orderId}} Confirmed: Download Skill File (⚠️ DO NOT Extract After Download!)`
    : overrides?.deliverySubject ||
      `🎉 Order #{{orderId}} Confirmed: Your Download Links & Receipt - VaultZet`;
  const subject = rawSubject.replace(/\{\{orderId\}\}/g, params.orderId);

  return sendTransactionalEmail({
    to: params.customerEmail,
    recipientName: params.customerName,
    subject,
    html: htmlContent,
    contextLabel: `Order Email ${params.orderId}`,
    forceResend: params.forceResend,
  });
}
