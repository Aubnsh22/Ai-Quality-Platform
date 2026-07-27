import 'dotenv/config';
import express, { Request, Response } from 'express';
import cors from 'cors';
import Groq from 'groq-sdk';
import { PrismaClient } from '@prisma/client';

const app = express();

// 1. CORS Middleware - explicit localhost:3000 for local dev
app.use(cors({
    origin: 'http://localhost:3000',
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

const prisma = new PrismaClient();

app.get(['/', '/api'], (req: Request, res: Response) => {
    res.json({ status: "OK", message: "AI Software Quality Backend is running!" });
});

app.get(['/health', '/api/health'], (req: Request, res: Response) => {
    res.status(200).json({ status: 'OK' });
});

// GET /api/reviews - Fetch all stored reviews
app.get(['/api/reviews', '/reviews'], async (req: Request, res: Response) => {
    try {
        const reviews = await prisma.review.findMany({
            orderBy: { createdAt: 'desc' }
        });
        res.json(reviews);
    } catch (error) {
        console.error('Error fetching reviews:', error);
        res.status(500).json({ error: 'Failed to fetch reviews' });
    }
});

// GET /api/reviews/:id - Fetch single review by ID
app.get(['/api/reviews/:id', '/reviews/:id'], async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        if (isNaN(id)) {
            res.status(400).json({ error: 'Invalid review ID' });
            return;
        }
        const review = await prisma.review.findUnique({
            where: { id }
        });
        if (!review) {
            res.status(404).json({ error: 'Review not found' });
            return;
        }
        res.json(review);
    } catch (error) {
        console.error('Error fetching review:', error);
        res.status(500).json({ error: 'Failed to fetch review' });
    }
});

// DELETE /api/reviews/:id - Delete a review by ID
app.delete(['/api/reviews/:id', '/reviews/:id'], async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        if (isNaN(id)) {
            res.status(400).json({ error: 'Invalid review ID' });
            return;
        }
        const review = await prisma.review.delete({
            where: { id }
        });
        res.json({ message: 'Review deleted successfully', review });
    } catch (error) {
        console.error('Error deleting review:', error);
        res.status(500).json({ error: 'Failed to delete review' });
    }
});

// GET /api/stats - Aggregated database statistics
app.get(['/api/stats', '/stats'], async (req: Request, res: Response) => {
    try {
        const totalReviews = await prisma.review.count();

        const distinctRepos = await prisma.review.findMany({
            select: { repoFullName: true },
            distinct: ['repoFullName']
        });
        const uniqueRepos = distinctRepos.length;

        const latest = await prisma.review.findFirst({
            orderBy: { createdAt: 'desc' }
        });
        const latestReview = latest ? latest.createdAt : null;

        res.json({
            totalReviews,
            uniqueRepos,
            latestReview
        });
    } catch (error) {
        console.error('Error fetching stats:', error);
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});

app.post(['/webhook/github', '/api/webhook/github'], async (req: Request, res: Response) => {
    const eventType = req.headers['x-github-event'];
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    if (eventType === 'pull_request' || eventType === 'pull_resquest') {
        const action = req.body.action;
        if (action === 'opened' || action === 'synchronize') {
            const senderName = req.body.sender?.login || 'Unknown User';
            const repoFullName = req.body.repository?.full_name;
            const prNumber = req.body.pull_request?.number;

            console.log(`\n🚀 [PR DETECTED] Action: '${action}' from ${senderName}`);

            try {
                const response = await fetch(`https://api.github.com/repos/${repoFullName}/pulls/${prNumber}`, {
                    headers: {
                        'Authorization': `Bearer ${process.env.GITHUB_TOKEN}`,
                        'Accept': 'application/vnd.github.v3.diff'
                    }
                });

                if (response.ok) {
                    const diffCode = await response.text();
                    console.log(`📄 [PR Diff Retrieved Successfully]`);

                    console.log(`🤖 Groq AI (Llama 3.1) is generating Code Review...`);

                    const chatCompletion = await groq.chat.completions.create({
                        messages: [
                            {
                                role: 'system',
                                content: 'You are an expert software engineer performing a GitHub Pull Request code review. Provide clear, professional Markdown feedback.'
                            },
                            {
                                role: 'user',
                                content: `Please review the following code diff:\n\n${diffCode}`
                            }
                        ],
                        model: 'llama-3.1-8b-instant',
                    });

                    const aiReviewText = chatCompletion.choices[0]?.message?.content || 'No review generated.';

                    // 2. Generate Non-Regression (TNR) Test Script (Jest)
                    console.log(`🧪 Groq AI (Llama 3.1) is generating Non-Regression (TNR) Test Script (Jest)...`);
                    const tnrCompletion = await groq.chat.completions.create({
                        messages: [
                            {
                                role: 'system',
                                content: 'You are an expert QA automation engineer. Generate a runnable Jest non-regression test script (TypeScript/JavaScript) for the provided code diff. Output clean, well-commented test code inside markdown code blocks.'
                            },
                            {
                                role: 'user',
                                content: `Generate a Jest Non-Regression Test Script for this code diff:\n\n${diffCode}`
                            }
                        ],
                        model: 'llama-3.1-8b-instant',
                    });

                    const tnrScriptText = tnrCompletion.choices[0]?.message?.content || '// No TNR script generated.';

                    // 3. Post Review Comment to GitHub PR
                    console.log(`📝 Pushing review comment to Pull Request #${prNumber}...`);
                    await fetch(`https://api.github.com/repos/${repoFullName}/issues/${prNumber}/comments`, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${process.env.GITHUB_TOKEN}`,
                            'Accept': 'application/vnd.github.v3+json',
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({ body: aiReviewText })
                    });
                    console.log(`✅ Review comment posted to GitHub PR!`);

                    // 4. Save Review & TNR Script to Aiven MySQL Cloud Database
                    try {
                        await prisma.review.create({
                            data: {
                                prNumber: prNumber,
                                repoFullName: repoFullName,
                                senderName: senderName,
                                aiReview: aiReviewText,
                                tnrScript: tnrScriptText,
                                status: 'SUCCESS'
                            }
                        });
                        console.log('✅ Review & TNR Script successfully saved to Aiven Cloud MySQL Database!');
                    } catch (dbError) {
                        console.error('❌ Error saving review to Database:', dbError);
                    }

                    // 5. Notify n8n Automation Workflow
                    if (process.env.N8N_WEBHOOK_URL) {
                        try {
                            await fetch(process.env.N8N_WEBHOOK_URL, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    prNumber,
                                    author: senderName,
                                    repoFullName,
                                    aiReview: aiReviewText,
                                    tnrScript: tnrScriptText
                                })
                            });
                            console.log('🚀 Data sent to n8n!');
                        } catch (n8nError) {
                            console.error('❌ Error sending data to n8n:', n8nError);
                        }
                    }

                } else {
                    console.error(`❌ Failed to fetch PR diff: ${response.status}`);
                }
            } catch (error) {
                console.error(`❌ Error processing Webhook:`, error);
            }
        }
    }

    res.status(200).json({ message: 'Webhook event processed successfully' });
});

export default app;