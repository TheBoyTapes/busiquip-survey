require('dotenv').config();
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const PORT = process.env.PORT || 3000;

// ---------------------------------------------------------
// Storage: every submission is saved as a PDF file plus a
// metadata entry, all on disk. No email involved.
//
// NOTE on hosting: Render's free web service plan does NOT
// give you a persistent disk by default — files written here
// can be wiped on redeploy/restart. For production use, either
// attach a Render persistent disk to this service, or export
// responses regularly from the /admin page. See README.md.
// ---------------------------------------------------------
const DATA_DIR = path.join(__dirname, 'data');
const PDFS_DIR = path.join(DATA_DIR, 'pdfs');
const INDEX_FILE = path.join(DATA_DIR, 'responses.json');

fs.mkdirSync(PDFS_DIR, { recursive: true });
if (!fs.existsSync(INDEX_FILE)) fs.writeFileSync(INDEX_FILE, '[]');

function loadResponses() {
  try {
    return JSON.parse(fs.readFileSync(INDEX_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function saveResponses(list) {
  fs.writeFileSync(INDEX_FILE, JSON.stringify(list, null, 2));
}

// Serve the public survey page
app.use(express.static(path.join(__dirname, 'public')));

// ---------------------------------------------------------
// Simple password-protected admin area (HTTP Basic Auth).
// Username can be anything; only the password is checked
// against ADMIN_PASSWORD in your environment variables.
// ---------------------------------------------------------
function requireAdmin(req, res, next) {
  const header = req.headers.authorization || '';
  const [, encoded] = header.split(' ');
  const decoded = encoded ? Buffer.from(encoded, 'base64').toString() : '';
  const [, pass] = decoded.split(':');

  if (!process.env.ADMIN_PASSWORD) {
    return res.status(500).send('ADMIN_PASSWORD is not set on the server.');
  }
  if (pass === process.env.ADMIN_PASSWORD) return next();

  res.set('WWW-Authenticate', 'Basic realm="Busiquip Admin"');
  return res.status(401).send('Authentication required.');
}

// ---------------------------------------------------------
// Receive a submitted survey: save the PDF + metadata.
// ---------------------------------------------------------
app.post('/submit-survey', upload.single('attachment'), (req, res) => {
  try {
    const { company, respondent, email, phone } = req.body;

    if (!req.file) {
      return res.status(400).json({ ok: false, error: 'Missing PDF attachment.' });
    }

    const id = crypto.randomUUID();
    const pdfFilename = `${id}.pdf`;
    fs.writeFileSync(path.join(PDFS_DIR, pdfFilename), req.file.buffer);

    const responses = loadResponses();
    responses.unshift({
      id,
      company: company || '-',
      respondent: respondent || '-',
      email: email || '-',
      phone: phone || '-',
      submittedAt: new Date().toISOString(),
      pdfFilename
    });
    saveResponses(responses);

    res.json({ ok: true, id });
  } catch (err) {
    console.error('Failed to save survey response:', err);
    res.status(500).json({ ok: false, error: 'Could not save response.' });
  }
});

// ---------------------------------------------------------
// Admin routes — all protected by requireAdmin
// ---------------------------------------------------------
app.get('/admin', requireAdmin, (req, res) => {
  res.sendFile(path.join(__dirname, 'private', 'admin.html'));
});

app.get('/api/responses', requireAdmin, (req, res) => {
  res.json(loadResponses());
});

app.get('/download/:id', requireAdmin, (req, res) => {
  const responses = loadResponses();
  const entry = responses.find(r => r.id === req.params.id);
  if (!entry) return res.status(404).send('Not found.');
  res.download(path.join(PDFS_DIR, entry.pdfFilename), `${entry.company}-survey.pdf`);
});

app.get('/export.csv', requireAdmin, (req, res) => {
  const responses = loadResponses();
  const rows = [
    ['Company', 'Respondent', 'Email', 'Phone', 'Submitted At'],
    ...responses.map(r => [r.company, r.respondent, r.email, r.phone, r.submittedAt])
  ];
  const csv = rows
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="busiquip-survey-responses.csv"');
  res.send(csv);
});

app.listen(PORT, () => {
  console.log(`Busiquip survey app running at http://localhost:${PORT}`);
});
