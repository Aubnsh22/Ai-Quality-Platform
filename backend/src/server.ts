import 'dotenv/config';
import app from './app';

const port = Number(process.env.PORT || 8080);

console.log('Environment check — database configured:', Boolean(process.env.DATABASE_URL));
console.log('Environment check — n8n configured:', Boolean(process.env.N8N_WEBHOOK_URL));

app.listen(port, '0.0.0.0', () => {
    console.log(`AI Quality API listening on port ${port}`);
    console.log(`Health endpoint: http://localhost:${port}/health`);
});
