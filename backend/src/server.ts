import 'dotenv/config';
import app from './app';

const PORT = process.env.PORT || 8080;

// ENV sanity check on startup
console.log('ENV Check -> Database URL present:', !!process.env.DATABASE_URL);
console.log('ENV Check -> n8n URL present:', !!process.env.N8N_WEBHOOK_URL);

app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`🚀 L'serveur khdam mzyan f l'port ${PORT}`);
    console.log(`👉 Tésti l'endpoint: http://localhost:${PORT}/health`);
});