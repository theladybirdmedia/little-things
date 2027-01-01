// Visit /api/letter-test to send a sample letter to the journal's own inbox.
module.exports = async (req, res) => {
  try { res.json({ result: await require("./_letters").test() }); } catch (e) { res.status(500).json({ error: String(e.message || e).slice(0, 200) }); }
};
