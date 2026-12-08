const { getSql, ensureTables, getUserFromReq } = require('./_db');

module.exports = async function handler(req, res) {
  try {
    const user = getUserFromReq(req);
    if (!user) {
      return res.status(401).json({ error: '請先登入' });
    }

    const sql = getSql();
    await ensureTables(sql);

    if (req.method === 'GET') {
      const pets = await sql`
        SELECT id, name, species, size, notes, created_at
        FROM pets
        WHERE user_id = ${user.id}
        ORDER BY id DESC
      `;
      return res.status(200).json({ pets });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const name = (body.name || '').trim();
      const species = (body.species || '').trim();
      const size = (body.size || '').trim();
      const notes = (body.notes || '').trim();

      if (!name || !species || !size) {
        return res.status(400).json({ error: '請填寫毛孩名字、種類與體型' });
      }

      const inserted = await sql`
        INSERT INTO pets (user_id, name, species, size, notes)
        VALUES (${user.id}, ${name}, ${species}, ${size}, ${notes})
        RETURNING id, name, species, size, notes, created_at
      `;
      return res.status(201).json({ pet: inserted[0] });
    }

    if (req.method === 'DELETE') {
      const idParam = req.query?.id || (typeof req.body === 'object' && req.body?.id);
      const petId = Number(idParam);
      if (!petId) {
        return res.status(400).json({ error: '缺少毛孩 ID' });
      }

      const deleted = await sql`
        DELETE FROM pets
        WHERE id = ${petId} AND user_id = ${user.id}
        RETURNING id
      `;
      if (deleted.length === 0) {
        return res.status(404).json({ error: '找不到該毛孩資料或無權限刪除' });
      }
      return res.status(200).json({ ok: true, id: petId });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Pets API error:', err);
    return res.status(500).json({ error: '伺服器錯誤，請稍後再試' });
  }
};
