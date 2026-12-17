import { en } from '@/messages/locales';
import { EmailTemplateOutput, OtpVerificationTemplateParams } from '../constant/mailbox.type';

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const otpVerificationTemplate = ({
  otpCode,
  expiresInMinutes,
  supportEmail,
  termsUrl,
  privacyUrl,
}: OtpVerificationTemplateParams): EmailTemplateOutput => {
  const t = (key: string, params: Record<string, string | number> = {}): string => {
    const source = en[`mailbox.${key}`] ?? key;

    return source.replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (_, name: string) =>
      params[name] === undefined ? `{${name}}` : String(params[name]),
    );
  };

  const expires = t('expiresIn', { minutes: expiresInMinutes });
  const escaped = (key: string) => escapeHtml(t(key));
  const safeOtpCode = escapeHtml(otpCode);

  const policyLinks = [
    termsUrl
      ? `<a href="${escapeHtml(termsUrl)}" style="color:#8a8a8a; text-decoration:underline;">${escaped('terms')}</a>`
      : null,
    privacyUrl
      ? `<a href="${escapeHtml(privacyUrl)}" style="color:#8a8a8a; text-decoration:underline;">${escaped('privacy')}</a>`
      : null,
  ].filter(Boolean);

  const policyLinksRow = policyLinks.length
    ? `
              <tr>
                <td align="center" style="font-family:Arial, Helvetica, sans-serif; font-size:12px; color:#8a8a8a;">
                  ${policyLinks.join('&nbsp;&nbsp;·&nbsp;&nbsp;')}
                </td>
              </tr>`
    : '';

  const html = `
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escaped('title')}</title>
<!--[if mso]>
<noscript>
<xml>
<o:OfficeDocumentSettings>
<o:PixelsPerInch>96</o:PixelsPerInch>
</o:OfficeDocumentSettings>
</xml>
</noscript>
<![endif]-->
<style>
  /* Reset */
  body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
  table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
  img { -ms-interpolation-mode: bicubic; border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }
  body { margin: 0; padding: 0; width: 100% !important; height: 100% !important; background-color: #f2f2f2; }

  /* Client-specific fix (Gmail blue links, etc.) */
  a { color: inherit; }
  .body-text a { color: #e8622c; text-decoration: underline; }

  /* Mobile styles */
  @media only screen and (max-width: 600px) {
    .email-container { width: 100% !important; }
    .fluid-padding { padding-left: 20px !important; padding-right: 20px !important; }
    .hero-cell { padding: 28px 20px !important; }
    .hero-title { font-size: 24px !important; line-height: 30px !important; }
    .otp-code { font-size: 34px !important; letter-spacing: 8px !important; }
  }
</style>
</head>
<body style="margin:0; padding:0; background-color:#f2f2f2;">
<!-- Preheader (hidden preview text) -->
<div style="display:none; max-height:0; overflow:hidden; mso-hide:all; font-size:1px; line-height:1px; color:#f2f2f2;">
  ${escaped('welcome')} ${escaped('codeLabel')} ${safeOtpCode}. ${escapeHtml(expires)}
  &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
</div>

<center style="width:100%; background-color:#f2f2f2;">
<!--[if mso]>
<table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0">
<tr>
<td>
<![endif]-->
<table role="presentation" class="email-container" width="100%" style="max-width:600px; margin:0 auto;" cellpadding="0" cellspacing="0" border="0">

  <!-- Top spacer -->
  <tr>
    <td style="padding:24px 0;"></td>
  </tr>

  <!-- Main card -->
  <tr>
    <td>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#ffffff; border-radius:16px; overflow:hidden;">

        <!-- Hero section with background image (hardcoded placeholder for now) -->
        <tr>
<td class="hero-cell"
    background=""
    bgcolor="#e8622c"
    valign="top"
    style="padding:36px 32px; background-color:#e8622c;
           background-image:url('');
           background-repeat:no-repeat; background-size:cover; background-position:center;">
                       <!--[if gte mso 9]>
            <v:rect xmlns:v="urn:schemas-microsoft-com:vml" fill="true" stroke="false" style="width:600px; height:260px; position:absolute; top:0; left:0;">
              <v:fill type="tile" src="" color="#e8622c" />
              <v:textbox inset="0,0,0,0">
            <![endif]-->
            <div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td valign="top" style="padding-bottom:24px;">
                    <!-- Logo placeholder -->
                    <img src="" width="56" height="56" alt="MeAgain" style="display:block; border-radius:12px;">
                  </td>
                </tr>
                <tr>
                  <td class="hero-title" style="font-family:Arial, Helvetica, sans-serif; font-size:28px; line-height:34px; font-weight:700; color:#ffffff;">
                    ${escaped('title')}
                  </td>
                </tr>
              </table>
            </div>
            <!--[if gte mso 9]>
              </v:textbox>
            </v:rect>
            <![endif]-->
          </td>
        </tr>

        <!-- Body content -->
        <tr>
          <td class="fluid-padding body-text" style="padding:32px 32px 8px 32px; font-family:Arial, Helvetica, sans-serif; font-size:15px; line-height:22px; color:#1a1a1a;">
            ${escaped('welcome')}
          </td>
        </tr>
        <tr>
          <td class="fluid-padding body-text" style="padding:12px 32px 0 32px; font-family:Arial, Helvetica, sans-serif; font-size:15px; line-height:22px; color:#1a1a1a;">
            ${escaped('codeLabel')}
          </td>
        </tr>

        <!-- OTP Code box -->
        <tr>
          <td class="fluid-padding" style="padding:20px 32px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td align="center" bgcolor="#fce8cf" style="background-color:#fce8cf; border-radius:12px; padding:22px 0;">
                  <span class="otp-code" style="font-family:Arial, Helvetica, sans-serif; font-size:40px; line-height:40px; font-weight:700; letter-spacing:12px; color:#1a1a1a;">
                    ${safeOtpCode}
                  </span>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Instructions -->
        <tr>
          <td class="fluid-padding body-text" style="padding:8px 32px 0 32px; font-family:Arial, Helvetica, sans-serif; font-size:15px; line-height:22px; color:#1a1a1a;">
             ${escapeHtml(expires)}
          </td>
        </tr>

        <!-- Signature -->
        <tr>
          <td class="fluid-padding body-text" style="padding:24px 32px 4px 32px; font-family:Arial, Helvetica, sans-serif; font-size:15px; line-height:22px; color:#1a1a1a;">
            ${escaped('security')} ${escaped('ignore')}
          </td>
        </tr>
        <tr>
          <td class="fluid-padding body-text" style="padding:24px 32px 32px 32px; font-family:Arial, Helvetica, sans-serif; font-size:15px; line-height:22px; color:#1a1a1a;">
            ${escaped('thanks')}
          </td>
        </tr>

        <!-- Divider -->
        <tr>
          <td style="padding:0 32px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="border-top:1px solid #ececec; font-size:1px; line-height:1px;">&nbsp;</td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td align="center" style="padding:28px 32px 32px 32px; background-color:#ffffff;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td align="center" style="padding-bottom:12px;">
                  <img src="" width="40" height="40" alt="MeAgain" style="display:block; border-radius:9px;">
                </td>
              </tr>
              <tr>
                <td align="center" style="font-family:Arial, Helvetica, sans-serif; font-size:14px; font-weight:700; color:#1a1a1a; padding-bottom:10px;">
                  MeAgain
                </td>
              </tr>
${policyLinksRow}
            </table>
          </td>
        </tr>

      </table>
    </td>
  </tr>

  <!-- Bottom spacer -->
  <tr>
    <td style="padding:24px 0;"></td>
  </tr>

</table>
<!--[if mso]>
</td>
</tr>
</table>
<![endif]-->
</center>
</body>
</html>
`.trim();

  const textLines = [
    t('greeting'),
    '',
    t('codeLabel'),
    '',
    otpCode,
    '',
    expires,
    '',
    t('security'),
    t('ignore'),
    '',
    t('thanks'),
  ];

  if (supportEmail) {
    textLines.push('', `${t('support')} ${supportEmail}`);
  }

  if (termsUrl || privacyUrl) {
    textLines.push('');
    if (termsUrl) {
      textLines.push(`${t('terms')}: ${termsUrl}`);
    }

    if (privacyUrl) {
      textLines.push(`${t('privacy')}: ${privacyUrl}`);
    }
  }

  return {
    subject: t('subject'),
    html,
    text: textLines.join('\n'),
  };
};
