const {
  getSql,
  ensureTables,
  hashPassword,
  verifyPassword,
  getUserFromReq,
  setSessionCookie,
  clearSessionCookie,
} = require('./_db');

module.exports = async function handler(req, res) {
  try {
    const sql = getSql();
    await ensureTables(sql);

    if (req.method === 'GET') {
      const user = getUserFromReq(req);
      if (!user) {
        return res.status(200).json({ user: null });
      }
      return res.status(200).json({ user: { id: user.id, username: user.username } });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const { action, username, password } = body;

    if (action === 'logout') {
      clearSessionCookie(res);
      return res.status(200).json({ ok: true });
    }

    const cleanUser = (username || '').trim();
    if (!cleanUser || !password) {
      return res.status(400).json({ error: '請輸入帳號與密碼' });
    }

    if (action === 'register') {
      if (password.length < 4) {
        return res.status(400).json({ error: '密碼長度至少需要 4 個字元' });
      }
      const existing = await sql`SELECT id FROM users WHERE username = ${cleanUser}`;
      if (existing.length > 0) {
        return res.status(409).json({ error: '此帳號已被註冊' });
      }
      const pwHash = hashPassword(password);
      const inserted = await sql`
        INSERT INTO users (username, password_hash)
        VALUES (${cleanUser}, ${pwHash})
        RETURNING id, username
      `;
      const user = inserted[0];
      setSessionCookie(res, { id: user.id, username: user.username });
      return res.status(201).json({ user });
    }

    if (action === 'login') {
      const rows = await sql`SELECT id, username, password_hash FROM users WHERE username = ${cleanUser}`;
      if (rows.length === 0 || !verifyPassword(password, rows[0].password_hash)) {
        return res.status(401).json({ error: '帳號或密碼錯誤' });
      }
      const user = { id: rows[0].id, username: rows[0].username };
      setSessionCookie(res, user);
      return res.status(200).json({ user });
    }

    return res.status(400).json({ error: '未知的操作' });
  } catch (err) {
    console.error('Auth API error:', err);
    return res.status(500).json({ error: '伺服器錯誤，請稍後再試' });
  }
};
