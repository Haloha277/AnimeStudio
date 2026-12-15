const names = ['anipy', 'consumet', 'wajik', 'kumanime'];
const keys = {
  anipy: 'ANIPY_API_URL',
  consumet: 'CONSUMET_API_URL',
  wajik: 'WAJIK_API_URL',
  kumanime: 'KUMANIME_API_URL'
};
export default function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  return res.status(200).json({
    providers: names.map((name, index) => ({
      name,
      configured: Boolean(process.env[keys[name]]),
      healthy: false,
      statusCode: 0,
      priority: index + 1
    }))
  });
}
