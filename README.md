# ColdReach — Cold Email Web App

Send personalized cold emails at scale. Create a template with `{{variables}}`, upload contacts, preview and send.

## How to Use

1. Open the app URL
2. **Credentials** — Enter your Gmail + [App Password](https://myaccount.google.com/apppasswords)
3. **Template** — Write your email subject & body with `{{name}}`, `{{company}}`, etc.
4. **Contacts** — Upload a CSV or add manually
5. **Send** — Preview all personalized emails and hit Send All

## Run Locally

```bash
npm install
npm start
```

Open [http://localhost:3001](http://localhost:3001)

## Deploy to Render (Free)

1. Push this repo to GitHub
2. Go to [render.com](https://render.com) → New → Web Service
3. Connect your GitHub repo
4. Settings:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Environment:** Node
5. Deploy — done! Share the URL with your friend.

## CSV Format

Your CSV should look like:

```
email,name,company,role
john@example.com,John Doe,Acme Inc,CTO
jane@example.com,Jane Smith,Startup Co,Founder
```

The headers become your template variables: `{{email}}`, `{{name}}`, `{{company}}`, `{{role}}`.
