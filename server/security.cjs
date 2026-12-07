'use strict';
const CSP = ["default-src 'self'", "base-uri 'self'", "object-src 'none'", "frame-ancestors 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net", "font-src 'self' https://cdn.jsdelivr.net", "img-src 'self' data:", "media-src 'self'", "connect-src 'self' https://jinwon-marketing-hq.vercel.app", "form-action 'self'"].join('; ');
const HEADERS = { 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()', 'Cross-Origin-Opener-Policy': 'same-origin' };
function secure(res) { for (const [key, value] of Object.entries(HEADERS)) res.setHeader(key, value); }
module.exports = { CSP, HEADERS, secure };
