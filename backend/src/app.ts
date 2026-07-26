import express, { Request, Response } from 'express';
import Groq from 'groq-sdk';
import { PrismaClient } from '@prisma/client';

const app = express();
app.use(express.json());

const prisma = new PrismaClient();

app.get(['/', '/api'], (req: Request, res: Response) => {
    res.json({ status: "OK", message: "AI Software Quality Backend is running!" });
});

app.get(['/health', '/api/health'], (req: Request, res: Response) => {
    res.status(200).json({ status: 'OK' });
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

                    // 1. Post Review Comment to GitHub PR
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

                    // 2. Save Review to Aiven MySQL Cloud Database
                    try {
                        await prisma.review.create({
                            data: {
                                prNumber: prNumber,
                                repoFullName: repoFullName,
                                senderName: senderName,
                                aiReview: aiReviewText,
                                status: 'SUCCESS'
                            }
                        });
                        console.log('✅ Review successfully saved to Aiven Cloud MySQL Database!');
                    } catch (dbError) {
                        console.error('❌ Error saving review to Database:', dbError);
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