import { Router } from 'express';
import { healthRouter } from './health.routes.js';
import { systemRouter } from './system.routes.js';
import { authRouter } from './auth.routes.js';
import { auditRouter } from './audit.routes.js';
import { userRouter } from './user.routes.js';
import { marineRouter } from './marine.routes.js';
import { vesselRouter } from './vessel.routes.js';
import { mlRouter } from './ml.routes.js';
import { agentRouter } from './agent.routes.js';
import { emergencyRouter } from './emergency.routes.js';
import { smsRouter } from './sms.routes.js';

export const apiRouter: Router = Router();

// Mount root probes
apiRouter.use('/', healthRouter);

// Mount versioned v1 routes
apiRouter.use('/api/v1', systemRouter);
apiRouter.use('/api/v1/auth', authRouter);
apiRouter.use('/api/v1/audit', auditRouter);
apiRouter.use('/api/v1/users', userRouter);
apiRouter.use('/api/v1/marine', marineRouter);
apiRouter.use('/api/v1/vessels', vesselRouter);
apiRouter.use('/api/v1/ml', mlRouter);
apiRouter.use('/api/v1/agents', agentRouter);
apiRouter.use('/api/v1/emergency', emergencyRouter);
apiRouter.use('/api/v1/sms', smsRouter);

