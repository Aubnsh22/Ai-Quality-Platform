import nodemailer from 'nodemailer';

type WorkflowFailureEmail = {
    projectName: string;
    repository: string;
    workflowName: string;
    ticketId: number;
    title: string;
    severity: string;
    status: string;
    rootCause?: string | null;
    solution?: string | null;
    files?: string | null;
    author?: string | null;
    assignedTo?: string | null;
    githubUrl?: string | null;
};

type PullRequestReviewEmail = {
    repository: string;
    prNumber: number;
    author: string;
    aiReview: string;
};

function configuredRecipients(extraRecipients: Array<string | undefined> = []) {
    const configured = [
        process.env.TECH_LEAD_EMAIL,
        process.env.QUALITY_AUTHOR_EMAIL,
        ...(process.env.QUALITY_NOTIFICATION_EMAILS || '').split(','),
        ...extraRecipients
    ];
    return [...new Set(configured.map(value => value?.trim()).filter((value): value is string => Boolean(value)))];
}

function smtpConfigured() {
    return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD);
}

function createTransport() {
    const port = Number(process.env.SMTP_PORT || 587);
    return nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port,
        secure: process.env.SMTP_SECURE === 'true' || port === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
    });
}

function trimForEmail(value: string, maxLength = 12_000) {
    return value.length > maxLength ? `${value.slice(0, maxLength)}\n\n[Content truncated]` : value;
}

export async function sendWorkflowFailureEmail(payload: WorkflowFailureEmail) {
    const recipients = configuredRecipients();
    if (!smtpConfigured() || recipients.length === 0) return { sent: false, reason: 'SMTP or recipients not configured' };

    const dashboardUrl = process.env.DASHBOARD_URL?.replace(/\/$/, '');
    const ticketUrl = dashboardUrl ? `${dashboardUrl}/tickets` : undefined;
    const text = [
        `Project: ${payload.projectName}`,
        `Repository: ${payload.repository}`,
        `Workflow: ${payload.workflowName}`,
        `Ticket: #${payload.ticketId}`,
        `Severity: ${payload.severity}`,
        `Status: ${payload.status}`,
        `Author: ${payload.author || 'Unknown'}`,
        `Owner: ${payload.assignedTo || 'Unassigned'}`,
        '', 'Root cause:', payload.rootCause || 'Not provided',
        '', 'Proposed solution:', payload.solution || 'Not provided',
        '', 'Affected files:', payload.files || 'Not identified',
        '', payload.githubUrl ? `GitHub Actions: ${payload.githubUrl}` : '',
        ticketUrl ? `Dashboard: ${ticketUrl}` : ''
    ].filter(Boolean).join('\n');

    const info = await createTransport().sendMail({
        from: process.env.EMAIL_FROM || process.env.SMTP_USER,
        to: recipients.join(', '),
        subject: `[${payload.severity}] Ticket #${payload.ticketId}: ${payload.title}`,
        text
    });
    return { sent: true, messageId: info.messageId };
}

export async function sendPullRequestReviewEmail(payload: PullRequestReviewEmail) {
    const recipients = configuredRecipients();
    if (!smtpConfigured() || recipients.length === 0) return { sent: false, reason: 'SMTP or recipients not configured' };

    const info = await createTransport().sendMail({
        from: process.env.EMAIL_FROM || process.env.SMTP_USER,
        to: recipients.join(', '),
        subject: `AI review ready: ${payload.repository} PR #${payload.prNumber}`,
        text: trimForEmail(`Repository: ${payload.repository}\nPull request: #${payload.prNumber}\nAuthor: ${payload.author}\n\n${payload.aiReview}`)
    });
    return { sent: true, messageId: info.messageId };
}
