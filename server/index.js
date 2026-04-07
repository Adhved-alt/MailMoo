import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { sendEmail, testConnection } from './mailer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// Multer config: store file in memory (buffer), max 5 MB
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Serve static frontend files from /public
app.use(express.static(path.join(__dirname, '..', 'public')));

// Test SMTP connection
app.post('/api/test', async (req, res) => {
  try {
    const { email, appPassword } = req.body;
    if (!email || !appPassword) {
      return res.status(400).json({ error: 'Email and App Password are required' });
    }
    await testConnection(email, appPassword);
    res.json({ success: true, message: 'Connection successful!' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Send a single email (with optional resume attachment)
app.post('/api/send', upload.single('resume'), async (req, res) => {
  try {
    const { email, appPassword, to, subject, body } = req.body;
    if (!email || !appPassword || !to || !subject || !body) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    const attachment = req.file || null;
    console.log(`📧 Sending to ${to}...`);
    const info = await sendEmail(email, appPassword, to, subject, body, attachment);
    console.log(`✅ Sent to ${to} — ${info.messageId}`);
    res.json({ success: true, messageId: info.messageId });
  } catch (err) {
    console.error(`❌ Failed to send:`, err.message);
    res.status(400).json({ error: err.message });
  }
});

// Send bulk emails
app.post('/api/send-bulk', async (req, res) => {
  try {
    const { email, appPassword, emails } = req.body;
    if (!email || !appPassword || !emails || !emails.length) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const results = [];
    for (let i = 0; i < emails.length; i++) {
      const { to, subject, body } = emails[i];
      try {
        const info = await sendEmail(email, appPassword, to, subject, body);
        results.push({ to, success: true, messageId: info.messageId });
      } catch (err) {
        results.push({ to, success: false, error: err.message });
      }
      // Small delay between emails to avoid rate limits
      if (i < emails.length - 1) {
        await new Promise((r) => setTimeout(r, 1500));
      }
    }

    res.json({ results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Tutorial page
app.get('/tutorial', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'tutorial.html'));
});

// Fallback to index.html for any unmatched routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
  });
}

export default app;
