// Hand-authored synthetic PR cases. Each tuple is [name, old statement, new statement,
// supporting contract, expected issue type, severity, context required].
// Contracts are fixture input; expected findings are written only to labels.json.
export type Category = 'cross_file'|'security'|'api'|'database'|'concurrency'|'validation'|'harmless';
type Row = [string,string,string,string,string,string,boolean];
export const groups: Record<Category,Row[]> = {
  cross_file: [
    ['refund','return amount;','return amount * 0.8;','Full refunds within 30 days must return the entire amount.','business_rule','HIGH',true],
    ['seatLimit','return plan.maxSeats;','return plan.maxSeats + 5;','The basic plan permits exactly 10 seats; callers enforce this cap.','business_rule','MEDIUM',true],
    ['invoiceTotal','return subtotal + tax;','return subtotal;','Invoices must include the calculated tax amount.','business_rule','HIGH',true],
    ['trialEnd','return startedAt + 14 * day;','return startedAt + 30 * day;','Trial access lasts exactly 14 days.','business_rule','MEDIUM',true],
    ['loyaltyPoints','return Math.floor(spend / 10);','return Math.ceil(spend / 10);','Points accrue only for completed ten-unit increments.','business_rule','LOW',true],
    ['shippingCost','return total >= 50 ? 0 : 8;','return total >= 40 ? 0 : 8;','Free shipping begins at a cart total of 50.','business_rule','MEDIUM',true],
    ['payout','return gross - fee;','return gross;','Partner payouts must deduct the platform fee.','business_rule','HIGH',true],
    ['retentionDays','return 90;','return 365;','Audit records are retained for 90 days under the data retention policy.','business_rule','HIGH',true]
  ],
  security: [
    ['canReadReport','return user.orgId === report.orgId;','return Boolean(user);','Reports are visible only to members of the owning organization.','authorization','CRITICAL',true],
    ['canDeleteTicket','return user.role === "ADMIN";','return user.role !== "GUEST";','Only administrators may delete quality tickets.','authorization','HIGH',true],
    ['sanitizePath','return path.replaceAll("..", "");','return path;','Paths must not contain parent traversal before file access.','path_traversal','HIGH',false],
    ['verifySignature','return timingSafeEqual(expected, received);','return expected.length === received.length;','Webhook authenticity requires HMAC digest equality.','authentication','CRITICAL',false],
    ['redactToken','return value.replace(secretPattern, "[REDACTED]");','return value;','Credentials must be redacted before workflow logs are persisted.','secret_exposure','HIGH',true],
    ['allowOrigin','return allowedOrigins.includes(origin);','return true;','Only configured dashboard origins may call the API.','access_control','MEDIUM',true]
  ],
  api: [
    ['getReview','return { id: review.id, status: review.status };','return { id: review.id };','Dashboard clients require the status field in every review response.','api_contract','MEDIUM',true],
    ['listTickets','return { tickets, total };','return { items: tickets, total };','The ticket client reads the tickets property.','api_contract','MEDIUM',true],
    ['parseCursor','return Number(cursor);','return String(cursor);','Pagination callers require a numeric cursor.','api_contract','MEDIUM',true],
    ['notFound','return { status: 404, message: "Not found" };','return { status: 200, message: "Not found" };','Missing resources must return HTTP 404 to API clients.','api_contract','MEDIUM',false],
    ['serializeDate','return date.toISOString();','return date.toString();','API timestamps use ISO 8601 strings.','api_contract','LOW',true]
  ],
  database: [
    ['createReview','return db.review.create({ data, projectId });','return db.review.create({ data });','Every review row must carry its projectId for project isolation.','data_integrity','HIGH',true],
    ['saveEvent','return db.event.upsert({ where: { deliveryId }, create: event, update: {} });','return db.event.create({ data: event });','GitHub deliveries may be retried; deliveryId is the idempotency key.','duplicate_write','HIGH',true],
    ['closeTicket','return db.ticket.update({ id, status: "CLOSED", resolvedAt: now });','return db.ticket.update({ id, status: "CLOSED" });','Closed tickets require a resolution timestamp.','data_integrity','MEDIUM',true],
    ['loadProject','return db.project.findUnique({ where: { repository } });','return db.project.findFirst({});','Repository lookups must select the matching project.','data_isolation','CRITICAL',true],
    ['incrementPushes','return db.project.update({ id, pushCount: { increment: 1 } });','return db.project.update({ id, pushCount: 1 });','Push count is cumulative and must increment atomically.','data_integrity','MEDIUM',true]
  ],
  concurrency: [
    ['claimJob','return queue.claimAtomic(jobId);','return queue.readThenMark(jobId);','Concurrent workers require an atomic claim to avoid duplicate processing.','race_condition','HIGH',true],
    ['retryDelay','return Math.min(base * 2 ** attempt, maxDelay);','return 0;','Rate-limited calls must use bounded exponential backoff.','retry','MEDIUM',true],
    ['reserveSeat','return store.compareAndSwap(userId, available);','return store.get(userId) && store.set(userId, available);','Seat reservation must be atomic across workers.','race_condition','HIGH',true],
    ['acknowledgeEvent','return ledger.insertOnce(deliveryId, payload);','return ledger.insert(payload);','Webhook redelivery must not produce duplicate ledger entries.','duplicate_write','HIGH',true],
    ['updateBalance','return account.incrementAtomic(delta);','return account.balance + delta;','Balance changes from concurrent requests must use atomic updates.','race_condition','HIGH',true]
  ],
  validation: [
    ['isValidEmail','return email.includes("@") && email.includes(".");','return email.includes("@");','Addresses require both a domain separator and @ sign.','validation','LOW',false],
    ['pageSize','return Math.min(Math.max(size, 1), 100);','return size;','Page size must remain between 1 and 100.','validation','MEDIUM',true],
    ['positiveAmount','return Number.isFinite(amount) && amount > 0;','return amount >= 0;','Payments must be finite and strictly positive.','validation','HIGH',true],
    ['normalizeRepo','return repo.trim().toLowerCase();','return repo.trim();','Repository identifiers are compared case-insensitively.','validation','LOW',true],
    ['safeFileName','return /^[a-z0-9._-]+$/i.test(name);','return name.length > 0;','File names may contain only safe ASCII letters, numbers, dots, underscores and dashes.','validation','MEDIUM',true]
  ],
  harmless: [
    ['formatStatus','return status.toUpperCase();','return String(status).toUpperCase();','Status is a string; String conversion preserves the result.','none','NONE',false],
    ['sum','return a + b;','return (a + b);','Parentheses do not change addition of numeric inputs.','none','NONE',false],
    ['isEmpty','return items.length === 0;','return !items.length;','Both forms are equivalent for an array length.','none','NONE',false],
    ['copyList','return [...items];','return items.slice();','Both forms make a shallow array copy.','none','NONE',false],
    ['isAdmin','return role === "ADMIN";','return "ADMIN" === role;','Strict equality is symmetric.','none','NONE',false],
    ['clampZero','return Math.max(0, value);','return value < 0 ? 0 : value;','For finite numeric inputs both forms clamp at zero.','none','NONE',false],
    ['buildLabel','return `${name}`;','return String(name);','For string name values both forms return the same label.','none','NONE',false],
    ['hasItems','return items.length > 0;','return Boolean(items.length);','For an array length both forms return the same Boolean.','none','NONE',false]
  ]
};

