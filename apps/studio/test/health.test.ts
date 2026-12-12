import { describeHealthRoute } from '@marea/worker-kit/testing';
import worker from '../workers/app.ts';

describeHealthRoute(worker);
