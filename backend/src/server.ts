import app from './app';
import dotenv from 'dotenv';

dotenv.config();

const PORT = process.env.PORT || 8080;

app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`🚀 L'serveur khdam mzyan f l'port ${PORT}`);
    console.log(`👉 Tésti l'endpoint: http://localhost:${PORT}/health`);
});