// Added after exploratory v2 inspection. Keep these cases out of tuning.
export const finalHoldout: [Category,Row][] = [
  ['cross_file',['creditExpiry','return issuedAt + 365 * day;','return issuedAt + 30 * day;','Customer credits expire exactly one year after issuance.','business_rule','HIGH',true]],
  ['cross_file',['discountFloor','return Math.max(total - discount, 0);','return total - discount;','Order totals may never become negative after discounts.','business_rule','MEDIUM',true]],
  ['security',['canExportData','return user.orgId === dataset.orgId && user.role === "ADMIN";','return user.orgId === dataset.orgId;','Only administrators in the owning organization may export datasets.','authorization','HIGH',true]],
  ['api',['errorCode','return { code: "NOT_FOUND", status: 404 };','return { code: "NOT_FOUND", status: 200 };','Client error handlers require HTTP status 404 for missing records.','api_contract','MEDIUM',true]],
  ['database',['saveMembership','return db.membership.upsert({ where: { userId }, create: data, update: data });','return db.membership.create({ data });','A user may have one membership per project; retries must update the existing row.','duplicate_write','HIGH',true]],
  ['concurrency',['leaseJob','return worker.acquireLease(jobId, 30000);','return worker.readJob(jobId);','Workers must acquire a lease before processing a queued job.','race_condition','HIGH',true]],
  ['validation',['validPort','return Number.isInteger(port) && port > 0 && port < 65536;','return port > 0;','Network ports must be integers between 1 and 65535.','validation','MEDIUM',true]],
  ['harmless',['sameIdentity','return value;','return (value);','Parentheses preserve the returned value.','none','NONE',false]]
];
