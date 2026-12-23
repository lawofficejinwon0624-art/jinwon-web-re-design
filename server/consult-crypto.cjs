'use strict';
const { createCipheriv, createDecipheriv, hkdfSync, randomBytes } = require('node:crypto');
function derive(secret, scope, salt = '') {
  return hkdfSync('sha256', secret, salt, 'jinwon/consult/v1/' + scope, 32);
}
function encrypt(key, value) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const bytes = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString('base64url');
}
function decrypt(key, encoded) {
  try {
    const b = Buffer.from(encoded,'base64url');
    const cipher = createDecipheriv('aes-256-gcm', key, b.subarray(0,12));
    cipher.setAuthTag(b.subarray(12,28));
    return JSON.parse(Buffer.concat([cipher.update(b.subarray(28)), cipher.final()]).toString('utf8'));
  } catch { return null; }
}

module.exports={derive,encrypt,decrypt};
